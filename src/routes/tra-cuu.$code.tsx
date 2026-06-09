import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { lookupBooking } from "@/lib/bookings.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, STATUS_COLOR, formatDateTime } from "@/lib/booking-constants";

export const Route = createFileRoute("/tra-cuu/$code")({
  head: () => ({ meta: [{ title: "Chi tiết yêu cầu - VietinBank BHY" }] }),
  component: Detail,
});

function Detail() {
  const { code } = Route.useParams();
  const fn = useServerFn(lookupBooking);
  const { data, isLoading } = useQuery({
    queryKey: ["lookup", code],
    queryFn: () => fn({ data: { code } }),
  });

  return (
    <div className="container mx-auto max-w-2xl px-4 py-8">
      <div className="flex items-center justify-between">
        <Link to="/" className="text-sm text-muted-foreground hover:underline">← Về trang chủ</Link>
        <Link to="/document/$code" params={{ code }} className="text-sm text-primary hover:underline">Xem giấy đề nghị →</Link>
      </div>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Mã: {code}</span>
            {data && <Badge className={STATUS_COLOR[data.status]}>{STATUS_LABEL[data.status]}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Đang tải...</p>
          ) : !data ? (
            <p className="text-destructive">Không tìm thấy yêu cầu với mã này.</p>
          ) : (
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <Item label="Người đặt" value={data.requester_name} />
              <Item label="Điện thoại" value={data.requester_phone} />
              <Item label="Phòng ban" value={data.department} />
              <Item label="Số người" value={String(data.passengers)} />
              <Item label="Ngày giờ đi" value={formatDateTime(data.start_time)} />
              <Item label="Ngày giờ về" value={formatDateTime(data.end_time)} />
              <Item label="Điểm đón" value={data.pickup_location} />
              <Item label="Điểm đến" value={data.destination} />
              <Item label="Mục đích" value={data.purpose} full />
              {data.notes && <Item label="Ghi chú" value={data.notes} full />}
              {data.vehicles && <Item label="Xe được cấp" value={(data.vehicles as any).name} />}
              {data.drivers && <Item label="Tài xế" value={(data.drivers as any).full_name} />}
              {data.reject_reason && <Item label="Lý do từ chối" value={data.reject_reason} full />}
            </dl>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Item({ label, value, full }: { label: string; value: string; full?: boolean }) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <dt className="text-xs uppercase text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
