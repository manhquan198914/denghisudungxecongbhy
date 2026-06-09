import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const RoleEnum = z.enum([
  "super_admin", "admin", "approver_level_1", "approver_level_2", "driver",
  // legacy values still accepted for backward compatibility
  "approver", "report_user", "viewer",
]);

function genTempPassword(): string {
  // 12 chars: 1 upper, 1 lower, 1 number, 1 special, rest random
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const nums = "23456789";
  const syms = "!@#$%&*";
  const all = upper + lower + nums + syms;
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  const arr = [pick(upper), pick(lower), pick(nums), pick(syms)];
  for (let i = 0; i < 8; i++) arr.push(pick(all));
  return arr.sort(() => Math.random() - 0.5).join("");
}

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId)
    .in("role", ["admin", "super_admin"]);
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("Bạn không có quyền Admin");
}

async function isSuperAdmin(userId: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId)
    .eq("role", "super_admin").maybeSingle();
  return !!data;
}

async function audit(opts: {
  userId: string; action: string; entity_type: string;
  entity_id?: string | null; new_value?: unknown; old_value?: unknown;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("audit_logs").insert({
    user_id: opts.userId,
    action: opts.action,
    entity_type: opts.entity_type,
    entity_id: opts.entity_id ?? null,
    new_value: (opts.new_value as never) ?? null,
    old_value: (opts.old_value as never) ?? null,
  });
}

// ============ LIST USERS ============
export const listAllUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profiles, error } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, phone, status, department_id, created_at, must_change_password, last_password_change")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = (profiles ?? []).map((p) => p.id);
    const rolesMap = new Map<string, string[]>();
    if (ids.length) {
      const { data: roles } = await supabaseAdmin
        .from("user_roles").select("user_id, role").in("user_id", ids);
      (roles ?? []).forEach((r) => {
        const arr = rolesMap.get(r.user_id) ?? [];
        arr.push(r.role);
        rolesMap.set(r.user_id, arr);
      });
    }
    return (profiles ?? []).map((p) => ({ ...p, roles: rolesMap.get(p.id) ?? [] }));
  });

// ============ CREATE USER ============
const CreateUserInput = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  full_name: z.string().trim().min(1).max(150),
  phone: z.string().trim().max(30).optional().nullable(),
  department_id: z.string().uuid().optional().nullable(),
  role: RoleEnum,
  password: z.string().min(8).max(72).optional(),
  force_change: z.boolean().default(true),
});

export const adminCreateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CreateUserInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    if (data.role === "super_admin" && !(await isSuperAdmin(context.userId))) {
      throw new Error("Chỉ Super Admin được gán quyền super_admin");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const tempPassword = data.password || genTempPassword();

    // create auth user (email confirmed)
    const { data: created, error: cErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (cErr || !created.user) throw new Error(cErr?.message ?? "Không thể tạo tài khoản");

    const uid = created.user.id;

    // upsert profile (trigger creates one — update with extras)
    await supabaseAdmin.from("profiles").upsert({
      id: uid,
      email: data.email,
      full_name: data.full_name,
      phone: data.phone ?? null,
      department_id: data.department_id ?? null,
      status: "active",
      must_change_password: data.force_change,
    } as never, { onConflict: "id" });

    // assign role
    await supabaseAdmin.from("user_roles")
      .upsert({ user_id: uid, role: data.role }, { onConflict: "user_id,role" });

    // upsert role_assignment for sticky email-based role
    await supabaseAdmin.from("role_assignments")
      .upsert({ email: data.email, role: data.role, full_name: data.full_name, phone: data.phone ?? null },
        { onConflict: "email,role" });

    await audit({
      userId: context.userId, action: "user_created",
      entity_type: "user", entity_id: uid,
      new_value: { email: data.email, role: data.role, force_change: data.force_change },
    });

    return { ok: true, user_id: uid, temp_password: tempPassword };
  });

