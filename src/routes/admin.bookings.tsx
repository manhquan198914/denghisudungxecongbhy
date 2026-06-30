import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { listBookings, cancelBooking, completeBooking } from "@/lib/bookings.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABEL, STATUS_COLOR, formatDateTime } from "@/lib/booking-constants";

export const Route = createFileRoute("/admin/bookings")({
  head: () => ({ meta: [{ title: "Yêu cầu đặt xe - VietinBank BHY" }] }),
  component: BookingsPage,
});

type StatusFilter = "all" | "pending" | "approved" | "rejected" | "cancelled" | "completed";

function BookingsPage() {
  const list = useServerFn(listBookings);
  const cancelFn = useServerFn(cancelBooking);
  const completeFn = useServerFn(completeBooking);
  const qc = useQueryClient();

  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["bookings", status, search, from, to],
    queryFn: () => list({ data: { status, search: search || null, from: from || null, to: to || null } }),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["bookings"] });

  const handleCancel = async (id: string) => {
    if (!confirm("Hủy yêu cầu này?")) return;
    try { await cancelFn({ data: { id } }); toast.success("Đã hủy"); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Lỗi"); }
  };
  const handleComplete = async (id: string) => {
    if (!confirm("Đánh dấu hoàn thành?")) return;
    try { await completeFn({ data: { id } }); toast.success("Đã hoàn thành"); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Lỗi"); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Tất cả yêu cầu đặt xe</h1>
        <p className="text-sm text-muted-foreground">Quản lý toàn bộ phiếu đặt xe theo trạng thái và thời gian.</p>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 md:grid-cols-4">
          <div>
            <label className="text-xs text-muted-foreground">Trạng thái</label>
            <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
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
          <div>
            <label className="text-xs text-muted-foreground">Từ ngày</label>
            <Input type="date" lang="vi-VN" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Đến ngày</label>
            <Input type="date" lang="vi-VN" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Tìm kiếm</label>
            <Input placeholder="Mã, tên, điểm đến..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-muted-foreground">Đang tải...</p>
      ) : bookings.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">Không có dữ liệu</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {bookings.map((b) => (
            <Card key={b.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    <span className="font-mono">{b.request_code ?? b.tracking_code}</span> · {b.requester_name} · {b.department}
                  </CardTitle>
                  <Badge className={STATUS_COLOR[b.status]} variant="outline">{STATUS_LABEL[b.status]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <div><strong>Thời gian:</strong> {formatDateTime(b.start_time)} → {formatDateTime(b.end_time)}</div>
                <div><strong>Hành trình:</strong> {b.pickup_location} → {b.destination} · {b.passengers} người</div>
                <div><strong>Mục đích:</strong> {b.purpose}</div>
                {b.vehicles && <div><strong>Xe:</strong> {b.vehicles.name} {b.vehicles.plate_number ? `(${b.vehicles.plate_number})` : ""}</div>}
                {b.drivers && <div><strong>Lái xe:</strong> {b.drivers.full_name} {b.drivers.phone ? `· ${b.drivers.phone}` : ""}</div>}
                {b.reject_reason && <div className="text-destructive"><strong>Lý do từ chối:</strong> {b.reject_reason}</div>}
                {(b.status === "approved" || b.status === "pending") && (
                  <div className="flex gap-2 pt-2">
                    {b.status === "approved" && (
                      <Button size="sm" variant="outline" onClick={() => handleComplete(b.id)}>Hoàn thành</Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => handleCancel(b.id)}>Hủy</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
