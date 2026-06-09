// Shared helpers for the official "Giấy đề nghị sử dụng xe" document.

export type TripScope = "in_province" | "out_province" | null | undefined;

export type FinalApprover = { name: string; title: string; level: string };

export function finalApproverFor(scope: TripScope): FinalApprover {
  if (scope === "out_province") {
    return { name: "Trần Đức Anh", title: "Giám đốc Chi nhánh", level: "GĐCN" };
  }
  // default = in_province
  return { name: "Nguyễn Đức Thái Hoàng", title: "Phó Giám đốc", level: "PGD" };
}

export function tripScopeLabel(scope: TripScope) {
  return scope === "out_province" ? "Ngoại tỉnh" : scope === "in_province" ? "Trong tỉnh" : "........................";
}

export function formatVNDateTime(d: string | Date | null | undefined) {
  if (!d) return "........................";
  const date = typeof d === "string" ? new Date(d) : d;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ngày ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function vehicleSummary(
  vehicle: { name: string; plate_number: string | null; seats: number } | null | undefined,
) {
  if (!vehicle) return "........................";
  const seats = String(vehicle.seats).padStart(2, "0");
  return `${seats} chỗ - ${vehicle.name}${vehicle.plate_number ? ` - ${vehicle.plate_number}` : ""}`;
}

export const DOC_DOTS = "........................";