// ============ UPDATE USER ============
const UpdateUserInput = z.object({
  id: z.string().uuid(),
  full_name: z.string().trim().max(150).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  department_id: z.string().uuid().optional().nullable(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const adminUpdateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => UpdateUserInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data;
    const { error } = await supabaseAdmin.from("profiles").update(rest).eq("id", id);
    if (error) throw new Error(error.message);
    if (data.status === "inactive") {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", id);
      await supabaseAdmin.auth.admin.updateUserById(id, { ban_duration: "876000h" }).catch(() => {});
      await audit({ userId: context.userId, action: "user_deactivated", entity_type: "user", entity_id: id });
    } else if (data.status === "active") {
      await supabaseAdmin.auth.admin.updateUserById(id, { ban_duration: "none" }).catch(() => {});
      await audit({ userId: context.userId, action: "user_updated", entity_type: "user", entity_id: id, new_value: data });
    } else {
      await audit({ userId: context.userId, action: "user_updated", entity_type: "user", entity_id: id, new_value: data });
    }
    return { ok: true };
  });

// ============ CHANGE ROLE ============
const ChangeRoleInput = z.object({
  user_id: z.string().uuid(),
  role: RoleEnum,
});

export const adminChangeUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ChangeRoleInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    if (data.role === "super_admin" && !(await isSuperAdmin(context.userId))) {
      throw new Error("Chỉ Super Admin được gán quyền super_admin");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // get email for role_assignment sync
    const { data: prof } = await supabaseAdmin.from("profiles").select("email").eq("id", data.user_id).maybeSingle();

    // replace all roles with the new one
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id);
    const { error } = await supabaseAdmin.from("user_roles")
      .insert({ user_id: data.user_id, role: data.role });
    if (error) throw new Error(error.message);

    if (prof?.email) {
      await supabaseAdmin.from("role_assignments").delete().eq("email", prof.email);
      await supabaseAdmin.from("role_assignments")
        .insert({ email: prof.email, role: data.role });
    }

    await audit({
      userId: context.userId, action: "role_changed",
      entity_type: "user", entity_id: data.user_id, new_value: { role: data.role },
    });
    return { ok: true };
  });

// ============ RESET PASSWORD (admin) ============
export const adminResetPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const newPassword = genTempPassword();
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.user_id, {
      password: newPassword,
    });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("profiles")
      .update({ must_change_password: true } as never)
      .eq("id", data.user_id);
    await audit({
      userId: context.userId, action: "password_reset_by_admin",
      entity_type: "user", entity_id: data.user_id,
    });
    return { ok: true, temp_password: newPassword };
  });

// ============ DELETE USER (hard delete - super admin only) ============
export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isSuperAdmin(context.userId))) throw new Error("Chỉ Super Admin được xóa hẳn user");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.user_id);
    if (error) throw new Error(error.message);
    await audit({ userId: context.userId, action: "user_deleted", entity_type: "user", entity_id: data.user_id });
    return { ok: true };
  });

// ============ CHANGE OWN PASSWORD ============
const ChangePwdInput = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8).max(72)
    .regex(/[A-Z]/, "Phải có ký tự HOA")
    .regex(/[a-z]/, "Phải có ký tự thường")
    .regex(/[0-9]/, "Phải có số")
    .regex(/[^A-Za-z0-9]/, "Phải có ký tự đặc biệt"),
});

export const changeOwnPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ChangePwdInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // verify current password by signing in
    const SUPABASE_URL = process.env.SUPABASE_URL!;
    const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY!;
    const { createClient } = await import("@supabase/supabase-js");
    const tmp = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    });
    const email = (context.claims as { email?: string })?.email;
    if (!email) throw new Error("Không xác định được email tài khoản");
    const { error: signErr } = await tmp.auth.signInWithPassword({
      email, password: data.current_password,
    });
    if (signErr) throw new Error("Mật khẩu hiện tại không đúng");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(context.userId, {
      password: data.new_password,
    });
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("profiles")
      .update({ must_change_password: false, last_password_change: new Date().toISOString() } as never)
      .eq("id", context.userId);

    await audit({
      userId: context.userId, action: "password_changed",
      entity_type: "user", entity_id: context.userId,
    });
    return { ok: true };
  });

// ============ PASSWORD RESET REQUESTS (public + admin) ============
export const createPasswordResetRequest = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    email: z.string().trim().toLowerCase().email().max(255),
    notes: z.string().trim().max(500).optional(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("password_reset_requests" as never).insert({
      email: data.email, notes: data.notes ?? null, status: "pending",
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listPasswordResetRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("password_reset_requests" as never).select("*").order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []) as Array<{ id: string; email: string; status: string; notes: string | null; created_at: string; handled_at: string | null }>;
  });

export const updatePasswordResetRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    status: z.enum(["pending", "handled", "dismissed"]),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("password_reset_requests" as never).update({
      status: data.status,
      handled_by: context.userId,
      handled_at: new Date().toISOString(),
    } as never).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
