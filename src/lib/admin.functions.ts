import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const RoleEnum = z.enum([
  "super_admin", "admin", "approver_level_1", "approver_level_2", "driver",
  // legacy values still accepted for backward compatibility
  "approver", "report_user", "viewer",
]);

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

async function assertSuperAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "super_admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Chỉ Super Admin được thực hiện");
}

async function writeAudit(opts: {
  userId: string;
  userEmail?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  old_value?: unknown;
  new_value?: unknown;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("audit_logs").insert({
    user_id: opts.userId,
    user_email: opts.userEmail ?? null,
    action: opts.action,
    entity_type: opts.entity_type,
    entity_id: opts.entity_id ?? null,
    old_value: (opts.old_value as never) ?? null,
    new_value: (opts.new_value as never) ?? null,
  });
}

// ===== ROLE ASSIGNMENTS =====
export const listRoleAssignments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("role_assignments")
      .select("*")
      .order("role", { ascending: true })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const UpsertRoleInput = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  role: RoleEnum,
  full_name: z.string().trim().max(150).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  department: z.string().trim().max(100).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
});

export const upsertRoleAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => UpsertRoleInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    if (data.role === "super_admin") await assertSuperAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error: raErr } = await supabaseAdmin
      .from("role_assignments")
      .upsert(data, { onConflict: "email,role" });
    if (raErr) throw new Error(raErr.message);

    const { data: existing } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .ilike("email", data.email)
      .maybeSingle();
    if (existing?.id) {
      await supabaseAdmin
        .from("user_roles")
        .upsert({ user_id: existing.id, role: data.role }, { onConflict: "user_id,role" });
    }
    await writeAudit({
      userId: context.userId,
      action: "upsert_role",
      entity_type: "role_assignment",
      entity_id: data.email,
      new_value: data,
    });
    return { ok: true };
  });

export const deleteRoleAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row } = await supabaseAdmin
      .from("role_assignments")
      .select("email, role")
      .eq("id", data.id)
      .maybeSingle();
    if (row?.role === "super_admin") await assertSuperAdmin(context.userId);

    const { error } = await supabaseAdmin.from("role_assignments").delete().eq("id", data.id);
    if (error) throw new Error(error.message);

    if (row) {
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("email", row.email)
        .maybeSingle();
      if (prof?.id) {
        await supabaseAdmin
          .from("user_roles")
          .delete()
          .eq("user_id", prof.id)
          .eq("role", row.role);
      }
    }
    await writeAudit({
      userId: context.userId,
      action: "delete_role",
      entity_type: "role_assignment",
      entity_id: row?.email ?? data.id,
      old_value: row,
    });
    return { ok: true };
  });

// ===== DEPARTMENTS =====
export const listDepartments = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("departments")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
});

const DeptInput = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().max(50).optional().nullable(),
  name: z.string().trim().min(2).max(150),
  active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const upsertDepartment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DeptInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.id) {
      const { error } = await supabaseAdmin.from("departments").update(data).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { id: _i, ...payload } = data;
      const { error } = await supabaseAdmin.from("departments").insert(payload);
      if (error) throw new Error(error.message);
    }
    await writeAudit({
      userId: context.userId,
      action: data.id ? "update_department" : "create_department",
      entity_type: "department",
      entity_id: data.id ?? data.name,
      new_value: data,
    });
    return { ok: true };
  });

export const deleteDepartment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("departments").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAudit({ userId: context.userId, action: "delete_department", entity_type: "department", entity_id: data.id });
    return { ok: true };
  });

// ===== VEHICLES =====
export const listVehicles = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("vehicles")
    .select("*")
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
});

const VehicleInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(150),
  plate_number: z.string().trim().max(30).optional().nullable(),
  vehicle_type: z.enum(["sedan_4", "transfer", "van_7", "van_16"]),
  seats: z.number().int().min(1).max(60),
  status: z.enum(["available", "busy", "maintenance", "inactive"]).default("available"),
  active: z.boolean().default(true),
  note: z.string().trim().max(500).optional().nullable(),
});

export const upsertVehicle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => VehicleInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.id) {
      const { error } = await supabaseAdmin.from("vehicles").update(data).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { id: _i, ...payload } = data;
      const { error } = await supabaseAdmin.from("vehicles").insert(payload);
      if (error) throw new Error(error.message);
    }
    await writeAudit({
      userId: context.userId,
      action: data.id ? "update_vehicle" : "create_vehicle",
      entity_type: "vehicle",
      entity_id: data.id ?? data.name,
      new_value: data,
    });
    return { ok: true };
  });

export const deleteVehicle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("vehicles").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAudit({ userId: context.userId, action: "delete_vehicle", entity_type: "vehicle", entity_id: data.id });
    return { ok: true };
  });

// ===== DRIVERS =====
export const listDrivers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("drivers")
      .select("*")
      .order("full_name", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const DriverInput = z.object({
  id: z.string().uuid().optional(),
  full_name: z.string().trim().min(2).max(150),
  email: z.string().trim().toLowerCase().email().max(255).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  license_no: z.string().trim().max(50).optional().nullable(),
  active: z.boolean().default(true),
  status: z.enum(["available", "busy", "inactive", "on_leave"]).default("available"),
  department_id: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const upsertDriver = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DriverInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let user_id: string | null = null;
    if (data.email) {
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("email", data.email)
        .maybeSingle();
      user_id = prof?.id ?? null;
    }

    const payload = { ...data, user_id };
    if (data.id) {
      const { error } = await supabaseAdmin.from("drivers").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { id: _ignore, ...insertPayload } = payload;
      const { error } = await supabaseAdmin.from("drivers").insert(insertPayload);
      if (error) throw new Error(error.message);
    }
    await writeAudit({
      userId: context.userId,
      action: data.id ? "update_driver" : "create_driver",
      entity_type: "driver",
      entity_id: data.id ?? data.full_name,
      new_value: data,
    });
    return { ok: true };
  });

export const deleteDriver = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("drivers").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAudit({ userId: context.userId, action: "delete_driver", entity_type: "driver", entity_id: data.id });
    return { ok: true };
  });

// ===== USERS (active sign-in profiles + assigned roles) =====
export const listActiveUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profiles, error } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, phone, avatar_url, status, department_id, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = (profiles ?? []).map((p) => p.id);
    const rolesMap = new Map<string, string[]>();
    if (ids.length) {
      const { data: roles } = await supabaseAdmin
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", ids);
      (roles ?? []).forEach((r) => {
        const arr = rolesMap.get(r.user_id) ?? [];
        arr.push(r.role);
        rolesMap.set(r.user_id, arr);
      });
    }
    return (profiles ?? []).map((p) => ({ ...p, roles: rolesMap.get(p.id) ?? [] }));
  });

const UpdateProfileInput = z.object({
  id: z.string().uuid(),
  full_name: z.string().trim().max(150).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  department_id: z.string().uuid().optional().nullable(),
  status: z.enum(["active", "inactive"]),
});

export const updateUserProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => UpdateProfileInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data;
    const { error } = await supabaseAdmin.from("profiles").update(rest).eq("id", id);
    if (error) throw new Error(error.message);
    // if deactivated, also revoke all roles
    if (data.status === "inactive") {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", id);
    }
    await writeAudit({
      userId: context.userId,
      action: data.status === "inactive" ? "deactivate_user" : "update_user",
      entity_type: "user",
      entity_id: id,
      new_value: data,
    });
    return { ok: true };
  });

// ===== AUDIT LOGS =====
export const listAuditLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });
