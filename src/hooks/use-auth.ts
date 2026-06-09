import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

export type AppRole = "super_admin" | "admin" | "approver" | "driver" | "report_user" | "viewer";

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
  return {
    user,
    roles,
    loading,
    mustChangePassword,
    isSuperAdmin: isSuper,
    isAdmin: isSuper || roles.includes("admin"),
    isApprover: isSuper || roles.includes("admin") || roles.includes("approver"),
    isDriver: isSuper || roles.includes("driver"),
    isReportUser: isSuper || roles.includes("admin") || roles.includes("report_user"),
    isViewer: roles.length > 0,
    hasAnyAdminAccess: isSuper || roles.includes("admin") || roles.includes("approver") || roles.includes("report_user") || roles.includes("driver") || roles.includes("viewer"),
    signOut: async () => {
      await supabase.auth.signOut();
      window.location.href = "/";
    },
  };
}
