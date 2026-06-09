import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/admin/coming-soon";
export const Route = createFileRoute("/admin/calendar")({
  component: () => <ComingSoon title="Lịch xe trực quan" phase="Giai đoạn 6" description="Hiển thị tất cả chuyến đã duyệt theo ngày/tuần/tháng, có bộ lọc theo xe và tài xế." />,
});
