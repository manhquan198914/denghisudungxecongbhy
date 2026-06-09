// Shared types and constants for the booking system.

export const VEHICLE_TYPE_LABEL: Record<string, string> = {
  transfer: "Xe điều chuyển tiền",
  sedan_4: "Xe 4 chỗ",
  van_7: "Xe 7 chỗ",
  van_16: "Xe 16 chỗ",
};

export const STATUS_LABEL: Record<string, string> = {
  pending: "Chờ duyệt cấp 1",
  pending_level_1: "Chờ duyệt cấp 1",
  approved_level_1: "Đã duyệt cấp 1",
  rejected_level_1: "Từ chối cấp 1",
  pending_level_2: "Chờ lãnh đạo phê duyệt",
  approved_final: "Đã phê duyệt",
  rejected_level_2: "Lãnh đạo từ chối",
  approved: "Đã duyệt",
  rejected: "Từ chối",
  assigned: "Đã phân xe",
  in_progress: "Đang thực hiện",
  cancelled: "Đã hủy",
  completed: "Hoàn thành",
};

export const STATUS_COLOR: Record<string, string> = {
  pending: "bg-warning/15 text-warning-foreground border-warning/40",
  pending_level_1: "bg-warning/15 text-warning-foreground border-warning/40",
  approved_level_1: "bg-blue-100 text-blue-700 border-blue-300",
  rejected_level_1: "bg-destructive/15 text-destructive border-destructive/40",
  pending_level_2: "bg-amber-100 text-amber-800 border-amber-300",
  approved_final: "bg-success/15 text-success border-success/40",
  rejected_level_2: "bg-destructive/15 text-destructive border-destructive/40",
  approved: "bg-success/15 text-success border-success/40",
  rejected: "bg-destructive/15 text-destructive border-destructive/40",
  assigned: "bg-primary/10 text-primary border-primary/30",
  in_progress: "bg-primary/10 text-primary border-primary/30",
  cancelled: "bg-muted text-muted-foreground border-border",
  completed: "bg-primary/10 text-primary border-primary/30",
};

// Status buckets for filtering / tabs
export const PENDING_STATUSES = ["pending", "pending_level_1", "pending_level_2"] as const;
export const PENDING_L1_STATUSES = ["pending", "pending_level_1"] as const;
export const PENDING_L2_STATUSES = ["pending_level_2"] as const;
export const APPROVED_STATUSES = ["approved", "approved_final", "assigned", "in_progress"] as const;
export const REJECTED_STATUSES = ["rejected", "rejected_level_1", "rejected_level_2"] as const;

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
