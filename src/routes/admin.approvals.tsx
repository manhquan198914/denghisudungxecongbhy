import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/admin/coming-soon";
export const Route = createFileRoute("/admin/approvals")({
  component: () => <ComingSoon title="Phê duyệt yêu cầu đặt xe" phase="Giai đoạn 5" description="Sẽ bao gồm: danh sách yêu cầu chờ duyệt, chọn xe + lái xe, kiểm tra chống trùng lịch, từ chối với lý do." />,
});
