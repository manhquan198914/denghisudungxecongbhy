import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

export type AppRole =
  | "super_admin"
  | "admin"
  | "approver_level_1"
  | "approver_level_2"
  | "driver"
  // legacy values kept for backward compatibility with existing rows
  | "approver"
  | "report_user"
  | "viewer";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async (uid: string) => {
      const [{ data: rolesData }, { data: prof }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", uid),
        supabase.from("profiles").select("must_change_password").eq("id", uid).maybeSingle(),
      ]);
      setRoles((rolesData ?? []).map((r) => r.role as AppRole));
      setMustChangePassword(!!(prof as { must_change_password?: boolean } | null)?.must_change_password);
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      if (session?.user) setTimeout(() => fetchProfile(session.user.id), 0);
      else { setRoles([]); setMustChangePassword(false); }
    });

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) await fetchProfile(session.user.id);
      setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const isSuper = roles.includes("super_admin");
  const isAdmin = isSuper || roles.includes("admin");
  // Approver Level 1 — also accepts legacy "approver" role
  const isApproverL1 = isSuper || isAdmin || roles.includes("approver_level_1") || roles.includes("approver");
  const isApproverL2 = isSuper || isAdmin || roles.includes("approver_level_2");
  const isAnyApprover = isApproverL1 || isApproverL2;
  const isDriver = isSuper || roles.includes("driver");

  return {
    user,
    roles,
    loading,
    mustChangePassword,
    isSuperAdmin: isSuper,
    isAdmin,
    isApprover: isAnyApprover,
    isApproverL1,
    isApproverL2,
    isDriver,
    // Reports access: admins + approvers (per new spec). Drivers excluded.
    isReportUser: isAdmin || isAnyApprover,
    isViewer: roles.length > 0,
    hasAnyAdminAccess: isAdmin || isAnyApprover || isDriver,
    signOut: async () => {
      await supabase.auth.signOut();
      window.location.href = "/";
    },
  };
}
