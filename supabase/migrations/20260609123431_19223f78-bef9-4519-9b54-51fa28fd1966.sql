
ALTER TABLE public.booking_requests
  ADD COLUMN IF NOT EXISTS position text,
  ADD COLUMN IF NOT EXISTS trip_scope text,
  ADD COLUMN IF NOT EXISTS requested_vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS document_status text,
  ADD COLUMN IF NOT EXISTS document_generated_at timestamptz;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_requests_trip_scope_check') THEN
    ALTER TABLE public.booking_requests
      ADD CONSTRAINT booking_requests_trip_scope_check
      CHECK (trip_scope IS NULL OR trip_scope IN ('in_province','out_province'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.trip_passengers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.booking_requests(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  position text,
  phone text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_trip_passengers_booking ON public.trip_passengers(booking_id);

GRANT SELECT ON public.trip_passengers TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trip_passengers TO authenticated;
GRANT ALL ON public.trip_passengers TO service_role;

ALTER TABLE public.trip_passengers ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='trip_passengers' AND policyname='Passengers readable by all') THEN
    CREATE POLICY "Passengers readable by all" ON public.trip_passengers FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='trip_passengers' AND policyname='Admins manage passengers') THEN
    CREATE POLICY "Admins manage passengers" ON public.trip_passengers FOR ALL TO authenticated
      USING (has_role(auth.uid(), 'admin'::app_role))
      WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
  END IF;
END $$;
