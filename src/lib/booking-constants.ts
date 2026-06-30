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

const VN_TZ = "Asia/Ho_Chi_Minh";

/**
 * Format a datetime in Vietnam timezone as "HH:mm DD/MM/YYYY".
 * Always uses Asia/Ho_Chi_Minh regardless of server/browser locale.
 */
export function formatDateTime(d: string | Date) {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("vi-VN", {
    timeZone: VN_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatDate(d: string | Date) {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("vi-VN", { timeZone: VN_TZ });
}

/**
 * Canonical Vietnam datetime formatter for official documents.
 * Output: "HH:mm ngày DD/MM/YYYY" (e.g. "15:01 ngày 09/06/2026").
 */
export function formatVietnamDateTime(d: string | Date | null | undefined) {
  if (!d) return "........................";
  const date = typeof d === "string" ? new Date(d) : d;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VN_TZ,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  let hh = get("hour");
  if (hh === "24") hh = "00";
  return `${hh}:${get("minute")} ngày ${get("day")}/${get("month")}/${get("year")}`;
}

/**
 * Convert a "datetime-local" string (e.g. "2026-07-01T08:33") — which the user
 * typed in Vietnam local time — into an ISO string anchored to UTC+07:00 so
 * Postgres stores the correct instant. Idempotent: already-offsetted strings
 * pass through unchanged.
 */
export function vnLocalInputToISO(s: string | null | undefined): string | null {
  if (!s) return null;
  // Already has timezone info (Z or ±HH:MM) — assume caller knows what they're doing.
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return s;
  const [, y, mo, d, h, mi, se] = m;
  return `${y}-${mo}-${d}T${h}:${mi}:${se ?? "00"}+07:00`;
}

/**
 * Convert a stored ISO/timestamptz value back into the "YYYY-MM-DDTHH:mm"
 * shape required by <input type="datetime-local">, expressed in Vietnam time.
 */
export function isoToVnLocalInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VN_TZ,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(date);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  let hh = g("hour"); if (hh === "24") hh = "00";
  return `${g("year")}-${g("month")}-${g("day")}T${hh}:${g("minute")}`;
}

