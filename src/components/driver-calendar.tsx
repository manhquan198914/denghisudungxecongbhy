import { useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventClickArg } from "@fullcalendar/core";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL, STATUS_COLOR, formatDateTime } from "@/lib/booking-constants";
import { buildGoogleCalendarUrl } from "@/lib/google-calendar";
import { ExternalLink, MapPin, Clock, User, Car, Phone, Mail, FileText, Users, CheckCircle2 } from "lucide-react";

type Booking = {
  id: string;
  request_code: string | null;
  tracking_code: string;
  status: string;
  requester_name: string;
  requester_phone?: string | null;
  requester_email?: string | null;
  department: string;
  start_time: string;
  end_time: string;
  pickup_location: string;
  destination: string;
  purpose: string;
  passengers: number;
  notes?: string | null;
  trip_scope?: string | null;
  approved_at?: string | null;
  approver_level_2_name?: string | null;
  vehicles?: { name?: string | null; plate_number?: string | null } | null;
};

// Color per status (background, border, text) — calendar event colors
function statusEventColors(status: string): { bg: string; border: string; text: string } {
  switch (status) {
    case "approved":
    case "approved_final":
      return { bg: "#16a34a", border: "#15803d", text: "#ffffff" }; // green
    case "assigned":
      return { bg: "#2563eb", border: "#1d4ed8", text: "#ffffff" }; // blue
    case "in_progress":
      return { bg: "#ea580c", border: "#c2410c", text: "#ffffff" }; // orange
    case "completed":
      return { bg: "#6b7280", border: "#4b5563", text: "#ffffff" }; // gray
    case "cancelled":
      return { bg: "#dc2626", border: "#b91c1c", text: "#ffffff" }; // red
    default:
      return { bg: "#0f766e", border: "#115e59", text: "#ffffff" };
  }
}

