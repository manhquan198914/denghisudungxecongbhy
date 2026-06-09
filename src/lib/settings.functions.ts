import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const DEFAULTS: Record<string, Record<string, unknown>> = {
  system_info: {
    system_name: "Hệ thống Quản lý Xe Công Vụ",
    branch_name: "VietinBank Bắc Hưng Yên",
    app_title: "Đặt xe công vụ",
    support_phone: "",
    support_email: "",
    organization_name: "VietinBank Chi nhánh Bắc Hưng Yên",
    logo_url: "",
  },
  email: {
    email_enabled: false,
    approver_email_primary: "",
    approver_email_backup: "",
    admin_email: "manhquan198924@gmail.com",
    smtp_host: "",
    smtp_port: 587,
    smtp_username: "",
    smtp_password: "",
    sender_name: "VietinBank Bắc Hưng Yên",
    sender_email: "",
  },
  google_calendar: {
    calendar_enabled: false,
    google_calendar_id: "",
    calendar_name: "LỊCH XE CÔNG VỤ VIETINBANK BẮC HƯNG YÊN",
    sync_approved_bookings: false,
  },
  booking_rules: {
    booking_code_prefix: "DX",
    min_booking_notice_hours: 2,
    max_booking_days_ahead: 30,
    allow_guest_booking: true,
    allow_request_cancel: true,
    allow_request_edit_before_approval: true,
    require_reject_reason: true,
    auto_assign_vehicle: false,
    default_pickup_location: "VietinBank Bắc Hưng Yên",
  },
  security: {
    super_admin_email: "manhquan198924@gmail.com",
    allowed_login_method: "google",
    block_inactive_users: true,
    audit_log_enabled: true,
  },
};

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .in("role", ["admin", "super_admin"]);
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("Bạn không có quyền Admin");
}

export const getAllSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("app_settings").select("key, value");
  if (error) throw new Error(error.message);
  const out: Record<string, Record<string, unknown>> = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) out[k] = { ...DEFAULTS[k] };
  for (const row of data ?? []) {
    if (out[row.key]) out[row.key] = { ...out[row.key], ...(row.value as Record<string, unknown>) };
    else out[row.key] = row.value as Record<string, unknown>;
  }
  return out;
});

const SaveInput = z.object({
  key: z.string().min(1).max(64),
  value: z.record(z.string(), z.unknown()),
});

export const saveSetting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SaveInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", data.key)
      .maybeSingle();

    const merged = { ...((existing?.value as object) ?? {}), ...data.value };

    const { error } = await supabaseAdmin
      .from("app_settings")
      .upsert(
        { key: data.key, value: merged, value_type: "json", updated_by: context.userId },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_logs").insert({
      user_id: context.userId,
      user_email: context.claims?.email ?? null,
      action: "UPDATE_SETTINGS",
      entity_type: "app_settings",
      entity_id: data.key,
      old_value: (existing?.value as never) ?? null,
      new_value: merged as never,
    });

    return { ok: true, value: merged };
  });

const TestEmailInput = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(200).optional(),
});

export const sendTestEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => TestEmailInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const subject = data.subject ?? "[VietinBank] Email kiểm tra hệ thống đặt xe";
    const body = "Đây là email kiểm tra cấu hình từ hệ thống Đặt xe Công vụ.";
    const { error } = await supabaseAdmin.from("email_logs").insert({
      to_email: data.to,
      subject,
      body,
      status: "queued",
    });
    if (error) throw new Error(error.message);
    return { ok: true, queued: true };
  });

export const getDbStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const tables = [
      "profiles",
      "departments",
      "vehicles",
      "drivers",
      "booking_requests",
      "audit_logs",
      "email_logs",
      "app_settings",
    ] as const;
    const out: Record<string, number | null> = {};
    for (const t of tables) {
      const { count, error } = await supabaseAdmin
        .from(t)
        .select("*", { count: "exact", head: true });
      out[t] = error ? null : (count ?? 0);
    }
    return { connected: true, counts: out };
  });

export const exportBookingsCsv = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("booking_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const exportDbSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const tables = ["departments", "vehicles", "drivers", "booking_requests", "app_settings"] as const;
    const snapshot: Record<string, unknown[]> = {};
    for (const t of tables) {
      const { data } = await supabaseAdmin.from(t).select("*").limit(10000);
      snapshot[t] = data ?? [];
    }
    return { exported_at: new Date().toISOString(), tables: snapshot };
  });
