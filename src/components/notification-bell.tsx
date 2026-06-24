import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  listMyNotifications,
  countUnreadNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "@/lib/notifications.functions";
import { formatDateTime } from "@/lib/booking-constants";
import { toast } from "sonner";

export function NotificationBell() {
  const list = useServerFn(listMyNotifications);
  const count = useServerFn(countUnreadNotifications);
  const markOne = useServerFn(markNotificationRead);
  const markAll = useServerFn(markAllNotificationsRead);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: unread = 0 } = useQuery({
    queryKey: ["notifications-unread"],
    queryFn: () => count(),
    refetchInterval: 60_000,
  });
  const { data: items = [] } = useQuery({
    queryKey: ["notifications-list"],
    queryFn: () => list(),
    enabled: open,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["notifications-unread"] });
    qc.invalidateQueries({ queryKey: ["notifications-list"] });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" size="sm" className="relative">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <Badge className="absolute -right-1 -top-1 h-5 min-w-[20px] justify-center rounded-full px-1 text-[10px]" variant="destructive">
              {unread > 99 ? "99+" : unread}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <div className="text-sm font-semibold">Thông báo</div>
          <Button
            size="sm"
            variant="ghost"
            disabled={unread === 0}
            onClick={async () => {
              try { await markAll(); refresh(); toast.success("Đã đánh dấu tất cả là đã đọc"); }
              catch (e) { toast.error(e instanceof Error ? e.message : "Lỗi"); }
            }}
          >
            <CheckCheck className="mr-1 h-4 w-4" /> Đọc tất cả
          </Button>
        </div>
        <div className="max-h-96 overflow-auto">
          {items.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">Chưa có thông báo</div>
          ) : items.map((n) => (
            <div
              key={n.id}
              className={`border-b px-3 py-2 text-sm last:border-b-0 ${n.is_read ? "" : "bg-primary/5"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-medium">{n.title}</div>
                {!n.is_read && (
                  <Button
                    size="icon" variant="ghost" className="h-6 w-6"
                    title="Đánh dấu đã đọc"
                    onClick={async () => {
                      try { await markOne({ data: { id: n.id } }); refresh(); }
                      catch (e) { toast.error(e instanceof Error ? e.message : "Lỗi"); }
                    }}
                  >
                    <Check className="h-3 w-3" />
                  </Button>
                )}
              </div>
              <div className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{n.message}</div>
              <div className="mt-1 text-[10px] text-muted-foreground">{formatDateTime(n.created_at)}</div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
