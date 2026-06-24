import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { listCalendarBookings } from "@/lib/reports.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, STATUS_COLOR, formatDateTime } from "@/lib/booking-constants";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { addDays, startOfWeek, endOfWeek, format, isSameDay, addWeeks } from "date-fns";
import { vi } from "date-fns/locale";

export const Route = createFileRoute("/admin/calendar")({
  head: () => ({ meta: [{ title: "Lịch xe - VietinBank BHY" }] }),
  component: CalendarPage,
  errorComponent: ({ error }) => (
    <div className="rounded-lg border bg-card p-6 text-center">
      <h2 className="text-lg font-semibold">Không thể tải lịch xe</h2>
      <p className="mt-2 text-sm text-muted-foreground">{error?.message || "Đã có lỗi xảy ra."}</p>
    </div>
  ),
});


function CalendarPage() {
  const list = useServerFn(listCalendarBookings);
  const [anchor, setAnchor] = useState(new Date());
  const weekStart = useMemo(() => startOfWeek(anchor, { weekStartsOn: 1 }), [anchor]);
  const weekEnd = useMemo(() => endOfWeek(anchor, { weekStartsOn: 1 }), [anchor]);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["calendar", weekStart.toISOString(), weekEnd.toISOString()],
    queryFn: () => list({ data: { from: weekStart.toISOString(), to: weekEnd.toISOString() } }),
  });

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <CalendarIcon className="h-6 w-6" /> Lịch xe theo tuần
          </h1>
          <p className="text-sm text-muted-foreground">
            {format(weekStart, "dd/MM/yyyy", { locale: vi })} – {format(weekEnd, "dd/MM/yyyy", { locale: vi })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setAnchor(addWeeks(anchor, -1))}>
            <ChevronLeft className="h-4 w-4" /> Tuần trước
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>Hôm nay</Button>
          <Button variant="outline" size="sm" onClick={() => setAnchor(addWeeks(anchor, 1))}>
            Tuần sau <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Đang tải...</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-7">
          {days.map((day) => {
            const dayBookings = bookings.filter((b) => isSameDay(new Date(b.start_time), day));
            return (
              <Card key={day.toISOString()} className="min-h-[200px]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">
                    <div className="font-semibold">{format(day, "EEEE", { locale: vi })}</div>
                    <div className="text-xs text-muted-foreground">{format(day, "dd/MM", { locale: vi })}</div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {dayBookings.length === 0 ? (
                    <p className="text-muted-foreground italic">—</p>
                  ) : (
                    dayBookings.map((b) => (
                      <div key={b.id} className="rounded border bg-card p-2 shadow-sm">
                        <div className="flex items-start justify-between gap-1">
                          <span className="font-mono text-[10px]">{b.request_code ?? b.tracking_code}</span>
                          <Badge className={`${STATUS_COLOR[b.status]} text-[9px]`} variant="outline">
                            {STATUS_LABEL[b.status]}
                          </Badge>
                        </div>
                        <div className="mt-1 font-medium">{format(new Date(b.start_time), "HH:mm")} – {format(new Date(b.end_time), "HH:mm")}</div>
                        <div className="text-muted-foreground">{b.requester_name}</div>
                        <div className="truncate">{b.pickup_location} → {b.destination}</div>
                        {b.vehicles && <div className="text-primary">🚗 {b.vehicles.name}</div>}
                        {b.drivers && <div className="text-primary">👤 {b.drivers.full_name}</div>}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Danh sách phiếu trong tuần</CardTitle></CardHeader>
        <CardContent className="text-sm">
          {bookings.length === 0 ? (
            <p className="text-muted-foreground">Không có phiếu nào.</p>
          ) : (
            <div className="space-y-1">
              {bookings.map((b) => (
                <div key={b.id} className="flex items-center justify-between border-b py-1">
                  <span><span className="font-mono">{b.request_code ?? b.tracking_code}</span> · {b.requester_name} · {formatDateTime(b.start_time)}</span>
                  <Badge className={STATUS_COLOR[b.status]} variant="outline">{STATUS_LABEL[b.status]}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
