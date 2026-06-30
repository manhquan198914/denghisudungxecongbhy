import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { getReportData } from "@/lib/reports.functions";
import { listDepartments } from "@/lib/admin.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABEL, formatDateTime } from "@/lib/booking-constants";
import { FileSpreadsheet, FileDown, BarChart3 } from "lucide-react";
import { format, startOfMonth, endOfMonth } from "date-fns";

export const Route = createFileRoute("/admin/reports")({
  head: () => ({ meta: [{ title: "Báo cáo - VietinBank BHY" }] }),
  component: ReportsPage,
  errorComponent: ({ error }) => (
    <div className="rounded-lg border bg-card p-6 text-center">
      <h2 className="text-lg font-semibold">Không thể tải báo cáo</h2>
      <p className="mt-2 text-sm text-muted-foreground">{error?.message || "Bạn không có quyền xem mục báo cáo này."}</p>
    </div>
  ),
});


function ReportsPage() {
  const fetchReport = useServerFn(getReportData);
  const fetchDepts = useServerFn(listDepartments);

  const today = new Date();
  const [from, setFrom] = useState(format(startOfMonth(today), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(endOfMonth(today), "yyyy-MM-dd"));
  const [department, setDepartment] = useState<string>("all");
  const [status, setStatus] = useState<"all" | "pending" | "approved" | "rejected" | "cancelled" | "completed">("all");
  const [exporting, setExporting] = useState(false);

  const { data: depts = [] } = useQuery({ queryKey: ["departments"], queryFn: () => fetchDepts() });

  const { data: report, isLoading, refetch } = useQuery({
    queryKey: ["report", from, to, department, status],
    queryFn: () => fetchReport({
      data: {
        from: `${from}T00:00:00+07:00`,
        to: `${to}T23:59:59+07:00`,
        department: department === "all" ? null : department,
        status,
      },
    }),
  });

  const exportExcel = async () => {
    if (!report?.rows.length) { toast.error("Không có dữ liệu để xuất"); return; }
    setExporting(true);
    try {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      wb.creator = "VietinBank BHY";
      wb.created = new Date();

      const ws = wb.addWorksheet("Báo cáo đặt xe");
      ws.columns = [
        { header: "Mã phiếu", key: "code", width: 18 },
        { header: "Trạng thái", key: "status", width: 14 },
        { header: "Người yêu cầu", key: "name", width: 20 },
        { header: "SĐT", key: "phone", width: 14 },
        { header: "Phòng ban", key: "dept", width: 24 },
        { header: "Bắt đầu", key: "start", width: 18 },
        { header: "Kết thúc", key: "end", width: 18 },
        { header: "Điểm đón", key: "pickup", width: 24 },
        { header: "Điểm đến", key: "dest", width: 24 },
        { header: "Mục đích", key: "purpose", width: 28 },
        { header: "Số người", key: "pax", width: 10 },
        { header: "Xe", key: "vehicle", width: 22 },
        { header: "Biển số", key: "plate", width: 14 },
        { header: "Lái xe", key: "driver", width: 18 },
        { header: "Lý do từ chối", key: "reject", width: 28 },
      ];
      ws.getRow(1).font = { bold: true };
      ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
      ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };

      for (const r of report.rows) {
        ws.addRow({
          code: r.request_code ?? r.tracking_code,
          status: STATUS_LABEL[r.status] ?? r.status,
          name: r.requester_name,
          phone: r.requester_phone,
          dept: r.department,
          start: formatDateTime(r.start_time),
          end: formatDateTime(r.end_time),
          pickup: r.pickup_location,
          dest: r.destination,
          purpose: r.purpose,
          pax: r.passengers,
          vehicle: r.vehicles?.name ?? "",
          plate: r.vehicles?.plate_number ?? "",
          driver: r.drivers?.full_name ?? "",
          reject: r.reject_reason ?? "",
        });
      }

      // Summary sheet
      const ss = wb.addWorksheet("Tổng hợp");
      ss.addRow(["Báo cáo đặt xe công vụ - VietinBank Bắc Hưng Yên"]).font = { bold: true, size: 14 };
      ss.addRow([`Kỳ báo cáo: ${from} → ${to}`]);
      ss.addRow([`Tổng số phiếu: ${report.total}`]);
      ss.addRow([]);
      ss.addRow(["Theo trạng thái"]).font = { bold: true };
      for (const [k, v] of Object.entries(report.byStatus)) ss.addRow([STATUS_LABEL[k] ?? k, v]);
      ss.addRow([]);
      ss.addRow(["Theo phòng ban"]).font = { bold: true };
      for (const [k, v] of Object.entries(report.byDept)) ss.addRow([k, v]);
      ss.addRow([]);
      ss.addRow(["Theo xe"]).font = { bold: true };
      for (const [k, v] of Object.entries(report.byVehicle)) ss.addRow([k, v]);
      ss.addRow([]);
      ss.addRow(["Theo lái xe"]).font = { bold: true };
      for (const [k, v] of Object.entries(report.byDriver)) ss.addRow([k, v]);

      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `BaoCaoDatXe_${from}_${to}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Đã xuất Excel");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Lỗi xuất Excel");
    } finally {
      setExporting(false);
    }
  };

  const exportCSV = () => {
    if (!report?.rows.length) { toast.error("Không có dữ liệu"); return; }
    const headers = ["Mã phiếu", "Trạng thái", "Người yêu cầu", "Phòng ban", "Bắt đầu", "Kết thúc", "Điểm đón", "Điểm đến", "Xe", "Lái xe"];
    const csv = [headers.join(",")].concat(
      report.rows.map((r) => [
        r.request_code ?? r.tracking_code,
        STATUS_LABEL[r.status] ?? r.status,
        r.requester_name,
        r.department,
        formatDateTime(r.start_time),
        formatDateTime(r.end_time),
        r.pickup_location,
        r.destination,
        r.vehicles?.name ?? "",
        r.drivers?.full_name ?? "",
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    ).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BaoCaoDatXe_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-6 w-6" />
        <h1 className="text-2xl font-bold">Báo cáo & thống kê</h1>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 md:grid-cols-5">
          <div>
            <Label>Từ ngày</Label>
            <Input type="date" lang="vi-VN" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <Label>Đến ngày</Label>
            <Input type="date" lang="vi-VN" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <Label>Phòng ban</Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả</SelectItem>
                {depts.map((d) => <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Trạng thái</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả</SelectItem>
                <SelectItem value="pending">Chờ duyệt</SelectItem>
                <SelectItem value="approved">Đã duyệt</SelectItem>
                <SelectItem value="completed">Hoàn thành</SelectItem>
                <SelectItem value="rejected">Từ chối</SelectItem>
                <SelectItem value="cancelled">Đã hủy</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button onClick={() => refetch()} className="w-full">Áp dụng</Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-muted-foreground">Đang tải...</p>
      ) : report ? (
        <>
          <div className="grid gap-3 md:grid-cols-4">
            <KpiCard label="Tổng số phiếu" value={report.total} />
            <KpiCard label="Đã duyệt" value={report.byStatus.approved ?? 0} />
            <KpiCard label="Chờ duyệt" value={report.byStatus.pending ?? 0} />
            <KpiCard label="Từ chối" value={report.byStatus.rejected ?? 0} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <BreakdownCard title="Theo phòng ban" data={report.byDept} />
            <BreakdownCard title="Theo xe" data={report.byVehicle} />
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Chi tiết ({report.rows.length} phiếu)</CardTitle>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={exportCSV}>
                  <FileDown className="mr-1 h-4 w-4" /> CSV
                </Button>
                <Button size="sm" onClick={exportExcel} disabled={exporting}>
                  <FileSpreadsheet className="mr-1 h-4 w-4" /> {exporting ? "Đang xuất..." : "Xuất Excel"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="max-h-[500px] overflow-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted">
                    <tr>
                      <th className="p-2 text-left">Mã</th>
                      <th className="p-2 text-left">Trạng thái</th>
                      <th className="p-2 text-left">Người yêu cầu</th>
                      <th className="p-2 text-left">Phòng ban</th>
                      <th className="p-2 text-left">Thời gian</th>
                      <th className="p-2 text-left">Xe</th>
                      <th className="p-2 text-left">Lái xe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((r) => (
                      <tr key={r.id} className="border-b">
                        <td className="p-2 font-mono">{r.request_code ?? r.tracking_code}</td>
                        <td className="p-2">{STATUS_LABEL[r.status] ?? r.status}</td>
                        <td className="p-2">{r.requester_name}</td>
                        <td className="p-2">{r.department}</td>
                        <td className="p-2">{formatDateTime(r.start_time)}</td>
                        <td className="p-2">{r.vehicles?.name ?? "—"}</td>
                        <td className="p-2">{r.drivers?.full_name ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function KpiCard({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-3xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}

function BreakdownCard({ title, data }: { title: string; data: Record<string, number> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Không có dữ liệu</p>
        ) : entries.map(([k, v]) => (
          <div key={k}>
            <div className="flex justify-between text-xs">
              <span className="truncate">{k}</span>
              <span className="font-medium">{v}</span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div className="h-2 rounded-full bg-primary" style={{ width: `${(v / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
