import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { vnLocalInputToISO } from "@/lib/booking-constants";

const PassengerInput = z.object({
  full_name: z.string().trim().min(1).max(100),
  position: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().regex(/^[0-9+\s().-]{8,20}$/).optional().nullable(),
});

const BookingInput = z.object({
  requester_name: z.string().trim().min(2).max(100),
  requester_phone: z.string().trim().regex(/^[0-9+\s().-]{8,20}$/),
  requester_email: z.string().trim().email().max(150),
  department: z.string().trim().min(1).max(100),
  department_id: z.string().uuid().optional().nullable(),
  position: z.string().trim().max(100).optional().nullable(),
  trip_scope: z.enum(["in_province", "out_province"]).optional().nullable(),
  requested_vehicle_id: z.string().uuid().optional().nullable(),
  start_time: z.string().min(1),
  end_time: z.string().min(1),
  pickup_location: z.string().trim().min(1).max(255),
  destination: z.string().trim().min(1).max(255),
  purpose: z.string().trim().min(1).max(500),
  passengers: z.number().int().min(1).max(60),
  notes: z.string().max(1000).optional().nullable(),
  passenger_list: z.array(PassengerInput).max(60).optional().default([]),
});

async function nextRequestCode() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const prefix = `DX-${yyyy}${mm}${dd}-`;
  const { data } = await supabaseAdmin
    .from("booking_requests")
    .select("request_code")
    .like("request_code", `${prefix}%`)
    .order("request_code", { ascending: false })
    .limit(1);
  let n = 1;
  if (data?.[0]?.request_code) {
    const m = data[0].request_code.match(/-(\d+)$/);
    if (m) n = parseInt(m[1], 10) + 1;
  }
  return `${prefix}${String(n).padStart(4, "0")}`;
}

async function writeAudit(opts: {
  userId?: string | null;
  userEmail?: string | null;
  action: string;
  entity_id?: string | null;
  old_value?: unknown;
  new_value?: unknown;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("audit_logs").insert({
    user_id: opts.userId ?? null,
    user_email: opts.userEmail ?? null,
    action: opts.action,
    entity_type: "booking",
    entity_id: opts.entity_id ?? null,
    old_value: (opts.old_value as never) ?? null,
    new_value: (opts.new_value as never) ?? null,
  });
}

export const createBookingRequest = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => BookingInput.parse(d))
  .handler(async ({ data }) => {
    // Treat the form's datetime-local strings as Asia/Ho_Chi_Minh wall-clock.
    const startISO = vnLocalInputToISO(data.start_time)!;
    const endISO = vnLocalInputToISO(data.end_time)!;
    if (new Date(startISO) <= new Date()) {
      throw new Error("Thời gian đi phải ở trong tương lai");
    }
    if (new Date(endISO) <= new Date(startISO)) {
      throw new Error("Thời gian về phải sau thời gian đi");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.passenger_list.length > 0 && data.passenger_list.length !== data.passengers) {
      throw new Error("Danh sách người sử dụng xe phải khớp với tổng số người tham gia");
    }
    if (data.requested_vehicle_id) {
      const { data: requestedVehicle, error: vehicleError } = await supabaseAdmin
        .from("vehicles")
        .select("seats, active")
        .eq("id", data.requested_vehicle_id)
        .maybeSingle();
      if (vehicleError || !requestedVehicle || !requestedVehicle.active) {
        throw new Error("Xe đề xuất không tồn tại hoặc hiện không hoạt động");
      }
      if (data.passengers > requestedVehicle.seats) {
        throw new Error(`Xe đề xuất chỉ có ${requestedVehicle.seats} chỗ, không đủ cho ${data.passengers} người`);
      }
    }
    const request_code = await nextRequestCode();
    const { passenger_list, ...bookingFields } = data;
    const { data: row, error } = await supabaseAdmin
      .from("booking_requests")
      .insert({ ...bookingFields, start_time: startISO, end_time: endISO, status: "pending_level_1" as never, request_code })
      .select("id, tracking_code, request_code")
      .single();
    if (error) throw new Error(error.message);
    if (passenger_list && passenger_list.length > 0) {
      await supabaseAdmin.from("trip_passengers").insert(
        passenger_list.map((p, i) => ({
          booking_id: row.id,
          full_name: p.full_name,
          position: p.position ?? null,
          phone: p.phone ?? null,
          sort_order: i,
        })),
      );
    }
    await writeAudit({
      userEmail: data.requester_email,
      action: "create_booking",
      entity_id: row.id,
      new_value: { request_code: row.request_code, ...bookingFields },
    });
    await supabaseAdmin.from("email_logs").insert({
      to_email: "approver@vietinbank.local",
      subject: `[Đặt xe] Yêu cầu mới ${row.request_code ?? row.tracking_code}`,
      body: `Có yêu cầu đặt xe mới từ ${data.requester_name} (${data.department}). Mã: ${row.request_code}`,
      status: "queued",
      related_booking_id: row.id,
    });
    return row;
  });

