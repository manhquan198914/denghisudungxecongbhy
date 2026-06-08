// Shared types and constants for the booking system
export const DEPARTMENTS = [
  "Ban Giám đốc",
  "Phòng Khách hàng Doanh nghiệp",
  "Phòng Khách hàng Cá nhân",
  "Phòng Kế toán Giao dịch",
  "Phòng Tổ chức Tổng hợp",
  "Phòng Kho quỹ",
  "Phòng Quản lý Rủi ro",
  "Phòng Tổng hợp Tiếp thị",
  "PGD Mỹ Hào",
  "PGD Văn Lâm",
  "PGD Yên Mỹ",
  "Khác",
] as const;

export const VEHICLE_TYPE_LABEL: Record<string, string> = {
  transfer: "Xe điều chuyển tiền",
  sedan_4: "Xe 4 chỗ",
  van_7: "Xe 7 chỗ",
  van_16: "Xe 16 chỗ",
};

export const STATUS_LABEL: Record<string, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Từ chối",
  cancelled: "Đã hủy",
  completed: "Hoàn thành",
};

export const STATUS_COLOR: Record<string, string> = {
  pending: "bg-warning/15 text-warning-foreground border-warning/40",
  approved: "bg-success/15 text-success border-success/40",
  rejected: "bg-destructive/15 text-destructive border-destructive/40",
  cancelled: "bg-muted text-muted-foreground border-border",
  completed: "bg-primary/10 text-primary border-primary/30",
};

export function formatDateTime(d: string | Date) {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(d: string | Date) {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("vi-VN");
}
