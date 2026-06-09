-- 1. Add viewer role
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'viewer';
