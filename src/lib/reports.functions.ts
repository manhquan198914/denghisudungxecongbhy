import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertReportAccess(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  const roles = (data ?? []).map((r) => r.role);
  const allowed = ["super_admin", "admin", "approver_level_1", "approver_level_2", "approver"];
  if (!roles.some((r) => allowed.includes(r))) {
    throw new Error("Bạn không có quyền xem mục báo cáo này.");
  }
}


const RangeInput = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
});

// Calendar: list bookings within date range with vehicle/driver info
export const listCalendarBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RangeInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertReportAccess(context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("booking_requests")
      .select("id, request_code, tracking_code, status, start_time, end_time, requester_name, department, pickup_location, destination, passengers, vehicles!booking_requests_vehicle_id_fkey(name, plate_number), drivers(full_name)")
      .gte("start_time", data.from)
      .lte("start_time", data.to)
      .in("status", [
        "pending", "pending_level_1", "pending_level_2",
        "approved", "approved_final", "assigned", "in_progress", "completed",
      ])
      .order("start_time", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

// Reports summary
const ReportInput = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  department: z.string().optional().nullable(),
  status: z.enum([
    "all",
    "pending", "pending_level_1", "approved_level_1", "rejected_level_1",
    "pending_level_2", "approved_final", "rejected_level_2",
    "approved", "rejected", "assigned", "in_progress", "cancelled", "completed",
  ]).default("all"),
});

export const getReportData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ReportInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertReportAccess(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("booking_requests")
      .select("id, request_code, tracking_code, status, start_time, end_time, requester_name, requester_phone, department, pickup_location, destination, purpose, passengers, reject_reason, vehicles!booking_requests_vehicle_id_fkey(name, plate_number, vehicle_type), drivers(full_name, phone)")
      .gte("start_time", data.from)
      .lte("start_time", data.to)
      .order("start_time", { ascending: false })
      .limit(2000);
    if (data.status !== "all") q = q.eq("status", data.status);
    if (data.department) q = q.eq("department", data.department);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    const list = rows ?? [];
    const total = list.length;
    const byStatus: Record<string, number> = {};
    const byDept: Record<string, number> = {};
    const byVehicle: Record<string, number> = {};
    const byDriver: Record<string, number> = {};
    for (const r of list) {
      byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
      byDept[r.department] = (byDept[r.department] ?? 0) + 1;
      const v = r.vehicles?.name ?? "Chưa phân";
      const d = r.drivers?.full_name ?? "Chưa phân";
      byVehicle[v] = (byVehicle[v] ?? 0) + 1;
      byDriver[d] = (byDriver[d] ?? 0) + 1;
    }
    await supabaseAdmin.from("audit_logs").insert({
      user_id: context.userId,
      action: "view_report",
      entity_type: "report",
      new_value: { ...data, total },
    });
    return { rows: list, total, byStatus, byDept, byVehicle, byDriver };
  });
