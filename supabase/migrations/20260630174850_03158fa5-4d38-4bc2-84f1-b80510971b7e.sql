
-- app_settings
DROP POLICY IF EXISTS "Settings readable by all" ON public.app_settings;
CREATE POLICY "Admins read settings" ON public.app_settings
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

-- drivers
DROP POLICY IF EXISTS "Drivers readable by all" ON public.drivers;
CREATE POLICY "Authenticated users read drivers" ON public.drivers
  FOR SELECT TO authenticated USING (true);

-- trip_passengers
DROP POLICY IF EXISTS "Passengers readable by all" ON public.trip_passengers;
CREATE POLICY "Approvers and assigned driver read passengers" ON public.trip_passengers
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'approver'::app_role)
    OR has_role(auth.uid(), 'approver_level_1'::app_role)
    OR has_role(auth.uid(), 'approver_level_2'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.booking_requests br
      JOIN public.drivers d ON d.id = br.driver_id
      WHERE br.id = trip_passengers.booking_id AND d.user_id = auth.uid()
    )
  );

-- booking_requests
DROP POLICY IF EXISTS "Public lookup by code" ON public.booking_requests;
CREATE POLICY "Approvers and assigned driver read bookings" ON public.booking_requests
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'approver'::app_role)
    OR has_role(auth.uid(), 'approver_level_1'::app_role)
    OR has_role(auth.uid(), 'approver_level_2'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.drivers d
      WHERE d.id = booking_requests.driver_id AND d.user_id = auth.uid()
    )
  );

-- password_reset_requests: restrict the WITH CHECK to safe values
DROP POLICY IF EXISTS "Anyone can request password reset" ON public.password_reset_requests;
CREATE POLICY "Anyone can request password reset" ON public.password_reset_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND handled_by IS NULL
    AND handled_at IS NULL
  );