export const lookupBooking = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(4).max(32).regex(/^[A-Z0-9_-]+$/i, "Mã không hợp lệ") }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.toUpperCase();
    const { data: row, error } = await supabaseAdmin
      .from("booking_requests")
      .select("*, vehicles!booking_requests_vehicle_id_fkey(name, plate_number), drivers(full_name, phone)")
      .or(`tracking_code.eq.${code},request_code.eq.${code}`)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });

// ===== ADMIN/APPROVER OPS =====
const APPROVER_ROLES = ["admin", "super_admin", "approver", "approver_level_1", "approver_level_2"];

async function getApproverContext(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId);
  const roles = (data ?? []).map((r) => r.role as string);
  const isSuper = roles.includes("super_admin");
  const isAdmin = isSuper || roles.includes("admin");
  const isL1 = isAdmin || roles.includes("approver_level_1") || roles.includes("approver");
  const isL2 = isAdmin || roles.includes("approver_level_2");
  if (!roles.some((r) => APPROVER_ROLES.includes(r))) {
    throw new Error("Bạn không có quyền duyệt");
  }
  return { roles, isAdmin, isSuper, isL1, isL2 };
}

async function assertApprover(userId: string) {
  await getApproverContext(userId);
}

// Status filter "buckets" used by the approvals tabs.
const PENDING_STATUSES = ["pending", "pending_level_1", "pending_level_2"];
const PENDING_L1_STATUSES = ["pending", "pending_level_1"];
const PENDING_L2_STATUSES = ["pending_level_2"];
const APPROVED_STATUSES = ["approved", "approved_final", "assigned", "in_progress"];
const REJECTED_STATUSES = ["rejected", "rejected_level_1", "rejected_level_2"];

const ListInput = z.object({
  status: z.enum([
    "all", "pending", "pending_l1", "pending_l2",
    "approved", "rejected", "cancelled", "completed",
  ]).default("all"),
  from: z.string().optional().nullable(),
  to: z.string().optional().nullable(),
  search: z.string().optional().nullable(),
}).partial();

