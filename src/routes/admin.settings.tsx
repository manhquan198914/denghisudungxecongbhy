import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getAllSettings,
  saveSetting,
  sendTestEmail,
  getDbStats,
  exportBookingsCsv,
  exportDbSnapshot,
} from "@/lib/settings.functions";
import { useAuth } from "@/hooks/use-auth";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, Send, RefreshCw, Database, AlertTriangle, Download, CheckCircle2, PlugZap } from "lucide-react";

export const Route = createFileRoute("/admin/settings")({ component: SettingsPage });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SettingsMap = Record<string, Record<string, any>>;

function SettingsPage() {
  const { isAdmin } = useAuth();
  const fetchAll = useServerFn(getAllSettings);
  const save = useServerFn(saveSetting);
  const testEmail = useServerFn(sendTestEmail);
  const fetchStats = useServerFn(getDbStats);
  const exportCsv = useServerFn(exportBookingsCsv);
  const exportSnap = useServerFn(exportDbSnapshot);

  const [settings, setSettings] = useState<SettingsMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    fetchAll()
      .then((s) => setSettings(s as SettingsMap))
      .catch((e) => toast.error((e as Error).message))
      .finally(() => setLoading(false));
  }, [fetchAll]);

  const update = (key: string, patch: Record<string, unknown>) =>
    setSettings((s) => (s ? { ...s, [key]: { ...s[key], ...patch } } : s));

  const doSave = async (key: string) => {
    if (!settings) return;
    setSavingKey(key);
    try {
      await save({ data: { key, value: settings[key] } });
      toast.success("Đã lưu cấu hình");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSavingKey(null);
    }
  };

  if (loading || !settings) {
    return (
      <div className="flex items-center justify-center p-16 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Đang tải cấu hình...
      </div>
    );
  }

  const sys = settings.system_info ?? {};
  const email = settings.email ?? {};
  const cal = settings.google_calendar ?? {};
  const rules = settings.booking_rules ?? {};
  const sec = settings.security ?? {};
  const doc = settings.document ?? {};

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Cấu hình hệ thống</h1>

      <Tabs defaultValue="system" className="w-full">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="system">Thông tin hệ thống</TabsTrigger>
          <TabsTrigger value="email">Email thông báo</TabsTrigger>
          <TabsTrigger value="calendar">Google Calendar</TabsTrigger>
          <TabsTrigger value="rules">Quy tắc đặt xe</TabsTrigger>
          {isAdmin && <TabsTrigger value="db">Database & Backup</TabsTrigger>}
          <TabsTrigger value="security">Bảo mật & phân quyền</TabsTrigger>
          <TabsTrigger value="document">Tài liệu</TabsTrigger>
        </TabsList>

        {/* SYSTEM INFO */}
        <TabsContent value="system">
          <Card>
            <CardHeader><CardTitle>Thông tin hệ thống</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                ["system_name", "Tên hệ thống"],
                ["branch_name", "Tên chi nhánh"],
                ["app_title", "Tiêu đề ứng dụng"],
                ["organization_name", "Tổ chức"],
                ["support_phone", "Điện thoại hỗ trợ"],
                ["support_email", "Email hỗ trợ"],
                ["logo_url", "Logo URL"],
              ].map(([k, label]) => (
                <div key={k}>
                  <Label>{label}</Label>
                  <Input
                    value={sys[k] ?? ""}
                    onChange={(e) => update("system_info", { [k]: e.target.value })}
                  />
                </div>
              ))}
              <div className="md:col-span-2">
                <Button onClick={() => doSave("system_info")} disabled={savingKey === "system_info"}>
                  <Save className="mr-2 h-4 w-4" /> Lưu thay đổi
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* EMAIL */}
        <TabsContent value="email">
          <Card>
            <CardHeader><CardTitle>Email thông báo</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 flex items-center gap-3">
                <Switch
                  checked={!!email.email_enabled}
                  onCheckedChange={(v) => update("email", { email_enabled: v })}
                />
                <Label>Bật gửi email thông báo</Label>
              </div>
              {[
                ["approver_email_primary", "Email người duyệt chính"],
                ["approver_email_backup", "Email người duyệt phụ"],
                ["admin_email", "Email quản trị viên"],
                ["smtp_host", "SMTP host"],
                ["smtp_port", "SMTP port", "number"],
                ["smtp_username", "SMTP username"],
                ["smtp_password", "SMTP password", "password"],
                ["sender_name", "Tên người gửi"],
                ["sender_email", "Email người gửi"],
              ].map(([k, label, type]) => (
                <div key={k}>
                  <Label>{label}</Label>
                  <Input
                    type={(type as string) ?? "text"}
                    value={email[k] ?? ""}
                    onChange={(e) =>
                      update("email", {
                        [k]: type === "number" ? Number(e.target.value) || 0 : e.target.value,
                      })
                    }
                  />
                </div>
              ))}
              <div className="md:col-span-2 flex gap-2">
                <Button onClick={() => doSave("email")} disabled={savingKey === "email"}>
                  <Save className="mr-2 h-4 w-4" /> Lưu thay đổi
                </Button>
                <Button
                  variant="outline"
                  onClick={async () => {
                    const to = email.admin_email || email.approver_email_primary;
                    if (!to) return toast.error("Chưa có email người nhận");
                    try {
                      await testEmail({ data: { to } });
                      toast.success("Đã đưa email vào hàng đợi");
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                >
                  <Send className="mr-2 h-4 w-4" /> Gửi email kiểm tra
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* CALENDAR */}
        <TabsContent value="calendar">
          <Card>
            <CardHeader><CardTitle>Google Calendar</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {!cal.google_calendar_id && (
                <div className="md:col-span-2 flex items-center gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
                  <AlertTriangle className="h-4 w-4 text-warning" /> Chưa cấu hình Google Calendar
                </div>
              )}
              <div className="md:col-span-2 flex items-center gap-3">
                <Switch
                  checked={!!cal.calendar_enabled}
                  onCheckedChange={(v) => update("google_calendar", { calendar_enabled: v })}
                />
                <Label>Bật đồng bộ Google Calendar</Label>
              </div>
              <div>
                <Label>Google Calendar ID</Label>
                <Input
                  value={cal.google_calendar_id ?? ""}
                  onChange={(e) => update("google_calendar", { google_calendar_id: e.target.value })}
                />
              </div>
              <div>
                <Label>Tên lịch</Label>
                <Input
                  value={cal.calendar_name ?? ""}
                  onChange={(e) => update("google_calendar", { calendar_name: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 flex items-center gap-3">
                <Switch
                  checked={!!cal.sync_approved_bookings}
                  onCheckedChange={(v) => update("google_calendar", { sync_approved_bookings: v })}
                />
                <Label>Tự động đồng bộ phiếu đã duyệt</Label>
              </div>
              <div className="md:col-span-2 flex flex-wrap gap-2">
                <Button onClick={() => doSave("google_calendar")} disabled={savingKey === "google_calendar"}>
                  <Save className="mr-2 h-4 w-4" /> Lưu thay đổi
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    cal.google_calendar_id
                      ? toast.success("Kết nối hợp lệ (giả lập)")
                      : toast.error("Chưa cấu hình Google Calendar")
                  }
                >
                  Kiểm tra kết nối
                </Button>
                <Button variant="outline" onClick={() => toast.info("Chức năng đồng bộ sẽ kích hoạt khi cấu hình Calendar")}>
                  Đồng bộ phiếu đã duyệt
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* RULES */}
        <TabsContent value="rules">
          <Card>
            <CardHeader><CardTitle>Quy tắc đặt xe</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Tiền tố mã phiếu</Label>
                <Input value={rules.booking_code_prefix ?? "DX"} onChange={(e) => update("booking_rules", { booking_code_prefix: e.target.value })} />
              </div>
              <div>
                <Label>Thời gian báo trước tối thiểu (giờ)</Label>
                <Input type="number" value={rules.min_booking_notice_hours ?? 0} onChange={(e) => update("booking_rules", { min_booking_notice_hours: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label>Số ngày đặt trước tối đa</Label>
                <Input type="number" value={rules.max_booking_days_ahead ?? 30} onChange={(e) => update("booking_rules", { max_booking_days_ahead: Number(e.target.value) || 0 })} />
              </div>
              <div>
                <Label>Điểm đón mặc định</Label>
                <Input value={rules.default_pickup_location ?? ""} onChange={(e) => update("booking_rules", { default_pickup_location: e.target.value })} />
              </div>
              {[
                ["allow_guest_booking", "Cho phép đặt xe không cần đăng nhập"],
                ["allow_request_cancel", "Cho phép hủy yêu cầu"],
                ["allow_request_edit_before_approval", "Cho phép sửa trước khi duyệt"],
                ["require_reject_reason", "Bắt buộc lý do từ chối"],
                ["auto_assign_vehicle", "Tự động phân xe"],
              ].map(([k, label]) => (
                <div key={k} className="flex items-center gap-3">
                  <Switch checked={!!rules[k]} onCheckedChange={(v) => update("booking_rules", { [k]: v })} />
                  <Label>{label}</Label>
                </div>
              ))}
              <div className="md:col-span-2">
                <Button onClick={() => doSave("booking_rules")} disabled={savingKey === "booking_rules"}>
                  <Save className="mr-2 h-4 w-4" /> Lưu thay đổi
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* DATABASE — admin only */}
        {isAdmin && (
          <TabsContent value="db">
            <DbTab fetchStats={fetchStats} exportCsv={exportCsv} exportSnap={exportSnap} />
          </TabsContent>
        )}

        {/* SECURITY */}
        <TabsContent value="security">
          <Card>
            <CardHeader><CardTitle>Bảo mật & phân quyền</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Email Super Admin</Label>
                  <Input value={sec.super_admin_email ?? ""} onChange={(e) => update("security", { super_admin_email: e.target.value })} />
                </div>
                <div>
                  <Label>Phương thức đăng nhập cho phép</Label>
                  <Input value={sec.allowed_login_method ?? "google"} disabled />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="bg-success/15 text-success">Google OAuth đang bật</Badge>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={!!sec.block_inactive_users} onCheckedChange={(v) => update("security", { block_inactive_users: v })} />
                <Label>Khóa tài khoản không hoạt động</Label>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={!!sec.audit_log_enabled} onCheckedChange={(v) => update("security", { audit_log_enabled: v })} />
                <Label>Bật ghi nhật ký kiểm toán</Label>
              </div>
              <Button onClick={() => doSave("security")} disabled={savingKey === "security"}>
                <Save className="mr-2 h-4 w-4" /> Lưu thay đổi
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
        {/* DOCUMENT */}
        <TabsContent value="document">
          <Card>
            <CardHeader><CardTitle>Tài liệu in / xuất</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Switch
                  checked={doc.show_department_manager_signature !== false}
                  onCheckedChange={(v) => update("document", { show_department_manager_signature: v })}
                />
                <Label>Hiển thị cột "Xác nhận Trưởng Phòng/Ban quản lý" trong Giấy đề nghị sử dụng xe</Label>
              </div>
              <p className="text-sm text-muted-foreground">
                Khi tắt, mục chữ ký chỉ còn 2 cột: Người đề nghị và Lãnh đạo phê duyệt.
              </p>
              <Button onClick={() => doSave("document")} disabled={savingKey === "document"}>
                <Save className="mr-2 h-4 w-4" /> Lưu thay đổi
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DbTab({
  fetchStats,
  exportCsv,
  exportSnap,
}: {
  fetchStats: () => Promise<{ connected: boolean; counts: Record<string, number | null> }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  exportCsv: () => Promise<any[]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  exportSnap: () => Promise<{ exported_at: string; tables: Record<string, any[]> }>;
}) {
  const [stats, setStats] = useState<{ connected: boolean; counts: Record<string, number | null> } | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    setLoading(true);
    try {
      setStats(await fetchStats());
    } catch (e) {
      toast.error((e as Error).message);
      setStats({ connected: false, counts: {} });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const downloadJson = (filename: string, obj: unknown) => {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  };

  const downloadCsv = (filename: string, rows: Record<string, unknown>[]) => {
    if (!rows.length) { toast.info("Không có dữ liệu"); return; }
    const cols = Object.keys(rows[0]);
    const esc = (v: unknown) => {
      const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  };

  const tablesReachable = stats
    ? Object.values(stats.counts).filter((n) => n !== null).length
    : 0;
  const tablesTotal = stats ? Object.keys(stats.counts).length : 0;
  const fullyConnected = !!stats?.connected && tablesReachable === tablesTotal && tablesTotal > 0;

  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-5 w-5"/> Database & Backup</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {stats && !stats.connected && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Không thể truy cập database. Vui lòng kiểm tra cấu hình Supabase.
          </div>
        )}
        {fullyConnected && (
          <div className="rounded-md border border-success/40 bg-success/10 p-3 text-sm text-success flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Database kết nối thành công ({tablesReachable}/{tablesTotal} bảng truy cập được).
          </div>
        )}
        {stats?.connected && !fullyConnected && (
          <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Đã kết nối nhưng {tablesTotal - tablesReachable} bảng không truy cập được.
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {stats &&
            Object.entries(stats.counts).map(([t, n]) => (
              <div key={t} className="rounded-md border p-3">
                <div className="text-xs text-muted-foreground">{t}</div>
                <div className="text-2xl font-bold">{n ?? "—"}</div>
              </div>
            ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="default"
            onClick={async () => {
              await refresh();
              toast.success("Đã kiểm tra kết nối database");
            }}
            disabled={loading}
          >
            <PlugZap className={`mr-2 h-4 w-4 ${loading ? "animate-pulse" : ""}`} /> Kiểm tra kết nối
          </Button>
          <Button variant="outline" onClick={refresh} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Làm mới
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const snap = await exportSnap();
                downloadJson(`db-snapshot-${Date.now()}.json`, snap);
              } catch (e) { toast.error((e as Error).message); }
            }}
          >
            <Download className="mr-2 h-4 w-4" /> Xuất snapshot JSON
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              try {
                const rows = await exportCsv();
                downloadCsv(`booking_requests-${Date.now()}.csv`, rows as Record<string, unknown>[]);
              } catch (e) { toast.error((e as Error).message); }
            }}
          >
            <Download className="mr-2 h-4 w-4" /> Xuất booking_requests CSV
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
