import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  listBookings,
  approveBooking,
  rejectBooking,
  listResourcesForApproval,
} from "@/lib/bookings.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { STATUS_LABEL, STATUS_COLOR, formatDateTime } from "@/lib/booking-constants";
import { CheckCircle2, XCircle, Clock } from "lucide-react";

export const Route = createFileRoute("/admin/approvals")({
  head: () => ({ meta: [{ title: "Phê duyệt yêu cầu - VietinBank BHY" }] }),
  component: ApprovalsPage,
});

type Booking = Awaited<ReturnType<typeof listBookings>>[number];

function ApprovalsPage() {
  const list = useServerFn(listBookings);
  const resourcesFn = useServerFn(listResourcesForApproval);
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Booking | null>(null);
  const [rejecting, setRejecting] = useState<Booking | null>(null);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["bookings", "pending"],
    queryFn: () => list({ data: { status: "pending" } }),
  });

  const { data: resources } = useQuery({
    queryKey: ["approval-resources"],
    queryFn: () => resourcesFn(),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["bookings"] });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Phê duyệt yêu cầu đặt xe</h1>
        <p className="text-sm text-muted-foreground">
          Chọn xe và lái xe cho từng yêu cầu. Hệ thống tự kiểm tra trùng lịch.
        </p>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Đang tải...</p>
      ) : bookings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Clock className="mx-auto mb-2 h-8 w-8" />
            Không có yêu cầu nào đang chờ duyệt.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {bookings.map((b) => (
            <Card key={b.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    <span className="font-mono">{b.request_code ?? b.tracking_code}</span> · {b.requester_name}
                  </CardTitle>
                  <Badge className={STATUS_COLOR[b.status]} variant="outline">
                    {STATUS_LABEL[b.status]}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <div><strong>Phòng ban:</strong> {b.department}</div>
                <div><strong>Thời gian:</strong> {formatDateTime(b.start_time)} → {formatDateTime(b.end_time)}</div>
                <div><strong>Hành trình:</strong> {b.pickup_location} → {b.destination}</div>
                <div><strong>Mục đích:</strong> {b.purpose} · {b.passengers} người</div>
                <div className="text-muted-foreground">SĐT: {b.requester_phone}</div>
                <div className="flex gap-2 pt-2">
                  <Button size="sm" onClick={() => setSelected(b)}>
                    <CheckCircle2 className="mr-1 h-4 w-4" /> Duyệt & phân xe
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setRejecting(b)}>
                    <XCircle className="mr-1 h-4 w-4" /> Từ chối
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ApproveDialog
        booking={selected}
        vehicles={resources?.vehicles ?? []}
        drivers={resources?.drivers ?? []}
        onClose={() => setSelected(null)}
        onDone={() => { refresh(); setSelected(null); }}
      />
      <RejectDialog
        booking={rejecting}
        onClose={() => setRejecting(null)}
        onDone={() => { refresh(); setRejecting(null); }}
      />
    </div>
  );
}

function ApproveDialog({
  booking, vehicles, drivers, onClose, onDone,
}: {
  booking: Booking | null;
  vehicles: { id: string; name: string; plate_number: string | null; seats: number; status: string }[];
  drivers: { id: string; full_name: string; phone: string | null; status: string }[];
  onClose: () => void; onDone: () => void;
}) {
  const approve = useServerFn(approveBooking);
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!booking) return null;

  const handleApprove = async () => {
    if (!vehicleId || !driverId) {
      toast.error("Vui lòng chọn xe và lái xe");
      return;
    }
    setSubmitting(true);
    try {
      await approve({ data: { id: booking.id, vehicle_id: vehicleId, driver_id: driverId } });
      toast.success("Đã duyệt yêu cầu");
      setVehicleId(""); setDriverId("");
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Lỗi duyệt");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Duyệt & phân xe</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded-md bg-muted p-3">
            <div><strong>{booking.request_code ?? booking.tracking_code}</strong> · {booking.requester_name}</div>
            <div>{formatDateTime(booking.start_time)} → {formatDateTime(booking.end_time)}</div>
            <div>{booking.pickup_location} → {booking.destination} · {booking.passengers} người</div>
          </div>
          <div>
            <Label>Chọn xe *</Label>
            <Select value={vehicleId} onValueChange={setVehicleId}>
              <SelectTrigger><SelectValue placeholder="Chọn xe phù hợp" /></SelectTrigger>
              <SelectContent>
                {vehicles.map((v) => (
                  <SelectItem key={v.id} value={v.id} disabled={v.status === "maintenance" || v.status === "inactive"}>
                    {v.name} {v.plate_number ? `(${v.plate_number})` : ""} · {v.seats} chỗ
                    {v.status !== "available" ? ` · ${v.status}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Chọn lái xe *</Label>
            <Select value={driverId} onValueChange={setDriverId}>
              <SelectTrigger><SelectValue placeholder="Chọn lái xe" /></SelectTrigger>
              <SelectContent>
                {drivers.map((d) => (
                  <SelectItem key={d.id} value={d.id} disabled={d.status === "inactive" || d.status === "on_leave"}>
                    {d.full_name} {d.phone ? `· ${d.phone}` : ""}
                    {d.status !== "available" ? ` · ${d.status}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button onClick={handleApprove} disabled={submitting}>
            {submitting ? "Đang duyệt..." : "Duyệt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RejectDialog({
  booking, onClose, onDone,
}: { booking: Booking | null; onClose: () => void; onDone: () => void }) {
  const reject = useServerFn(rejectBooking);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!booking) return null;

  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Từ chối yêu cầu</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded-md bg-muted p-3">
            <strong>{booking.request_code ?? booking.tracking_code}</strong> · {booking.requester_name}
          </div>
          <div>
            <Label>Lý do từ chối *</Label>
            <Textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Nhập lý do để gửi cho người yêu cầu..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button
            variant="destructive"
            disabled={submitting || reason.trim().length < 2}
            onClick={async () => {
              setSubmitting(true);
              try {
                await reject({ data: { id: booking.id, reason: reason.trim() } });
                toast.success("Đã từ chối yêu cầu");
                setReason("");
                onDone();
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Lỗi");
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {submitting ? "Đang xử lý..." : "Xác nhận từ chối"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