export const listBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const ctx = await getApproverContext(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("booking_requests")
      .select("*, vehicles!booking_requests_vehicle_id_fkey(name, plate_number), drivers(full_name, phone)")
      .order("created_at", { ascending: false })
      .limit(300);

    // Translate UI status buckets to actual DB status values
    let statusList: string[] | null = null;
    if (data.status === "pending") {
      // Visibility by role: L1 sees L1 pending; L2 sees L2 pending; admin sees all
      if (ctx.isAdmin) statusList = [...PENDING_STATUSES];
      else if (ctx.isL2 && !ctx.isL1) statusList = [...PENDING_L2_STATUSES];
      else if (ctx.isL1 && !ctx.isL2) statusList = [...PENDING_L1_STATUSES];
      else statusList = [...PENDING_STATUSES];
    } else if (data.status === "pending_l1") statusList = [...PENDING_L1_STATUSES];
    else if (data.status === "pending_l2") statusList = [...PENDING_L2_STATUSES];
    else if (data.status === "approved") statusList = [...APPROVED_STATUSES];
    else if (data.status === "rejected") statusList = [...REJECTED_STATUSES];
    else if (data.status === "completed") statusList = ["completed"];
    else if (data.status === "cancelled") statusList = ["cancelled"];

    if (statusList) q = q.in("status", statusList as never[]);
    if (data.from) q = q.gte("start_time", data.from);
    if (data.to) q = q.lte("start_time", data.to);
    if (data.search) q = q.or(
      `requester_name.ilike.%${data.search}%,tracking_code.ilike.%${data.search}%,request_code.ilike.%${data.search}%,destination.ilike.%${data.search}%`,
    );
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

// Check overlap for vehicle/driver excluding given booking id.
// Includes tentative assignment (pending_level_2) so a "tạm phân công" reserves the slot.
type ConflictHit = {
  kind: "vehicle" | "driver";
  message: string;
  request_code: string | null;
  tracking_code: string | null;
  start_time: string;
  end_time: string;
  status: string;
};

async function checkConflictDetailed(opts: {
  vehicle_id?: string | null;
  driver_id?: string | null;
  start_time: string;
  end_time: string;
  exclude_id?: string;
}): Promise<ConflictHit[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const RESERVED_STATUSES = [
    "pending_level_2",
    "approved",
    "approved_final",
    "assigned",
    "in_progress",
  ];
  const hits: ConflictHit[] = [];
  for (const kind of ["vehicle", "driver"] as const) {
    const id = kind === "vehicle" ? opts.vehicle_id : opts.driver_id;
    if (!id) continue;
    let q = supabaseAdmin
      .from("booking_requests")
      .select("id, request_code, tracking_code, start_time, end_time, status")
      .in("status", RESERVED_STATUSES as never[])
      .lt("start_time", opts.end_time)
      .gt("end_time", opts.start_time);
    if (kind === "vehicle") q = q.eq("vehicle_id", id);
    else q = q.eq("driver_id", id);
    if (opts.exclude_id) q = q.neq("id", opts.exclude_id);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    for (const row of data ?? []) {
      const label = kind === "vehicle"
        ? "Xe đã có lịch sử dụng trùng khoảng thời gian này"
        : "Lái xe đã có lịch công tác trùng khoảng thời gian này";
      hits.push({
        kind,
        message: label,
        request_code: row.request_code as string | null,
        tracking_code: row.tracking_code as string | null,
        start_time: row.start_time as string,
        end_time: row.end_time as string,
        status: row.status as string,
      });
    }
  }
  return hits;
}

async function checkConflict(opts: {
  vehicle_id?: string | null;
  driver_id?: string | null;
  start_time: string;
  end_time: string;
  exclude_id?: string;
}) {
  const hits = await checkConflictDetailed(opts);
  const tz = "Asia/Ho_Chi_Minh";
  return hits.map(
    (h) =>
      `${h.message} (Phiếu ${h.request_code ?? h.tracking_code}: ${new Date(h.start_time).toLocaleString("vi-VN", { timeZone: tz })} - ${new Date(h.end_time).toLocaleString("vi-VN", { timeZone: tz })})`,
  );
}

// Public server fn for UI to preview conflicts before approving
export const previewBookingConflict = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      booking_id: z.string().uuid(),
      vehicle_id: z.string().uuid().optional().nullable(),
      driver_id: z.string().uuid().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertApprover(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: b } = await supabaseAdmin
      .from("booking_requests")
      .select("start_time, end_time")
      .eq("id", data.booking_id)
      .maybeSingle();
    if (!b) return [] as ConflictHit[];
    return checkConflictDetailed({
      vehicle_id: data.vehicle_id ?? null,
      driver_id: data.driver_id ?? null,
      start_time: b.start_time as string,
      end_time: b.end_time as string,
      exclude_id: data.booking_id,
    });
  });

// Resolve the auth user_id linked to a driver. If drivers.user_id is empty,
// try to auto-link by matching drivers.email to an auth user (and persist it).
async function resolveDriverUserId(driverId: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: driver } = await supabaseAdmin
    .from("drivers")
    .select("id, user_id, email")
    .eq("id", driverId)
    .maybeSingle();
  if (!driver) return null;
  if (driver.user_id) return driver.user_id;
  if (!driver.email) return null;
  const { data: matched } = await supabaseAdmin
    .from("profiles")
    .select("id, email")
    .ilike("email", driver.email)
    .maybeSingle();
  if (!matched?.id) return null;
  await supabaseAdmin.from("drivers").update({ user_id: matched.id }).eq("id", driver.id);
  return matched.id;
}


