import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/admin/coming-soon";
export const Route = createFileRoute("/admin/reports")({
  component: () => <ComingSoon title="Báo cáo & thống kê" phase="Giai đoạn 7" description="Báo cáo theo phòng ban / xe / lái xe, xuất file Excel (.xlsx) và CSV." />,
});
