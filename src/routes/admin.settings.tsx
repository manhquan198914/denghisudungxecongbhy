import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/admin/coming-soon";
export const Route = createFileRoute("/admin/settings")({
  component: () => <ComingSoon title="Cấu hình hệ thống" phase="Giai đoạn 8-9" description="Tên chi nhánh, email người phê duyệt, Google Calendar ID, bật/tắt email & Calendar, mẫu mã phiếu." />,
});