// Build & insert driver notification (and audit) when L2 finalizes assignment.
async function notifyDriverAssigned(opts: {
  booking_id: string;
  driver_id: string;
  notification_type?: string;
  titleOverride?: string;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: driver } = await supabaseAdmin
    .from("drivers")
    .select("id, full_name, user_id, email")
    .eq("id", opts.driver_id)
    .maybeSingle();
  if (!driver) return;
  const userId = driver.user_id ?? (await resolveDriverUserId(opts.driver_id));
  if (!userId) return; // driver not linked to any auth user — skip silently


  const { data: booking } = await supabaseAdmin
    .from("booking_requests")
    .select(
      "request_code, tracking_code, requester_name, department, start_time, end_time, pickup_location, destination, purpose, passengers, notes, vehicles!booking_requests_vehicle_id_fkey(name, plate_number)",
    )
    .eq("id", opts.booking_id)
    .maybeSingle();
  if (!booking) return;

  const tz = "Asia/Ho_Chi_Minh";
  const fmt = (d: string) =>
    new Date(d).toLocaleString("vi-VN", { timeZone: tz, hour12: false });
  const v = (booking as unknown as { vehicles?: { name?: string; plate_number?: string | null } | null }).vehicles;
  const lines = [
    `Mã yêu cầu: ${booking.request_code ?? booking.tracking_code}`,
    `Người đề nghị: ${booking.requester_name} (${booking.department})`,
    `Thời gian đi: ${fmt(booking.start_time as string)}`,
    `Thời gian về: ${fmt(booking.end_time as string)}`,
    `Điểm xuất phát: ${booking.pickup_location}`,
    `Nơi đến: ${booking.destination}`,
    `Mục đích: ${booking.purpose}`,
    `Số người: ${booking.passengers}`,
    v?.name ? `Xe: ${v.name}${v.plate_number ? ` (${v.plate_number})` : ""}` : null,
    booking.notes ? `Ghi chú: ${booking.notes}` : null,
  ].filter(Boolean) as string[];

  await supabaseAdmin.from("notifications").insert({
    recipient_user_id: userId,
    recipient_role: "driver",
    booking_id: opts.booking_id,
    title: opts.titleOverride ?? "Anh/Chị có chuyến xe mới được phân công",
    message: lines.join("\n"),
    notification_type: opts.notification_type ?? "driver_assignment",
  });

}

async function notifyDriverUnassigned(opts: { booking_id: string; driver_id: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: driver } = await supabaseAdmin
    .from("drivers")
    .select("user_id")
    .eq("id", opts.driver_id)
    .maybeSingle();
  const userId = driver?.user_id ?? (await resolveDriverUserId(opts.driver_id));
  if (!userId) return;
  const { data: booking } = await supabaseAdmin
    .from("booking_requests")
    .select("request_code, tracking_code, start_time, end_time, destination")
    .eq("id", opts.booking_id)
    .maybeSingle();
  if (!booking) return;
  const tz = "Asia/Ho_Chi_Minh";
  const fmt = (d: string) => new Date(d).toLocaleString("vi-VN", { timeZone: tz, hour12: false });
  await supabaseAdmin.from("notifications").insert({
    recipient_user_id: userId,
    recipient_role: "driver",
    booking_id: opts.booking_id,
    title: "Chuyến xe đã được hủy phân công",
    message: `Phiếu ${booking.request_code ?? booking.tracking_code} (${fmt(booking.start_time as string)} → ${booking.destination}) đã được hủy phân công cho Anh/Chị.`,
    notification_type: "driver_unassigned",
  });
}


// ============= 2-LEVEL APPROVAL =============

const ApproveL1Input = z.object({
  id: z.string().uuid(),
  vehicle_id: z.string().uuid({ message: "Vui lòng chọn xe" }),
  driver_id: z.string().uuid({ message: "Vui lòng chọn lái xe" }),
  note: z.string().trim().max(500).optional().nullable(),
});

