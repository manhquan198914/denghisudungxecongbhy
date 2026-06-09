import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/admin/coming-soon";
export const Route = createFileRoute("/admin/bookings")({
  component: () => <ComingSoon title="Tất cả yêu cầu đặt xe" phase="Giai đoạn 4" description="Danh sách toàn bộ phiếu đặt xe với bộ lọc theo trạng thái, ngày, phòng ban." />,
});
