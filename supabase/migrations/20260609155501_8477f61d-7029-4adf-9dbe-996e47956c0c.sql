
DELETE FROM public.user_roles WHERE role::text IN ('report_user','viewer');
DELETE FROM public.role_assignments WHERE role::text IN ('report_user','viewer');

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'approver_level_1';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'approver_level_2';

ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'pending_level_1';
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'approved_level_1';
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'rejected_level_1';
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'pending_level_2';
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'approved_final';
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'rejected_level_2';
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'assigned';
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'in_progress';

ALTER TABLE public.booking_requests
  ADD COLUMN IF NOT EXISTS level_1_approved_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS level_1_approved_at   timestamptz,
  ADD COLUMN IF NOT EXISTS level_1_rejected_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS level_1_rejected_at   timestamptz,
  ADD COLUMN IF NOT EXISTS level_1_reject_reason text,
  ADD COLUMN IF NOT EXISTS level_1_note          text,
  ADD COLUMN IF NOT EXISTS level_2_approved_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS level_2_approved_at   timestamptz,
  ADD COLUMN IF NOT EXISTS level_2_rejected_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS level_2_rejected_at   timestamptz,
  ADD COLUMN IF NOT EXISTS level_2_reject_reason text,
  ADD COLUMN IF NOT EXISTS level_2_note          text,
  ADD COLUMN IF NOT EXISTS final_approver_name   text,
  ADD COLUMN IF NOT EXISTS final_approver_title  text;