export const approveBookingLevel1 = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ApproveL1Input.parse(d))
  .handler(async ({ data, context }) => {
    const ctx = await getApproverContext(context.userId);
    if (!ctx.isL1) throw new Error("Bạn không có quyền duyệt cấp 1");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: booking, error: bErr } = await supabaseAdmin
      .from("booking_requests").select("*").eq("id", data.id).single();
    if (bErr || !booking) throw new Error("Không tìm thấy yêu cầu");
    if (!["pending", "pending_level_1"].includes(booking.status as string)) {
      throw new Error("Yêu cầu này không ở trạng thái chờ duyệt cấp 1");
    }
    // Conflict check (vehicle + driver) — includes other tentative assignments
    const conflicts = await checkConflict({
      vehicle_id: data.vehicle_id,
      driver_id: data.driver_id,
      start_time: booking.start_time as string,
      end_time: booking.end_time as string,
      exclude_id: data.id,
    });
    if (conflicts.length) throw new Error(conflicts.join(" • "));

    const { error } = await supabaseAdmin
      .from("booking_requests")
      .update({
        status: "pending_level_2",
        vehicle_id: data.vehicle_id,
        driver_id: data.driver_id,
        level_1_approved_by: context.userId,
        level_1_approved_at: new Date().toISOString(),
        level_1_note: data.note ?? null,
        tentatively_assigned_at: new Date().toISOString(),
      } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAudit({
      userId: context.userId, action: "assign_level_1",
      entity_id: data.id,
      new_value: { vehicle_id: data.vehicle_id, driver_id: data.driver_id, note: data.note ?? null },
    });
    return { ok: true };
  });

const RejectL1Input = z.object({
  id: z.string().uuid(),
  reason: z.string().trim().min(2).max(500),
});

export const rejectBookingLevel1 = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RejectL1Input.parse(d))
  .handler(async ({ data, context }) => {
    const ctx = await getApproverContext(context.userId);
    if (!ctx.isL1) throw new Error("Bạn không có quyền duyệt cấp 1");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: booking } = await supabaseAdmin
      .from("booking_requests").select("status").eq("id", data.id).single();
    if (!booking) throw new Error("Không tìm thấy yêu cầu");
    if (!["pending", "pending_level_1"].includes(booking.status as string)) {
      throw new Error("Chỉ có thể từ chối yêu cầu đang chờ duyệt cấp 1");
    }
    const { error } = await supabaseAdmin
      .from("booking_requests")
      .update({
        status: "rejected_level_1",
        reject_reason: data.reason,
        level_1_reject_reason: data.reason,
        level_1_rejected_by: context.userId,
        level_1_rejected_at: new Date().toISOString(),
        rejected_by: context.userId,
        rejected_at: new Date().toISOString(),
      } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAudit({
      userId: context.userId, action: "reject_level_1",
      entity_id: data.id, new_value: { reason: data.reason },
    });
    return { ok: true };
  });

const ApproveL2Input = z.object({
  id: z.string().uuid(),
  // Optional override (admin may force assign without L1 step); normal L2 path uses L1's assignment.
  vehicle_id: z.string().uuid().optional().nullable(),
  driver_id: z.string().uuid().optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
});

