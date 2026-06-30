-- Backfill: previously, datetime-local strings from the form were stored as if UTC,
-- so the stored instant is 7 hours ahead of the user's intended Vietnam wall-clock.
-- Subtract 7 hours so the correct VN time renders going forward.
UPDATE public.booking_requests
   SET start_time = start_time - INTERVAL '7 hours',
       end_time   = end_time   - INTERVAL '7 hours'
 WHERE start_time IS NOT NULL;

UPDATE public.booking_calendar_events
   SET start_time = start_time - INTERVAL '7 hours',
       end_time   = end_time   - INTERVAL '7 hours'
 WHERE start_time IS NOT NULL;