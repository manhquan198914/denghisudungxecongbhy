
CREATE TABLE IF NOT EXISTS public.app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  value_type text NOT NULL DEFAULT 'json',
  description text,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.app_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Settings readable by all" ON public.app_settings;
CREATE POLICY "Settings readable by all" ON public.app_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Only admins manage settings" ON public.app_settings;
CREATE POLICY "Only admins manage settings" ON public.app_settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

DROP TRIGGER IF EXISTS trg_app_settings_updated ON public.app_settings;
CREATE TRIGGER trg_app_settings_updated BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed default groups
INSERT INTO public.app_settings (key, value, value_type, description) VALUES
('system_info', '{"system_name":"Hệ thống Quản lý Xe Công Vụ","branch_name":"VietinBank Bắc Hưng Yên","app_title":"Đặt xe công vụ","support_phone":"","support_email":"","organization_name":"VietinBank Chi nhánh Bắc Hưng Yên","logo_url":""}'::jsonb, 'json', 'Thông tin hệ thống'),
('email', '{"email_enabled":false,"approver_email_primary":"","approver_email_backup":"","admin_email":"manhquan198924@gmail.com","smtp_host":"","smtp_port":587,"smtp_username":"","smtp_password":"","sender_name":"VietinBank Bắc Hưng Yên","sender_email":""}'::jsonb, 'json', 'Cấu hình email'),
('google_calendar', '{"calendar_enabled":false,"google_calendar_id":"","calendar_name":"LỊCH XE CÔNG VỤ VIETINBANK BẮC HƯNG YÊN","sync_approved_bookings":false}'::jsonb, 'json', 'Cấu hình Google Calendar'),
('booking_rules', '{"booking_code_prefix":"DX","min_booking_notice_hours":2,"max_booking_days_ahead":30,"allow_guest_booking":true,"allow_request_cancel":true,"allow_request_edit_before_approval":true,"require_reject_reason":true,"auto_assign_vehicle":false,"default_pickup_location":"VietinBank Bắc Hưng Yên"}'::jsonb, 'json', 'Quy tắc đặt xe'),
('security', '{"super_admin_email":"manhquan198924@gmail.com","allowed_login_method":"google","block_inactive_users":true,"audit_log_enabled":true}'::jsonb, 'json', 'Bảo mật & phân quyền')
ON CONFLICT (key) DO NOTHING;