export const approveBookingLevel2 = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ApproveL2Input.parse(d))
  .handler(async ({ data, context }) => {
    const ctx = await getApproverContext(context.userId);
    if (!ctx.isL2) throw new Error("Bạn không có quyền phê duyệt cấp 2");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: booking, error: bErr } = await supabaseAdmin
      .from("booking_requests").select("*").eq("id", data.id).single();
    if (bErr || !booking) throw new Error("Không tìm thấy yêu cầu");
    if (!["pending", "pending_level_2"].includes(booking.status as string)) {
      throw new Error("Yêu cầu này không ở trạng thái chờ lãnh đạo phê duyệt");
    }

    // Lãnh đạo cấp 2 chỉ phê duyệt — xe/lái xe đã do cấp 1 phân.
    // Cho phép override (admin) nếu truyền vào, ngược lại dùng giá trị đã có.
    const vehicleId = (data.vehicle_id ?? booking.vehicle_id) as string | null;
    const driverId = (data.driver_id ?? booking.driver_id) as string | null;
    if (!vehicleId || !driverId) {
      throw new Error("Yêu cầu chưa được phân xe và lái xe ở cấp 1");
    }

    // Re-check conflict (loại trừ chính booking này — đang được tạm phân công cho nó)
    const conflicts = await checkConflict({
      vehicle_id: vehicleId,
      driver_id: driverId,
      start_time: booking.start_time as string,
      end_time: booking.end_time as string,
      exclude_id: data.id,
    });
    if (conflicts.length) throw new Error(conflicts.join(" • "));

    const isOut = (booking.trip_scope as string | null) === "out_province";
    const finalName = isOut ? "Trần Đức Anh" : "Nguyễn Đức Thái Hoàng";
    const finalTitle = isOut ? "Giám Đốc Chi nhánh" : "Phó Giám Đốc";

    const { error } = await supabaseAdmin
      .from("booking_requests")
      .update({
        status: "approved_final",
        vehicle_id: vehicleId,
        driver_id: driverId,
        approved_by: context.userId,
        approved_at: new Date().toISOString(),
        level_2_approved_by: context.userId,
        level_2_approved_at: new Date().toISOString(),
        level_2_note: data.note ?? null,
        final_approver_name: finalName,
        final_approver_title: finalTitle,
      } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    const title = `[${booking.request_code ?? booking.tracking_code}] ${booking.requester_name} · ${booking.department}`;
    const { error: calErr } = await supabaseAdmin
      .from("booking_calendar_events")
      .upsert(
        {
          booking_id: data.id,
          vehicle_id: vehicleId,
          driver_id: driverId,
          title,
          location: `${booking.pickup_location} → ${booking.destination}`,
          notes: booking.purpose,
          start_time: booking.start_time,
          end_time: booking.end_time,
        },
        { onConflict: "booking_id" },
      );
    if (calErr) throw new Error("Đã duyệt nhưng tạo lịch thất bại: " + calErr.message);

    await writeAudit({
      userId: context.userId, action: "final_approval_completed",
      entity_id: data.id,
      new_value: { vehicle_id: vehicleId, driver_id: driverId, final_approver_name: finalName },
    });

    // Gửi thông báo chính thức cho lái xe (chỉ ở bước cấp 2 phê duyệt)
    await notifyDriverAssigned({ booking_id: data.id, driver_id: driverId });

    await supabaseAdmin.from("email_logs").insert({
      to_email: booking.requester_email ?? "requester@unknown",
      subject: `[Đặt xe] Yêu cầu ${booking.request_code ?? booking.tracking_code} đã được phê duyệt`,
      body: `Yêu cầu của bạn đã được lãnh đạo phê duyệt. Mã: ${booking.request_code ?? booking.tracking_code}`,
      status: "queued",
      related_booking_id: data.id,
    });
    return { ok: true };
  });

export const rejectBookingLevel2 = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RejectL1Input.parse(d))
  .handler(async ({ data, context }) => {
    const ctx = await getApproverContext(context.userId);
    if (!ctx.isL2) throw new Error("Bạn không có quyền duyệt cấp 2");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: booking } = await supabaseAdmin
      .from("booking_requests").select("status").eq("id", data.id).single();
    if (!booking) throw new Error("Không tìm thấy yêu cầu");
    if (!["pending", "pending_level_2"].includes(booking.status as string)) {
      throw new Error("Chỉ có thể từ chối yêu cầu đang chờ lãnh đạo phê duyệt");
    }
    const { error } = await supabaseAdmin
      .from("booking_requests")
      .update({
        status: "rejected_level_2",
        // Giải phóng xe/lái xe đã tạm phân công để slot có thể được tái sử dụng
        vehicle_id: null,
        driver_id: null,
        tentatively_assigned_at: null,
        reject_reason: data.reason,
        level_2_reject_reason: data.reason,
        level_2_rejected_by: context.userId,
        level_2_rejected_at: new Date().toISOString(),
        rejected_by: context.userId,
        rejected_at: new Date().toISOString(),
      } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAudit({
      userId: context.userId, action: "reject_level_2",
      entity_id: data.id, new_value: { reason: data.reason },
    });
    return { ok: true };
  });

// ===== Legacy aliases — kept so older callers keep working =====
// (existing /admin/approvals already replaced, but other callers may exist)
export const approveBooking = approveBookingLevel2;
export const rejectBooking = rejectBookingLevel2;

export const cancelBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertApprover(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("booking_requests")
      .update({ status: "cancelled" })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAudit({ userId: context.userId, action: "cancel_booking", entity_id: data.id });
    return { ok: true };
  });

export const completeBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertApprover(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("booking_requests")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAudit({ userId: context.userId, action: "complete_booking", entity_id: data.id });
    return { ok: true };
  });

