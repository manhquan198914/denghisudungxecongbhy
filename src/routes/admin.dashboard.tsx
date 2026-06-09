import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Car, UserCog, FileText, CheckCircle2, Clock, AlertCircle, Building2 } from "lucide-react";

export const Route = createFileRoute("/admin/dashboard")({
  component: Dashboard,
});

type Stats = {
  todayCount: number;
  pendingCount: number;
  approvedCount: number;
  monthCompletedCount: number;
  availableVehicles: number;
  availableDrivers: number;
  departmentCount: number;
};

function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
        const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);

        const [today, pending, approved, monthDone, vehicles, drivers, depts] = await Promise.all([
          supabase.from("booking_requests").select("id", { count: "exact", head: true }).gte("created_at", todayStart.toISOString()),
          supabase.from("booking_requests").select("id", { count: "exact", head: true }).in("status", ["pending", "pending_level_1", "pending_level_2"]),
          supabase.from("booking_requests").select("id", { count: "exact", head: true }).in("status", ["approved", "approved_final", "assigned", "in_progress"]),
          supabase.from("booking_requests").select("id", { count: "exact", head: true }).in("status", ["approved", "approved_final"]).gte("created_at", monthStart.toISOString()),
          supabase.from("vehicles").select("id", { count: "exact", head: true }).eq("status", "available"),
          supabase.from("drivers").select("id", { count: "exact", head: true }).eq("status", "available"),
          supabase.from("departments").select("id", { count: "exact", head: true }).eq("active", true),
        ]);

        setS({
          todayCount: today.count ?? 0,
          pendingCount: pending.count ?? 0,
          approvedCount: approved.count ?? 0,
          monthCompletedCount: monthDone.count ?? 0,
          availableVehicles: vehicles.count ?? 0,
          availableDrivers: drivers.count ?? 0,
          departmentCount: depts.count ?? 0,
        });
      } catch (e) {
        setErr((e as Error).message);
      }
    })();
  }, []);

  if (err) return <p className="text-destructive">Lỗi: {err}</p>;
  if (!s) return <p className="text-muted-foreground">Đang tải...</p>;

  const cards = [
    { label: "Yêu cầu hôm nay", value: s.todayCount, icon: FileText, color: "text-primary" },
    { label: "Chờ duyệt", value: s.pendingCount, icon: Clock, color: "text-warning" },
    { label: "Đã duyệt", value: s.approvedCount, icon: CheckCircle2, color: "text-success" },
    { label: "Đã duyệt trong tháng", value: s.monthCompletedCount, icon: AlertCircle, color: "text-primary" },
    { label: "Xe sẵn sàng", value: s.availableVehicles, icon: Car, color: "text-success" },
    { label: "Lái xe sẵn sàng", value: s.availableDrivers, icon: UserCog, color: "text-success" },
    { label: "Phòng ban", value: s.departmentCount, icon: Building2, color: "text-muted-foreground" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard tổng quan</h1>
        <p className="text-sm text-muted-foreground">Hệ thống Quản lý Xe Công Vụ — VietinBank Chi nhánh Bắc Hưng Yên</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{c.label}</p>
                  <p className="text-3xl font-bold mt-1">{c.value}</p>
                </div>
                <c.icon className={`w-8 h-8 ${c.color}`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Lộ trình triển khai</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-1">
          <p>✅ <strong>Giai đoạn 1-3 (đang dùng):</strong> Database nền tảng, layout quản trị, CRUD xe/lái xe/phòng ban/người dùng/phân quyền.</p>
          <p>⏭ <strong>Giai đoạn 4-5:</strong> Nâng cấp luồng đặt xe + phê duyệt + chống trùng lịch.</p>
          <p>⏭ <strong>Giai đoạn 6-8:</strong> Lịch xe trực quan, báo cáo Excel, audit log viewer, settings.</p>
          <p>⏭ <strong>Giai đoạn 9:</strong> Google Calendar + Email thật (cần cấu hình OAuth + email domain).</p>
        </CardContent>
      </Card>
    </div>
  );
}
