import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/app")({
  head: () => ({ meta: [{ title: "Bảng điều khiển - VietinBank BHY" }] }),
  component: AppShell,
});

function AppShell() {
  const { user, roles, loading, isAdmin, isApprover, isApproverL1, isApproverL2, isDriver, signOut, mustChangePassword } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading || !user) return;
    if (mustChangePassword) { navigate({ to: "/change-password" }); return; }
    // L1 approvers land directly on their approval queue
    if (isApproverL1 && !isAdmin && !isApproverL2) navigate({ to: "/admin/approvals" });
  }, [loading, user, mustChangePassword, isApproverL1, isApproverL2, isAdmin, navigate]);

  if (loading) return <div className="p-8 text-center text-muted-foreground">Đang tải...</div>;

  if (!user) {
    return (
      <div className="container mx-auto max-w-md py-12">
        <Card>
          <CardHeader><CardTitle>Chưa đăng nhập</CardTitle></CardHeader>
          <CardContent>
            <Link to="/auth"><Button className="w-full">Đăng nhập</Button></Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-sidebar text-sidebar-foreground">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <div className="font-semibold">VietinBank BHY — Bảng điều khiển</div>
          <div className="flex items-center gap-3 text-sm">
            <span>{user.email}</span>
            <Button size="sm" variant="secondary" onClick={signOut}>Đăng xuất</Button>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Chào mừng, {user.email}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>Vai trò hiện tại: <strong>{roles.length ? roles.join(", ") : "Chưa được phân quyền"}</strong></p>
            {!roles.length && (
              <p className="text-muted-foreground">
                Tài khoản của bạn chưa được Admin phân quyền. Vui lòng liên hệ Admin để được cấp quyền
                <strong> approver</strong> (TP Tổ chức Tổng hợp), <strong>driver</strong> (Lái xe) hoặc <strong>admin</strong>.
              </p>
            )}
            {isApprover && (
              <div className="rounded-md border bg-muted/40 p-3 space-y-2">
                <div className="font-medium">Phê duyệt yêu cầu đặt xe</div>
                <Button onClick={() => navigate({ to: "/admin/approvals" })}>
                  {isApproverL1 && !isApproverL2 ? "Vào trang phê duyệt cấp 1"
                    : isApproverL2 && !isApproverL1 ? "Vào trang phê duyệt cấp 2"
                    : "Vào trang phê duyệt"}
                </Button>
              </div>
            )}
            <ul className="list-disc pl-5 text-muted-foreground space-y-1">
              {isDriver && (
                <li>
                  <Button size="sm" variant="outline" className="h-auto py-1" onClick={() => navigate({ to: "/driver/schedule" })}>
                    Xem lịch công tác
                  </Button>
                </li>
              )}
              {isAdmin && <li><Link to="/admin" className="text-primary hover:underline">→ Quản trị hệ thống (phân quyền, lái xe, người dùng)</Link></li>}
            </ul>
            <Link to="/" className="text-primary hover:underline">← Về trang đặt xe</Link>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
