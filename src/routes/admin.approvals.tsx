import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  listBookings,
  approveBookingLevel1,
  rejectBookingLevel1,
  approveBookingLevel2,
  rejectBookingLevel2,
  completeBooking,
  listResourcesForApproval,
  previewBookingConflict,
} from "@/lib/bookings.functions";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { STATUS_LABEL, STATUS_COLOR, formatDateTime } from "@/lib/booking-constants";
import { CheckCircle2, XCircle, Eye, Flag, Clock, FileText, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/admin/approvals")({
  head: () => ({ meta: [{ title: "Phê duyệt yêu cầu - VietinBank BHY" }] }),
  component: ApprovalsPage,
});

type Booking = Awaited<ReturnType<typeof listBookings>>[number];
type StatusTab = "pending" | "approved" | "rejected" | "completed";

function ApprovalsPage() {
  const [tab, setTab] = useState<StatusTab>("pending");
  const { isAdmin, isApproverL1, isApproverL2 } = useAuth();

  const roleHint = isAdmin
    ? "Admin: xem & duyệt mọi cấp"
    : isApproverL1 && isApproverL2
      ? "Duyệt cả cấp 1 và cấp 2"
      : isApproverL2
        ? "Lãnh đạo phê duyệt (cấp 2)"
        : isApproverL1
          ? "Phê duyệt cấp 1"
          : "Không có quyền duyệt";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Phê duyệt yêu cầu đặt xe</h1>
        <p className="text-sm text-muted-foreground">
          Quy trình 2 cấp: <strong>Cấp 1</strong> (Phòng TC-TH) → <strong>Cấp 2</strong> (Lãnh đạo) · {roleHint}
        </p>
      </div>
      <Tabs value={tab} onValueChange={(v) => setTab(v as StatusTab)}>
        <TabsList>
          <TabsTrigger value="pending">Chờ duyệt</TabsTrigger>
          <TabsTrigger value="approved">Đã duyệt</TabsTrigger>
          <TabsTrigger value="rejected">Từ chối</TabsTrigger>
          <TabsTrigger value="completed">Hoàn thành</TabsTrigger>
        </TabsList>
        {(["pending", "approved", "rejected", "completed"] as StatusTab[]).map((s) => (
          <TabsContent key={s} value={s} className="mt-4">
            <BookingList status={s} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function BookingList({ status }: { status: StatusTab }) {
  const { isAdmin, isApproverL1, isApproverL2 } = useAuth();
  const list = useServerFn(listBookings);
  const resourcesFn = useServerFn(listResourcesForApproval);
  const qc = useQueryClient();
  const [l1Open, setL1Open] = useState<Booking | null>(null);
  const [l2Open, setL2Open] = useState<Booking | null>(null);
  const [rejecting, setRejecting] = useState<{ booking: Booking; level: 1 | 2 } | null>(null);
  const [viewing, setViewing] = useState<Booking | null>(null);
  const [completing, setCompleting] = useState<Booking | null>(null);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["bookings", status],
    queryFn: () => list({ data: { status } }),
  });

  const { data: resources } = useQuery({
    queryKey: ["approval-resources"],
    queryFn: () => resourcesFn(),
    enabled: status === "pending",
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["bookings"] });

  if (isLoading) return <p className="text-muted-foreground">Đang tải...</p>;
  if (bookings.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Clock className="mx-auto mb-2 h-8 w-8" />
          Không có yêu cầu nào ở trạng thái này.
        </CardContent>
      </Card>
    );
  }

  const isPendingL1 = (b: Booking) => ["pending", "pending_level_1"].includes(b.status as string);
  const isPendingL2 = (b: Booking) => b.status === "pending_level_2";
  const isApprovedFinal = (b: Booking) => ["approved", "approved_final", "assigned", "in_progress"].includes(b.status as string);

  return (
    <>
      <div className="grid gap-3">
        {bookings.map((b) => (
          <Card key={b.id}>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  <span className="font-mono">{b.request_code ?? b.tracking_code}</span> · {b.requester_name}
                </CardTitle>
                <Badge className={STATUS_COLOR[b.status] ?? ""} variant="outline">
                  {STATUS_LABEL[b.status] ?? b.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div><strong>Phòng ban:</strong> {b.department}</div>
              <div><strong>Thời gian:</strong> {formatDateTime(b.start_time)} → {formatDateTime(b.end_time)}</div>
              <div><strong>Hành trình:</strong> {b.pickup_location} → {b.destination}</div>
              <div>
                <strong>Mục đích:</strong> {b.purpose} · {b.passengers} người
                {b.trip_scope && (
                  <Badge variant="outline" className="ml-2">
                    {b.trip_scope === "out_province" ? "Ngoại tỉnh" : "Trong tỉnh"}
                  </Badge>
                )}
              </div>
              {b.vehicles && (
                <div><strong>Xe:</strong> {b.vehicles.name} {b.vehicles.plate_number ? `(${b.vehicles.plate_number})` : ""}</div>
              )}
              {b.drivers && (
                <div><strong>Lái xe:</strong> {b.drivers.full_name} {b.drivers.phone ? `· ${b.drivers.phone}` : ""}</div>
              )}
              {/* Mini timeline */}
              <div className="flex flex-wrap gap-1 pt-1 text-xs">
                <Badge variant="outline">📝 Gửi yêu cầu</Badge>
                <Badge variant="outline" className={b.level_1_approved_at ? "bg-success/10 text-success" : ""}>
                  {b.level_1_approved_at ? "✓ Cấp 1" : "○ Cấp 1"}
                </Badge>
                <Badge variant="outline" className={b.level_2_approved_at ? "bg-success/10 text-success" : ""}>
                  {b.level_2_approved_at ? "✓ Lãnh đạo" : "○ Lãnh đạo"}
                </Badge>
                <Badge variant="outline" className={b.vehicle_id && b.driver_id ? "bg-success/10 text-success" : ""}>
                  {b.vehicle_id && b.driver_id ? "✓ Phân xe" : "○ Phân xe"}
                </Badge>
                <Badge variant="outline" className={b.status === "completed" ? "bg-success/10 text-success" : ""}>
                  {b.status === "completed" ? "✓ Hoàn thành" : "○ Hoàn thành"}
                </Badge>
              </div>
              {b.reject_reason && (
                <div className="text-destructive"><strong>Lý do từ chối:</strong> {b.reject_reason}</div>
              )}
              <div className="text-muted-foreground">SĐT: {b.requester_phone}</div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button size="sm" variant="outline" onClick={() => setViewing(b)}>
                  <Eye className="mr-1 h-4 w-4" /> Chi tiết
                </Button>
                <Link to="/document/$code" params={{ code: b.request_code ?? b.tracking_code }} target="_blank">
                  <Button size="sm" variant="outline"><FileText className="mr-1 h-4 w-4" /> Giấy đề nghị</Button>
                </Link>
                {status === "pending" && isPendingL1(b) && (isApproverL1 || isAdmin) && (
                  <>
                    <Button size="sm" onClick={() => setL1Open(b)}>
                      <CheckCircle2 className="mr-1 h-4 w-4" /> Phân xe & chuyển lãnh đạo
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setRejecting({ booking: b, level: 1 })}>
                      <XCircle className="mr-1 h-4 w-4" /> Từ chối cấp 1
                    </Button>
                  </>
                )}
                {status === "pending" && isPendingL2(b) && (isApproverL2 || isAdmin) && (
                  <>
                    <Button size="sm" onClick={() => setL2Open(b)}>
                      <CheckCircle2 className="mr-1 h-4 w-4" /> Phê duyệt
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setRejecting({ booking: b, level: 2 })}>
                      <XCircle className="mr-1 h-4 w-4" /> Từ chối
                    </Button>
                  </>
                )}
                {status === "approved" && isApprovedFinal(b) && (
                  <Button size="sm" variant="secondary" onClick={() => setCompleting(b)}>
                    <Flag className="mr-1 h-4 w-4" /> Hoàn thành
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <DetailDialog booking={viewing} onClose={() => setViewing(null)} />
      <ApproveL1Dialog
        booking={l1Open}
        vehicles={resources?.vehicles ?? []}
        drivers={resources?.drivers ?? []}
        onClose={() => setL1Open(null)}
        onDone={() => { refresh(); setL1Open(null); }}
      />
      <ApproveL2Dialog
        booking={l2Open}
        vehicles={resources?.vehicles ?? []}
        drivers={resources?.drivers ?? []}
        onClose={() => setL2Open(null)}
        onDone={() => { refresh(); setL2Open(null); }}
      />
      <RejectDialog
        data={rejecting}
        onClose={() => setRejecting(null)}
        onDone={() => { refresh(); setRejecting(null); }}
      />
      <CompleteDialog
        booking={completing}
        onClose={() => setCompleting(null)}
        onDone={() => { refresh(); setCompleting(null); }}
      />
    </>
  );
}

function DetailDialog({ booking, onClose }: { booking: Booking | null; onClose: () => void }) {
  if (!booking) return null;
  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Chi tiết yêu cầu {booking.request_code ?? booking.tracking_code}</DialogTitle>
          <DialogDescription>Thông tin chi tiết của phiếu đặt xe.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <div><strong>Người yêu cầu:</strong> {booking.requester_name}</div>
          <div><strong>Phòng ban:</strong> {booking.department}</div>
          <div><strong>SĐT:</strong> {booking.requester_phone}</div>
          {booking.requester_email && <div><strong>Email:</strong> {booking.requester_email}</div>}
          <div><strong>Thời gian đi:</strong> {formatDateTime(booking.start_time)}</div>
          <div><strong>Thời gian về:</strong> {formatDateTime(booking.end_time)}</div>
          <div><strong>Điểm đón:</strong> {booking.pickup_location}</div>
          <div><strong>Điểm đến:</strong> {booking.destination}</div>
          <div><strong>Mục đích:</strong> {booking.purpose}</div>
          <div><strong>Số người:</strong> {booking.passengers}</div>
          {booking.notes && <div><strong>Ghi chú:</strong> {booking.notes}</div>}
          {booking.vehicles && (
            <div><strong>Xe được phân:</strong> {booking.vehicles.name} {booking.vehicles.plate_number ? `(${booking.vehicles.plate_number})` : ""}</div>
          )}
          {booking.drivers && (
            <div><strong>Lái xe được phân:</strong> {booking.drivers.full_name} {booking.drivers.phone ? `· ${booking.drivers.phone}` : ""}</div>
          )}
          {booking.level_1_approved_at && <div><strong>Duyệt cấp 1:</strong> {formatDateTime(booking.level_1_approved_at)}</div>}
          {booking.level_1_note && <div><strong>Ghi chú cấp 1:</strong> {booking.level_1_note}</div>}
          {booking.level_2_approved_at && <div><strong>Lãnh đạo phê duyệt:</strong> {formatDateTime(booking.level_2_approved_at)}</div>}
          {booking.final_approver_name && <div><strong>Người ký:</strong> {booking.final_approver_name} ({booking.final_approver_title})</div>}
          {booking.completed_at && <div><strong>Hoàn thành lúc:</strong> {formatDateTime(booking.completed_at)}</div>}
          {booking.reject_reason && (
            <div className="text-destructive"><strong>Lý do từ chối:</strong> {booking.reject_reason}</div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Đóng</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type VehicleOpt = { id: string; name: string; plate_number: string | null; seats: number; status: string };
type DriverOpt = { id: string; full_name: string; phone: string | null; status: string };

function ApproveL1Dialog({
  booking, vehicles, drivers, onClose, onDone,
}: {
  booking: Booking | null; vehicles: VehicleOpt[]; drivers: DriverOpt[];
  onClose: () => void; onDone: () => void;
}) {
  const approve = useServerFn(approveBookingLevel1);
  const previewFn = useServerFn(previewBookingConflict);
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data: conflicts = [], isFetching: checking } = useQuery({
    queryKey: ["conflict-preview", booking?.id, vehicleId, driverId],
    queryFn: () =>
      previewFn({
        data: {
          booking_id: booking!.id,
          vehicle_id: vehicleId || null,
          driver_id: driverId || null,
        },
      }),
    enabled: !!booking && (!!vehicleId || !!driverId),
  });

  if (!booking) return null;
  const hasConflict = conflicts.length > 0;
  const handle = async () => {
    if (!vehicleId || !driverId) {
      toast.error("Vui lòng chọn xe và lái xe trước khi chuyển lãnh đạo phê duyệt");
      return;
    }
    if (hasConflict) {
      toast.error("Có xung đột lịch — vui lòng chọn xe/lái xe khác");
      return;
    }
    setSubmitting(true);
    try {
      await approve({ data: {
        id: booking.id,
        vehicle_id: vehicleId,
        driver_id: driverId,
        note: note.trim() || null,
      } });
      toast.success("Đã phân xe và chuyển lãnh đạo phê duyệt");
      setVehicleId(""); setDriverId(""); setNote("");
      onDone();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Lỗi"); }
    finally { setSubmitting(false); }
  };

  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Phân xe & chuyển lãnh đạo phê duyệt</DialogTitle>
          <DialogDescription>
            Phòng TC-TH chọn xe và lái xe phù hợp. Hệ thống sẽ kiểm tra trùng lịch tự động.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded-md bg-muted p-3">
            <div><strong>{booking.request_code ?? booking.tracking_code}</strong> · {booking.requester_name}</div>
            <div>{formatDateTime(booking.start_time)} → {formatDateTime(booking.end_time)}</div>
            <div>{booking.pickup_location} → {booking.destination} · {booking.passengers} người</div>
            {booking.trip_scope && (
              <div className="mt-1 text-xs text-muted-foreground">
                Loại chuyến: {booking.trip_scope === "out_province" ? "Ngoại tỉnh (GĐCN ký)" : "Trong tỉnh (PGĐ ký)"}
              </div>
            )}
          </div>
          <div>
            <Label>Chọn xe *</Label>
            <Select value={vehicleId} onValueChange={setVehicleId}>
              <SelectTrigger><SelectValue placeholder="Chọn xe phù hợp" /></SelectTrigger>
              <SelectContent>
                {vehicles.map((v) => (
                  <SelectItem key={v.id} value={v.id} disabled={v.status === "maintenance" || v.status === "inactive"}>
                    {v.name} {v.plate_number ? `(${v.plate_number})` : ""} · {v.seats} chỗ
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
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {checking && (vehicleId || driverId) && (
            <div className="text-xs text-muted-foreground">Đang kiểm tra trùng lịch...</div>
          )}
          {!checking && hasConflict && (
            <div className="rounded-md border border-destructive bg-destructive/10 p-3 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-destructive">
                <AlertTriangle className="h-4 w-4" /> Phát hiện trùng lịch — không thể duyệt
              </div>
              <ul className="space-y-1 text-xs text-destructive/90">
                {conflicts.map((c, i) => (
                  <li key={i}>
                    • <strong>{c.kind === "vehicle" ? "Xe" : "Lái xe"}:</strong> {c.message}
                    {" "}<span className="font-mono">[{c.request_code ?? c.tracking_code}]</span>
                    {" "}{formatDateTime(c.start_time)} → {formatDateTime(c.end_time)}
                  </li>
                ))}
              </ul>
              <div className="text-xs text-muted-foreground">Vui lòng chọn xe hoặc lái xe khác.</div>
            </div>
          )}
          {!checking && !hasConflict && vehicleId && driverId && (
            <div className="rounded-md border border-success/40 bg-success/10 p-2 text-xs text-success flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> Không có xung đột lịch.
            </div>
          )}

          <div>
            <Label>Ghi chú xử lý (tùy chọn)</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú nội bộ gửi lãnh đạo..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button onClick={handle} disabled={submitting || !vehicleId || !driverId || hasConflict || checking}>
            {submitting ? "Đang xử lý..." : "Chuyển lãnh đạo phê duyệt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ApproveL2Dialog({
  booking, onClose, onDone,
}: {
  booking: Booking | null; vehicles: VehicleOpt[]; drivers: DriverOpt[];
  onClose: () => void; onDone: () => void;
}) {
  const approve = useServerFn(approveBookingLevel2);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!booking) return null;

  const handle = async () => {
    if (!booking.vehicle_id || !booking.driver_id) {
      toast.error("Yêu cầu chưa được phân xe/lái xe ở cấp 1");
      return;
    }
    setSubmitting(true);
    try {
      await approve({ data: { id: booking.id, note: note.trim() || null } });
      toast.success("Đã phê duyệt — thông báo đã gửi cho lái xe");
      onDone();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Lỗi"); }
    finally { setSubmitting(false); }
  };

  const isOut = booking.trip_scope === "out_province";
  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lãnh đạo phê duyệt</DialogTitle>
          <DialogDescription>
            {isOut ? "Ngoại tỉnh — Giám đốc Chi nhánh ký" : "Trong tỉnh — Phó Giám đốc ký"}.
            Vui lòng kiểm tra thông tin đã được Phòng TC-TH phân công.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <div className="rounded-md bg-muted p-3 space-y-1">
            <div><strong>{booking.request_code ?? booking.tracking_code}</strong> · {booking.requester_name} · {booking.department}</div>
            <div><strong>Thời gian:</strong> {formatDateTime(booking.start_time)} → {formatDateTime(booking.end_time)}</div>
            <div><strong>Hành trình:</strong> {booking.pickup_location} → {booking.destination}</div>
            <div><strong>Mục đích:</strong> {booking.purpose} · {booking.passengers} người</div>
          </div>
          <div className="rounded-md border p-3 space-y-1">
            <div className="font-medium">Đã phân công bởi Phòng TC-TH:</div>
            <div><strong>Xe:</strong> {booking.vehicles?.name ?? "—"} {booking.vehicles?.plate_number ? `(${booking.vehicles.plate_number})` : ""}</div>
            <div><strong>Lái xe:</strong> {booking.drivers?.full_name ?? "—"} {booking.drivers?.phone ? `· ${booking.drivers.phone}` : ""}</div>
            {booking.level_1_note && <div><strong>Ghi chú cấp 1:</strong> {booking.level_1_note}</div>}
          </div>
          <div>
            <Label>Ghi chú phê duyệt (tùy chọn)</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button onClick={handle} disabled={submitting}>
            {submitting ? "Đang phê duyệt..." : "Phê duyệt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RejectDialog({
  data, onClose, onDone,
}: { data: { booking: Booking; level: 1 | 2 } | null; onClose: () => void; onDone: () => void }) {
  const rejectL1 = useServerFn(rejectBookingLevel1);
  const rejectL2 = useServerFn(rejectBookingLevel2);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!data) return null;
  const { booking, level } = data;

  return (
    <Dialog open={!!data} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Từ chối cấp {level}</DialogTitle>
          <DialogDescription>Lý do sẽ được lưu vào lịch sử và gửi cho người yêu cầu.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded-md bg-muted p-3">
            <strong>{booking.request_code ?? booking.tracking_code}</strong> · {booking.requester_name}
          </div>
          <div>
            <Label>Lý do từ chối *</Label>
            <Textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Nhập lý do..." />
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
                const fn = level === 1 ? rejectL1 : rejectL2;
                await fn({ data: { id: booking.id, reason: reason.trim() } });
                toast.success(`Đã từ chối cấp ${level}`);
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

function CompleteDialog({
  booking, onClose, onDone,
}: { booking: Booking | null; onClose: () => void; onDone: () => void }) {
  const complete = useServerFn(completeBooking);
  const [submitting, setSubmitting] = useState(false);
  if (!booking) return null;
  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Hoàn thành chuyến đi</DialogTitle>
          <DialogDescription>Đánh dấu yêu cầu này là đã hoàn thành.</DialogDescription>
        </DialogHeader>
        <div className="rounded-md bg-muted p-3 text-sm">
          <strong>{booking.request_code ?? booking.tracking_code}</strong> · {booking.requester_name}
          <div>{formatDateTime(booking.start_time)} → {formatDateTime(booking.end_time)}</div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Đóng</Button>
          <Button
            disabled={submitting}
            onClick={async () => {
              setSubmitting(true);
              try {
                await complete({ data: { id: booking.id } });
                toast.success("Đã đánh dấu hoàn thành");
                onDone();
              } catch (e) { toast.error(e instanceof Error ? e.message : "Lỗi"); }
              finally { setSubmitting(false); }
            }}
          >
            {submitting ? "Đang xử lý..." : "Xác nhận"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
