
DROP POLICY IF EXISTS "Approvers/admins update bookings" ON public.booking_requests;
CREATE POLICY "Approvers/admins update bookings"
  ON public.booking_requests
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'approver'::public.app_role)
    OR public.has_role(auth.uid(), 'approver_level_1'::public.app_role)
    OR public.has_role(auth.uid(), 'approver_level_2'::public.app_role)
  );
