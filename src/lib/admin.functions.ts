import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const RoleEnum = z.enum(["admin", "approver", "driver", "viewer"]);

async function assertAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Bạn không có quyền Admin");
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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Insert role_assignment (idempotent on email+role)
    const { error: raErr } = await supabaseAdmin
      .from("role_assignments")
      .upsert(data, { onConflict: "email,role" });
    if (raErr) throw new Error(raErr.message);

    // If user already signed in with this email, grant role immediately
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

    const { error } = await supabaseAdmin.from("role_assignments").delete().eq("id", data.id);
    if (error) throw new Error(error.message);

    // Also revoke from live user_roles if user exists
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
  notes: z.string().trim().max(500).optional().nullable(),
});

export const upsertDriver = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DriverInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Auto-link to profile by email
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
    return { ok: true };
  });

// ===== ACTIVE USERS (signed-in) =====
export const listActiveUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profiles, error } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, avatar_url, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = (profiles ?? []).map((p) => p.id);
    let rolesMap = new Map<string, string[]>();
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
