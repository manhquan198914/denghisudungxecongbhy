
CREATE TABLE IF NOT EXISTS public.booking_calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.booking_requests(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  driver_id uuid REFERENCES public.drivers(id) ON DELETE SET NULL,
  title text NOT NULL,
  location text,
  notes text,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (booking_id)
);

GRANT SELECT ON public.booking_calendar_events TO authenticated;
GRANT ALL ON public.booking_calendar_events TO service_role;

ALTER TABLE public.booking_calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Approvers/admins read calendar events"
  ON public.booking_calendar_events FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'approver'::app_role));

CREATE INDEX IF NOT EXISTS idx_calendar_events_time ON public.booking_calendar_events (start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_calendar_events_vehicle ON public.booking_calendar_events (vehicle_id, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_calendar_events_driver ON public.booking_calendar_events (driver_id, start_time, end_time);

CREATE TRIGGER trg_calendar_events_updated
  BEFORE UPDATE ON public.booking_calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
