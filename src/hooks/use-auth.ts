import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

export type AppRole = "super_admin" | "admin" | "approver" | "driver" | "report_user" | "viewer";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRoles = async (uid: string) => {
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", uid);
      setRoles((data ?? []).map((r) => r.role as AppRole));
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      if (session?.user) setTimeout(() => fetchRoles(session.user.id), 0);
      else setRoles([]);
    });

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) await fetchRoles(session.user.id);
      setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const isSuper = roles.includes("super_admin");
  return {
    user,
    roles,
    loading,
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
