import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo, useEffect } from "react";
import { listDriverBookings } from "@/lib/bookings.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL, STATUS_COLOR, formatDateTime, formatDate } from "@/lib/booking-constants";
import { Calendar, MapPin, Clock, User, Car, ArrowLeft, LogOut, List, CalendarDays } from "lucide-react";
import { NotificationBell } from "@/components/notification-bell";
import { DriverCalendar } from "@/components/driver-calendar";
import { buildGoogleCalendarUrl } from "@/lib/google-calendar";

export const Route = createFileRoute("/driver/schedule")({
  ssr: false,
  head: () => ({ meta: [{ title: "Lịch công tác - VietinBank BHY" }] }),
  component: DriverSchedulePage,
});

type BookingItem = Awaited<ReturnType<typeof listDriverBookings>>["bookings"][number];

type TabKey = "today" | "thisWeek" | "upcoming" | "completed";

function startOfDay(d: Date) {
  const nd = new Date(d);
  nd.setHours(0, 0, 0, 0);
  return nd;
}

function endOfDay(d: Date) {
  const nd = new Date(d);
  nd.setHours(23, 59, 59, 999);
  return nd;
}

function startOfWeek(d: Date) {
  const nd = new Date(d);
  const day = nd.getDay();
  const diff = nd.getDate() - day + (day === 0 ? -6 : 1);
  nd.setDate(diff);
  nd.setHours(0, 0, 0, 0);
  return nd;
}

function endOfWeek(d: Date) {
  const start = startOfWeek(d);
  const nd = new Date(start);
  nd.setDate(start.getDate() + 6);
  nd.setHours(23, 59, 59, 999);
  return nd;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function BookingCard({ booking }: { booking: BookingItem }) {
  const vehicle = (booking as unknown as { vehicles?: { name?: string; plate_number?: string } | null }).vehicles;
  const start = new Date(booking.start_time);
  const end = new Date(booking.end_time);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm truncate">{booking.request_code ?? booking.tracking_code}</span>
              <Badge variant="outline" className={STATUS_COLOR[booking.status] ?? "bg-muted text-muted-foreground"}>
                {STATUS_LABEL[booking.status] ?? booking.status}
              </Badge>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">{booking.department}</div>
          </div>
        </div>

        <div className="space-y-1.5 text-sm">
          <div className="flex items-start gap-2">
            <User className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
            <span className="font-medium">{booking.requester_name}</span>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
            <span>{booking.pickup_location} → {booking.destination}</span>
          </div>
          <div className="flex items-start gap-2">
            <Clock className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
            <span>{formatDateTime(start)}</span>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
            <span>Đến: {formatDateTime(end)}</span>
          </div>
          <div className="flex items-start gap-2">
            <Car className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
            <span>{vehicle?.name ?? "—"} {vehicle?.plate_number ? `(${vehicle.plate_number})` : ""}</span>
          </div>
        </div>

        <div className="pt-2 border-t space-y-2">
          <div className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Mục đích:</span> {booking.purpose}
          </div>
          <a
            href={buildGoogleCalendarUrl({
              title: `Chuyến xe công vụ - ${booking.destination} - ${booking.request_code ?? booking.tracking_code}`,
              start: booking.start_time,
              end: booking.end_time,
              location: booking.destination,
              details: `Người đề nghị: ${booking.requester_name}\nPhòng ban: ${booking.department}\nĐiểm xuất phát: ${booking.pickup_location}\nNơi đến: ${booking.destination}\nMục đích: ${booking.purpose}${vehicle?.plate_number ? `\nXe: ${vehicle?.name ?? ""} ${vehicle.plate_number}` : ""}`,
            })}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center text-xs text-primary hover:underline"
          >
            + Thêm vào Google Calendar
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Calendar className="w-12 h-12 text-muted-foreground/40 mb-3" />
      <p className="text-muted-foreground text-sm">{message}</p>
    </div>
  );
}

