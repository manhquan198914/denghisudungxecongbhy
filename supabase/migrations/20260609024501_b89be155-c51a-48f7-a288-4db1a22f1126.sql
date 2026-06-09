
CREATE TABLE IF NOT EXISTS public.role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  role public.app_role NOT NULL,
  full_name text,
  phone text,
  department text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email, role)
);

GRANT SELECT ON public.role_assignments TO authenticated;
GRANT ALL ON public.role_assignments TO service_role;

ALTER TABLE public.role_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage role assignments"
  ON public.role_assignments FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Trigger function: on new auth user, look up assignments by email and grant roles
CREATE OR REPLACE FUNCTION public.apply_role_assignments()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  SELECT NEW.id, ra.role
  FROM public.role_assignments ra
  WHERE lower(ra.email) = lower(NEW.email)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_apply_roles ON auth.users;
CREATE TRIGGER on_auth_user_apply_roles
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.apply_role_assignments();