export const listDriverBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // 1) Find driver by user_id link
    let { data: driver } = await supabaseAdmin
      .from("drivers")
      .select("id, full_name, email, user_id")
      .eq("user_id", context.userId)
      .maybeSingle();

    // 2) Fallback — match by email of the auth user and auto-link
    if (!driver) {
      const authEmail = (context.claims as { email?: string } | null | undefined)?.email ?? null;
      if (authEmail) {
        const { data: byEmail } = await supabaseAdmin
          .from("drivers")
          .select("id, full_name, email, user_id")
          .ilike("email", authEmail)
          .maybeSingle();
        if (byEmail) {
          if (!byEmail.user_id) {
            await supabaseAdmin.from("drivers").update({ user_id: context.userId }).eq("id", byEmail.id);
          }
          driver = byEmail;
        }
      }
    }

    if (!driver) {
      return {
        driver: null,
        bookings: [],
        unlinked: true,
        message: "Tài khoản lái xe chưa được liên kết với hồ sơ lái xe. Vui lòng liên hệ quản trị viên.",
      };
    }

    const { data: bookings, error } = await supabaseAdmin
      .from("booking_requests")
      .select("id, request_code, tracking_code, requester_name, requester_phone, requester_email, department, purpose, pickup_location, destination, start_time, end_time, status, notes, trip_scope, passengers, approved_at, level_2_approved_at, vehicles!booking_requests_vehicle_id_fkey(name, plate_number)")
      .eq("driver_id", driver.id)
      .in("status", ["approved", "approved_final", "in_progress", "completed"])
      .order("start_time", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return { driver, bookings: bookings ?? [], unlinked: false, message: null };
  });


// Resources used in approval modal
export const listResourcesForApproval = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertApprover(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [vRes, dRes] = await Promise.all([
      supabaseAdmin.from("vehicles").select("id, name, plate_number, vehicle_type, seats, status").eq("active", true).order("name"),
      supabaseAdmin.from("drivers").select("id, full_name, phone, status").eq("active", true).order("full_name"),
    ]);
    return {
      vehicles: vRes.data ?? [],
      drivers: dRes.data ?? [],
    };
  });

// Public: list active vehicles for booking form dropdown
export const listActiveVehiclesPublic = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("vehicles")
    .select("id, name, plate_number, seats, vehicle_type, status")
    .eq("active", true)
    .in("status", ["available", "busy"])
    .order("seats", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
});

// Public: get booking + passengers + department + vehicle/driver for document
export const getBookingDocument = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(4).max(32).regex(/^[A-Z0-9_-]+$/i, "Mã không hợp lệ") }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.toUpperCase();
    const { data: booking, error } = await supabaseAdmin
      .from("booking_requests")
      .select(
        "*, vehicle:vehicles!booking_requests_vehicle_id_fkey(id, name, plate_number, seats, vehicle_type), requested_vehicle:vehicles!booking_requests_requested_vehicle_id_fkey(id, name, plate_number, seats, vehicle_type), drivers(full_name, phone), departments(id, name, code)"
      )
      .or(`tracking_code.eq.${code},request_code.eq.${code}`)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!booking) return null;
    const { data: passengers } = await supabaseAdmin
      .from("trip_passengers")
      .select("full_name, position, phone, sort_order")
      .eq("booking_id", booking.id)
      .order("sort_order", { ascending: true });
    const { data: docSetting } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", "document")
      .maybeSingle();
    const docCfg = (docSetting?.value as { show_department_manager_signature?: boolean } | null) ?? null;
    const showDeptMgr = docCfg?.show_department_manager_signature ?? true;
    return { booking, passengers: passengers ?? [], showDeptMgr };
  });

export const logDocumentAction = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      booking_id: z.string().uuid(),
      action: z.enum([
        "view_vehicle_request_document",
        "print_vehicle_request_document",
        "download_vehicle_request_word",
        "download_vehicle_request_pdf",
      ]),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let userId: string | null = null;
    let userEmail: string | null = null;
    try {
      const req = getRequest();
      const authHeader = req?.headers?.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        const token = authHeader.slice(7);
        const { data: claimsData } = await supabaseAdmin.auth.getClaims(token);
        if (claimsData?.claims) {
          userId = (claimsData.claims.sub as string) ?? null;
          userEmail = (claimsData.claims as { email?: string }).email ?? null;
        }
      }
    } catch {
      // anonymous viewer — skip user attribution
    }
    await supabaseAdmin.from("audit_logs").insert({
      user_id: userId,
      user_email: userEmail,
      action: data.action,
      entity_type: "booking",
      entity_id: data.booking_id,
    });
    return { ok: true };
  });