function DriverSchedulePage() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>("today");
  const [view, setView] = useState<"calendar" | "list">("calendar");

  const fetchDriverBookings = useServerFn(listDriverBookings);
  const { data, isLoading } = useQuery({
    queryKey: ["driver-bookings"],
    queryFn: () => fetchDriverBookings(),
    enabled: !!user,
  });

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const weekStart = startOfWeek(now);
  const weekEnd = endOfWeek(now);

  const bookings = data?.bookings ?? [];
  const driverName = data?.driver?.full_name ?? user?.email ?? "";

  const categorized = useMemo(() => {
    const todayArr: BookingItem[] = [];
    const weekArr: BookingItem[] = [];
    const upcomingArr: BookingItem[] = [];
    const completedArr: BookingItem[] = [];

    for (const b of bookings) {
      const start = new Date(b.start_time);
      const status = b.status;

      if (status === "completed") {
        completedArr.push(b);
        continue;
      }

      if (isSameDay(start, now)) {
        todayArr.push(b);
        continue;
      }

      if (start >= weekStart && start <= weekEnd) {
        weekArr.push(b);
        continue;
      }

      if (start > weekEnd) {
        upcomingArr.push(b);
        continue;
      }

      // Past non-completed trips (e.g., approved but not completed and in the past)
      // Put them in completed-like bucket or leave out? Let's put in completed for visibility
      completedArr.push(b);
    }

    return { today: todayArr, thisWeek: weekArr, upcoming: upcomingArr, completed: completedArr };
  }, [bookings, now.getTime(), weekStart.getTime(), weekEnd.getTime()]);

  const stats = useMemo(() => ({
    today: categorized.today.length,
    thisWeek: categorized.thisWeek.length + categorized.today.length,
    upcoming: categorized.upcoming.length,
  }), [categorized]);

  if (loading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-muted-foreground">Đang tải lịch công tác...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-sidebar text-sidebar-foreground">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link to="/app" className="text-sidebar-foreground hover:opacity-80">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="font-semibold leading-tight">Lịch công tác</div>
              <div className="text-xs opacity-80">VietinBank BHY</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <NotificationBell />
            <span className="hidden sm:inline">{user?.email}</span>
            <Button size="sm" variant="secondary" onClick={signOut}>
              <LogOut className="w-4 h-4 mr-1" /> Đăng xuất
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-5xl">
        <div className="mb-6">
          <h1 className="text-xl sm:text-2xl font-bold">Xin chào, {driverName}</h1>
          <p className="text-sm text-muted-foreground">Lịch công tác được phân công của bạn</p>
        </div>

        {(data as { unlinked?: boolean; message?: string } | undefined)?.unlinked && (
          <Card className="mb-6 border-warning bg-warning/5">
            <CardContent className="p-4 text-sm text-warning-foreground">
              ⚠️ {(data as { message?: string }).message ?? "Tài khoản lái xe chưa được liên kết với hồ sơ lái xe. Vui lòng liên hệ quản trị viên."}
            </CardContent>
          </Card>
        )}

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Hôm nay</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.today}</div>
              <p className="text-xs text-muted-foreground">Chuyến công tác hôm nay</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Tuần này</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.thisWeek}</div>
              <p className="text-xs text-muted-foreground">Chuyến công tác tuần này</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Sắp tới</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.upcoming}</div>
              <p className="text-xs text-muted-foreground">Chuyến công tác sắp tới</p>
            </CardContent>
          </Card>
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-2 mb-4">
          <Button
            size="sm"
            variant={view === "calendar" ? "default" : "outline"}
            onClick={() => setView("calendar")}
          >
            <CalendarDays className="w-4 h-4 mr-1" /> Xem lịch
          </Button>
          <Button
            size="sm"
            variant={view === "list" ? "default" : "outline"}
            onClick={() => setView("list")}
          >
            <List className="w-4 h-4 mr-1" /> Xem danh sách
          </Button>
        </div>

        {view === "calendar" ? (
          <DriverCalendar bookings={bookings as unknown as Parameters<typeof DriverCalendar>[0]["bookings"]} />
        ) : (
        <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
          <TabsList className="w-full sm:w-auto flex flex-wrap">
            <TabsTrigger value="today">Hôm nay</TabsTrigger>
            <TabsTrigger value="thisWeek">Tuần này</TabsTrigger>
            <TabsTrigger value="upcoming">Sắp tới</TabsTrigger>
            <TabsTrigger value="completed">Hoàn thành</TabsTrigger>
          </TabsList>

          <TabsContent value="today" className="mt-4">
            {categorized.today.length === 0 ? (
              <EmptyState message="Chưa có lịch công tác được phân công hôm nay." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categorized.today.map((b) => (
                  <BookingCard key={b.id} booking={b} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="thisWeek" className="mt-4">
            {categorized.thisWeek.length === 0 ? (
              <EmptyState message="Chưa có lịch công tác tuần này." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categorized.thisWeek.map((b) => (
                  <BookingCard key={b.id} booking={b} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="upcoming" className="mt-4">
            {categorized.upcoming.length === 0 ? (
              <EmptyState message="Chưa có lịch công tác sắp tới." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categorized.upcoming.map((b) => (
                  <BookingCard key={b.id} booking={b} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="mt-4">
            {categorized.completed.length === 0 ? (
              <EmptyState message="Chưa có chuyến công tác hoàn thành." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categorized.completed.map((b) => (
                  <BookingCard key={b.id} booking={b} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
        )}
      </main>
    </div>
  );
}
