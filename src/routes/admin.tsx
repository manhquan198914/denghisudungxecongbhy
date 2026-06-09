import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({ meta: [{ title: "Quản trị - VietinBank BHY" }] }),
  component: AdminLayout,
  errorComponent: AdminError,
});

function AdminError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container mx-auto max-w-lg py-12">
      <Card>
        <CardHeader><CardTitle>Đã có lỗi xảy ra</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground break-words">{error?.message ?? "Lỗi không xác định"}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={reset}>Thử lại</Button>
            <Link to="/" className="text-primary hover:underline self-center">← Về trang chủ</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AdminLayout() {
  const { user, loading, isAdmin, isApprover, isReportUser, isDriver, isViewer, roles, signOut, mustChangePassword } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) { navigate({ to: "/auth" }); return; }
    if (mustChangePassword) navigate({ to: "/change-password" });
  }, [loading, user, mustChangePassword, navigate]);

  if (loading) return <div className="p-8 text-center text-muted-foreground">Đang tải...</div>;
  if (!user) return null;
  if (mustChangePassword) return null;

  const allowed = isAdmin || isApprover || isReportUser || isDriver || isViewer;
  if (!allowed) {
    return (
      <div className="container mx-auto max-w-md py-12">
        <Card>
          <CardHeader><CardTitle>Không có quyền truy cập</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Tài khoản <strong>{user.email}</strong> chưa được Admin cấp quyền.
            </p>
            <Link to="/" className="text-primary hover:underline">← Về trang chủ</Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AdminSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center justify-between gap-4 border-b bg-sidebar text-sidebar-foreground px-4">
            <div className="flex items-center gap-2">
              <SidebarTrigger />
              <span className="font-semibold">Hệ thống Quản lý Xe Công Vụ</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="text-right hidden sm:block">
                <div className="font-medium leading-tight">{user.user_metadata?.full_name ?? user.email}</div>
                <div className="text-xs opacity-80 flex gap-1 justify-end">
                  {roles.map((r) => (
                    <Badge key={r} variant="secondary" className="text-[10px] py-0">{r}</Badge>
                  ))}
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={signOut}>Đăng xuất</Button>
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
