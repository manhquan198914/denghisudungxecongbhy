-- Departments
CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  name text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.departments TO anon, authenticated;
GRANT ALL ON public.departments TO service_role;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Departments readable by all" ON public.departments FOR SELECT USING (true);
CREATE POLICY "Only admins manage departments" ON public.departments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_departments_updated BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Email logs
CREATE TABLE IF NOT EXISTS public.email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  error_message text,
  related_booking_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.email_logs TO authenticated;
GRANT ALL ON public.email_logs TO service_role;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view email_logs" ON public.email_logs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

-- Audit logs (richer)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  user_id uuid,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  old_value jsonb,
  new_value jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view audit_logs" ON public.audit_logs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id);

-- Vehicles + drivers: status
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'available'
  CHECK (status IN ('available','busy','maintenance','inactive'));
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS note text;

ALTER TABLE public.drivers ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'available'
  CHECK (status IN ('available','busy','inactive','on_leave'));
ALTER TABLE public.drivers ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL;

-- Profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
  CHECK (status IN ('active','inactive'));

-- Booking requests
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS request_code text UNIQUE;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS rejected_by uuid;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS rejected_at timestamptz;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE public.booking_requests ADD COLUMN IF NOT EXISTS requester_email text;

-- Upgrade has_role
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND (role = _role OR role = 'super_admin')
  )
$$;

-- Seed departments
INSERT INTO public.departments (code, name, sort_order) VALUES
  ('BGD','Ban Giám Đốc',1),
  ('KHDN','Phòng KHDN',2),
  ('BL','Phòng Bán Lẻ',3),
  ('DVKH','Phòng Dịch Vụ Khách Hàng',4),
  ('HTTD','Phòng Hỗ Trợ Tín Dụng',5),
  ('TCTH','Phòng Tổ Chức Tổng Hợp',6),
  ('PGD_YM','PGD Yên Mỹ',7),
  ('PGD_AT','PGD Ân Thi',8),
  ('PGD_KC','PGD Khoái Châu',9),
  ('PGD_VL','PGD Văn Lâm',10),
  ('PGD_VG','PGD Văn Giang',11)
ON CONFLICT (name) DO NOTHING;

-- Default super_admin
INSERT INTO public.role_assignments (email, role, full_name, note)
VALUES ('manhquan198924@gmail.com','super_admin','Quản trị tối cao','Super Admin mặc định')
ON CONFLICT (email,role) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'super_admin'::app_role
FROM auth.users u
WHERE lower(u.email) = 'manhquan198924@gmail.com'
ON CONFLICT DO NOTHING;