export function DriverCalendar({ bookings }: { bookings: Booking[] }) {
  const calRef = useRef<FullCalendar>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    if (statusFilter === "all") return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  // Jump to first upcoming event (or earliest event if all in past) so calendar isn't blank
  const initialDate = useMemo(() => {
    if (!bookings.length) return undefined;
    const now = Date.now();
    const sorted = [...bookings].sort(
      (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
    );
    const upcoming = sorted.find((b) => new Date(b.start_time).getTime() >= now);
    return (upcoming ?? sorted[0]).start_time;
  }, [bookings]);

  const events = useMemo(
    () =>
      filtered.map((b) => {
        const c = statusEventColors(b.status);
        const v = b.vehicles;
        const vehicleTxt = v?.plate_number ? `${v?.name ?? ""} ${v.plate_number}`.trim() : v?.name ?? "";
        return {
          id: b.id,
          title: `${b.destination}${vehicleTxt ? " · " + vehicleTxt : ""} · ${b.request_code ?? b.tracking_code}`,
          start: b.start_time,
          end: b.end_time,
          backgroundColor: c.bg,
          borderColor: c.border,
          textColor: c.text,
          extendedProps: { booking: b },
        };
      }),
    [filtered],
  );

  const onEventClick = (arg: EventClickArg) => {
    const b = arg.event.extendedProps?.booking as Booking | undefined;
    if (b) setSelected(b);
  };

  const statuses = useMemo(() => {
    const set = new Set<string>();
    bookings.forEach((b) => set.add(b.status));
    return Array.from(set);
  }, [bookings]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">Lọc trạng thái:</span>
        <button
          onClick={() => setStatusFilter("all")}
          className={`px-2 py-1 rounded border ${statusFilter === "all" ? "bg-primary text-primary-foreground" : "bg-background"}`}
        >
          Tất cả
        </button>
        {statuses.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-2 py-1 rounded border ${statusFilter === s ? "bg-primary text-primary-foreground" : "bg-background"}`}
          >
            {STATUS_LABEL[s] ?? s}
          </button>
        ))}
      </div>

      <div className="rounded-lg border bg-card p-2 sm:p-3 [&_.fc]:font-sans [&_.fc_.fc-toolbar-title]:text-base [&_.fc_.fc-button]:capitalize">
        <FullCalendar
          ref={calRef}
          key={initialDate ?? "empty"}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView="timeGridWeek"
          initialDate={initialDate}
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "dayGridMonth,timeGridWeek,timeGridDay,listWeek",
          }}
          buttonText={{
            today: "Hôm nay",
            month: "Tháng",
            week: "Tuần",
            day: "Ngày",
            list: "Danh sách",
          }}
          locale="vi"
          timeZone="Asia/Ho_Chi_Minh"
          firstDay={1}
          height="auto"
          allDaySlot={false}
          slotMinTime="05:00:00"
          slotMaxTime="22:00:00"
          nowIndicator
          events={events}
          eventClick={onEventClick}
          eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
          slotLabelFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
        />
      </div>

      <BookingDetailDialog booking={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <div className="mt-0.5 text-muted-foreground shrink-0">{icon}</div>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="break-words">{value || "—"}</div>
      </div>
    </div>
  );
}

function BookingDetailDialog({ booking, onClose }: { booking: Booking | null; onClose: () => void }) {
  if (!booking) return null;
  const v = booking.vehicles;
  const vehicleTxt = [v?.name, v?.plate_number ? `(${v.plate_number})` : ""].filter(Boolean).join(" ");
  const gcalUrl = buildGoogleCalendarUrl({
    title: `Chuyến xe công vụ - ${booking.destination} - ${booking.request_code ?? booking.tracking_code}`,
    start: booking.start_time,
    end: booking.end_time,
    location: booking.destination,
    details: [
      `Người đề nghị: ${booking.requester_name}`,
      `Phòng ban: ${booking.department}`,
      booking.requester_phone ? `SĐT: ${booking.requester_phone}` : "",
      booking.requester_email ? `Email: ${booking.requester_email}` : "",
      `Điểm xuất phát: ${booking.pickup_location}`,
      `Nơi đến: ${booking.destination}`,
      `Mục đích: ${booking.purpose}`,
      `Số người đi: ${booking.passengers}`,
      vehicleTxt ? `Xe: ${vehicleTxt}` : "",
      booking.notes ? `Ghi chú: ${booking.notes}` : "",
      booking.approver_level_2_name ? `Lãnh đạo phê duyệt: ${booking.approver_level_2_name}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  });

  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
            <span>{booking.request_code ?? booking.tracking_code}</span>
            <Badge variant="outline" className={STATUS_COLOR[booking.status] ?? "bg-muted"}>
              {STATUS_LABEL[booking.status] ?? booking.status}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Row icon={<User className="w-4 h-4" />} label="Người đề nghị" value={booking.requester_name} />
          <Row icon={<FileText className="w-4 h-4" />} label="Phòng ban" value={booking.department} />
          <Row icon={<Phone className="w-4 h-4" />} label="Số điện thoại" value={booking.requester_phone} />
          <Row icon={<Mail className="w-4 h-4" />} label="Email" value={booking.requester_email} />
          <Row icon={<Clock className="w-4 h-4" />} label="Thời gian đi" value={formatDateTime(booking.start_time)} />
          <Row icon={<Clock className="w-4 h-4" />} label="Thời gian về" value={formatDateTime(booking.end_time)} />
          <Row icon={<MapPin className="w-4 h-4" />} label="Điểm xuất phát" value={booking.pickup_location} />
          <Row icon={<MapPin className="w-4 h-4" />} label="Nơi đến" value={booking.destination} />
          <Row
            icon={<FileText className="w-4 h-4" />}
            label="Phạm vi"
            value={booking.trip_scope === "out_province" ? "Ngoại tỉnh" : booking.trip_scope === "in_province" ? "Nội tỉnh" : "—"}
          />
          <Row icon={<Users className="w-4 h-4" />} label="Số người đi" value={booking.passengers} />
          <Row icon={<Car className="w-4 h-4" />} label="Xe / Biển số" value={vehicleTxt} />
          <Row icon={<FileText className="w-4 h-4" />} label="Mục đích" value={booking.purpose} />
          {booking.notes && (
            <div className="sm:col-span-2">
              <Row icon={<FileText className="w-4 h-4" />} label="Ghi chú" value={booking.notes} />
            </div>
          )}
          {booking.approver_level_2_name && (
            <Row icon={<CheckCircle2 className="w-4 h-4" />} label="Lãnh đạo phê duyệt" value={booking.approver_level_2_name} />
          )}
          {booking.approved_at && (
            <Row icon={<Clock className="w-4 h-4" />} label="Thời gian phê duyệt" value={formatDateTime(booking.approved_at)} />
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-3 border-t">
          <Button asChild size="sm" variant="outline">
            <a href={gcalUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="w-4 h-4 mr-1" /> Thêm vào Google Calendar
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
