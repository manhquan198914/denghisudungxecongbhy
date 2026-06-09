// Client-side Word (.docx) generator for the "Giấy đề nghị sử dụng xe" form.
import {
  Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell,
  WidthType, BorderStyle, HeightRule, PageOrientation,
} from "docx";
import { saveAs } from "file-saver";
import { DOC_DOTS, type FinalApprover, formatVNDateTime, vehicleSummary } from "./vehicle-request-doc";

type Passenger = { full_name: string; position: string | null; phone: string | null };

const TNR = "Times New Roman";

function p(text: string, opts: { bold?: boolean; italic?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; size?: number } = {}) {
  return new Paragraph({
    alignment: opts.align,
    children: [new TextRun({ text, bold: opts.bold, italics: opts.italic, font: TNR, size: opts.size ?? 26 })],
  });
}

function line(label: string, value: string) {
  return new Paragraph({
    children: [
      new TextRun({ text: label, font: TNR, size: 26 }),
      new TextRun({ text: value, font: TNR, size: 26, bold: true }),
    ],
  });
}

const noBorder = { top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } };
const cellBorder = { style: BorderStyle.SINGLE, size: 6, color: "000000" };
const allBorders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };

export async function generateWord(args: {
  booking: any;
  passengers: Passenger[];
  vehicle: { name: string; plate_number: string | null; seats: number } | null;
  deptName: string;
  approver: FinalApprover;
  scopeLabel: string;
  showDeptMgr?: boolean;
}) {
  const { booking, passengers, vehicle, deptName, approver, scopeLabel } = args;
  const showDeptMgr = args.showDeptMgr ?? true;
  const today = new Date();
  const dateLine = `Hưng Yên, ngày ${String(today.getDate()).padStart(2, "0")} tháng ${String(today.getMonth() + 1).padStart(2, "0")} năm ${today.getFullYear()}`;

  const list = [...passengers];
  while (list.length < 3) list.push({ full_name: "", position: "", phone: "" });

  const headerTable = new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [4500, 4500],
    borders: { top: noBorder.top, bottom: noBorder.bottom, left: noBorder.left, right: noBorder.right, insideHorizontal: noBorder.top, insideVertical: noBorder.left },
    rows: [new TableRow({
      children: [
        new TableCell({ width: { size: 4500, type: WidthType.DXA }, borders: noBorder, children: [
          p("NGÂN HÀNG TMCP CÔNG THƯƠNG VIỆT NAM", { bold: true, align: AlignmentType.CENTER }),
          p("CHI NHÁNH BẮC HƯNG YÊN", { bold: true, align: AlignmentType.CENTER }),
        ]}),
        new TableCell({ width: { size: 4500, type: WidthType.DXA }, borders: noBorder, children: [
          p("CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM", { bold: true, align: AlignmentType.CENTER }),
          p("Độc lập - Tự do - Hạnh phúc", { bold: true, italic: true, align: AlignmentType.CENTER }),
        ]}),
      ],
    })],
  });

  const passengerTable = new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [900, 4500, 3600],
    rows: [
      new TableRow({ tableHeader: true, height: { value: 400, rule: HeightRule.ATLEAST }, children: [
        new TableCell({ width: { size: 900, type: WidthType.DXA }, borders: allBorders, children: [p("STT", { bold: true, align: AlignmentType.CENTER })] }),
        new TableCell({ width: { size: 4500, type: WidthType.DXA }, borders: allBorders, children: [p("Ông/Bà", { bold: true, align: AlignmentType.CENTER })] }),
        new TableCell({ width: { size: 3600, type: WidthType.DXA }, borders: allBorders, children: [p("Chức vụ", { bold: true, align: AlignmentType.CENTER })] }),
      ]}),
      ...list.map((it, i) => new TableRow({ children: [
        new TableCell({ width: { size: 900, type: WidthType.DXA }, borders: allBorders, children: [p(String(i + 1), { align: AlignmentType.CENTER })] }),
        new TableCell({ width: { size: 4500, type: WidthType.DXA }, borders: allBorders, children: [p(it.full_name || DOC_DOTS)] }),
        new TableCell({ width: { size: 3600, type: WidthType.DXA }, borders: allBorders, children: [p(it.position || DOC_DOTS)] }),
      ]})),
    ],
  });

  // Tall blank lines to leave room for physical signatures
  const blanks = (n: number) => Array.from({ length: n }, () => p(""));

  const deptMgrCell = new TableCell({ width: { size: 3000, type: WidthType.DXA }, borders: noBorder, children: [
    p("XÁC NHẬN TRƯỞNG", { bold: true, align: AlignmentType.CENTER }),
    p("PHÒNG/BAN QUẢN LÝ", { bold: true, align: AlignmentType.CENTER }),
    p("(Ký, ghi rõ họ tên)", { italic: true, align: AlignmentType.CENTER }),
    ...blanks(8),
  ]});

  const requesterCell = new TableCell({ width: { size: 3000, type: WidthType.DXA }, borders: noBorder, children: [
    p("NGƯỜI ĐỀ NGHỊ", { bold: true, align: AlignmentType.CENTER }),
    p("(Ký, ghi rõ họ tên)", { italic: true, align: AlignmentType.CENTER }),
    ...blanks(8),
    p(booking.requester_name ?? DOC_DOTS, { bold: true, align: AlignmentType.CENTER }),
  ]});

  const approverCell = new TableCell({ width: { size: 3000, type: WidthType.DXA }, borders: noBorder, children: [
    p("LÃNH ĐẠO PHÊ DUYỆT", { bold: true, align: AlignmentType.CENTER }),
    p("(Ký, ghi rõ họ tên)", { italic: true, align: AlignmentType.CENTER }),
    ...blanks(8),
    p(approver.name, { bold: true, align: AlignmentType.CENTER }),
  ]});

  const signCols = showDeptMgr ? [3000, 3000, 3000] : [4500, 4500];
  const signCells = showDeptMgr ? [deptMgrCell, requesterCell, approverCell] : [requesterCell, approverCell];
  const signTable = new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: signCols,
    borders: { top: noBorder.top, bottom: noBorder.bottom, left: noBorder.left, right: noBorder.right, insideHorizontal: noBorder.top, insideVertical: noBorder.left },
    rows: [new TableRow({ children: signCells })],
  });

  const doc = new Document({
    styles: { default: { document: { run: { font: TNR, size: 26 } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.PORTRAIT }, margin: { top: 1134, right: 1020, bottom: 1134, left: 1134 } } },
      children: [
        headerTable,
        p(""),
        p("GIẤY ĐỀ NGHỊ SỬ DỤNG XE", { bold: true, align: AlignmentType.CENTER, size: 32 }),
        p(`Mã: ${booking.request_code ?? booking.tracking_code}`, { italic: true, align: AlignmentType.CENTER, size: 22 }),
        p(""),
        line("Kính gửi: ", "Ban Giám đốc VietinBank Chi nhánh Bắc Hưng Yên"),
        line("Tôi tên là: ", booking.requester_name ?? DOC_DOTS),
        line("Đơn vị phòng/ban: ", deptName),
        line("Chức vụ: ", booking.position ?? DOC_DOTS),
        p("Đề nghị Ban Giám đốc xem xét, bố trí xe ô tô để phục vụ công tác với các nội dung sau:"),
        line("- Số lượng xe ô tô đề nghị: ", `01 xe (${vehicleSummary(vehicle)})`),
        line("- Loại chuyến đi: ", scopeLabel),
        line("- Lý do công tác: ", booking.purpose ?? DOC_DOTS),
        line("- Nơi đến công tác: ", booking.destination ?? DOC_DOTS),
        line("- Địa điểm đón: ", booking.pickup_location ?? DOC_DOTS),
        line("- Thời gian đi: ", formatVNDateTime(booking.start_time)),
        line("- Thời gian về: ", formatVNDateTime(booking.end_time)),
        line("- Số người sử dụng xe: ", String(booking.passengers ?? 0)),
        p(""),
        p("Danh sách người sử dụng xe:", { bold: true }),
        passengerTable,
        p(""),
        p(dateLine, { italic: true, align: AlignmentType.RIGHT }),
        p(""),
        signTable,
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `Giay-de-nghi-su-dung-xe-${booking.request_code ?? booking.tracking_code}.docx`);
}
