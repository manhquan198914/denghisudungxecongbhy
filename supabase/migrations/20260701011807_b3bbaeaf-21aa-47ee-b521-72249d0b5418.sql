
-- DRIVERS: replace open SELECT with scoped policy
DROP POLICY IF EXISTS "Authenticated users read drivers" ON public.drivers;
CREATE POLICY "Drivers readable by admins approvers and self"
ON public.drivers FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'approver_level_1')
  OR public.has_role(auth.uid(), 'approver_level_2')
  OR public.has_role(auth.uid(), 'approver')
  OR user_id = auth.uid()
);

-- PROFILES: replace open SELECT with self + admin/approver
DROP POLICY IF EXISTS "Profiles are viewable by authenticated" ON public.profiles;
CREATE POLICY "Users read own profile"
ON public.profiles FOR SELECT TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Admins and approvers read all profiles"
ON public.profiles FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'approver_level_1')
  OR public.has_role(auth.uid(), 'approver_level_2')
  OR public.has_role(auth.uid(), 'approver')
);
