import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { getBookingDocument, logDocumentAction } from "@/lib/bookings.functions";
import {
  finalApproverFor,
  tripScopeLabel,
  formatVNDateTime,
  vehicleSummary,
  DOC_DOTS,
} from "@/lib/vehicle-request-doc";
import { Printer, FileDown, FileText, X, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/document/$code")({
  head: () => ({ meta: [{ title: "Giấy đề nghị sử dụng xe - VietinBank BHY" }] }),
  component: DocumentPage,
});

function DocumentPage() {
  const { code } = Route.useParams();
  const fn = useServerFn(getBookingDocument);
  const logFn = useServerFn(logDocumentAction);

  const { data, isLoading } = useQuery({
    queryKey: ["doc", code],
    queryFn: () => fn({ data: { code } }),
  });

  const booking = data?.booking as any;
  const passengers = (data?.passengers ?? []) as Array<{
    full_name: string; position: string | null; phone: string | null;
  }>;
  const showDeptMgr = (data as { showDeptMgr?: boolean } | undefined)?.showDeptMgr ?? true;

  useEffect(() => {
    if (booking?.id) {
      logFn({ data: { booking_id: booking.id, action: "view_vehicle_request_document" } }).catch(() => {});
    }
  }, [booking?.id, logFn]);

  // Auto-trigger action from ?action=print|word|pdf (used by post-submit success card).
  // Triggers a synthetic click on the matching toolbar button once it's rendered.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!booking?.id) return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    if (!action) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("action");
    window.history.replaceState({}, "", url.toString());
    const t = setTimeout(() => {
      const btn = document.querySelector<HTMLButtonElement>(`[data-doc-action="${action}"]`);
      btn?.click();
    }, 500);
    return () => clearTimeout(t);
  }, [booking?.id]);




  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Đang tải...
      </div>
    );
  }
  if (!booking) {
    return (
      <div className="flex min-h-screen items-center justify-center text-destructive">
        Không tìm thấy yêu cầu với mã {code}.
      </div>
    );
  }

  const vehicle = booking.vehicle ?? booking.requested_vehicle ?? null;
  const deptName = booking.departments?.name ?? booking.department ?? DOC_DOTS;
  const scope = booking.trip_scope as "in_province" | "out_province" | null;
  const approver = finalApproverFor(scope);
  const today = new Date();

  const handlePrint = async () => {
    if (booking.id) await logFn({ data: { booking_id: booking.id, action: "print_vehicle_request_document" } }).catch(() => {});
    window.print();
  };

  const handleWord = async () => {
    try {
      if (booking.id) await logFn({ data: { booking_id: booking.id, action: "download_vehicle_request_word" } }).catch(() => {});
      const { generateWord } = await import("@/lib/vehicle-request-word");
      await generateWord({
        booking,
        passengers,
        vehicle,
        deptName,
        approver,
        scopeLabel: tripScopeLabel(scope),
        showDeptMgr,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Lỗi xuất Word");
    }
  };

  const handlePdf = async () => {
    if (booking.id) await logFn({ data: { booking_id: booking.id, action: "download_vehicle_request_pdf" } }).catch(() => {});
    toast.info("Hộp thoại in sẽ mở. Chọn 'Lưu thành PDF' để tải file PDF.");
    window.print();
  };

  // Auto-trigger action from ?action=print|word|pdf (used by post-submit success card)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    if (!action) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("action");
    window.history.replaceState({}, "", url.toString());
    const t = setTimeout(() => {
      if (action === "print" || action === "pdf") handlePrint();
      else if (action === "word") handleWord();
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fileBase = `Giay-de-nghi-su-dung-xe-${booking.request_code ?? booking.tracking_code}`;

  return (
    <div className="min-h-screen bg-muted/30 py-6 print:bg-white print:py-0">
      {/* Top action bar — hidden on print */}
      <div className="container mx-auto mb-4 flex flex-wrap items-center justify-end gap-2 px-4 print:hidden">
        <Button variant="default" onClick={handlePrint}><Printer className="mr-2 h-4 w-4" /> In</Button>
        <Button variant="outline" onClick={handleWord}><FileText className="mr-2 h-4 w-4" /> Tải Word</Button>
        <Button variant="outline" onClick={handlePdf}><FileDown className="mr-2 h-4 w-4" /> Tải PDF</Button>
        <Button variant="ghost" onClick={() => window.history.back()}><X className="mr-2 h-4 w-4" /> Đóng</Button>
      </div>

      {/* Hidden filename hint (browsers ignore for window.print) */}
      <div className="hidden print:hidden">{fileBase}</div>

      <div className="doc-page mx-auto bg-white text-black shadow-lg print:shadow-none">
        {/* Header table */}
        <table className="w-full doc-header">
          <tbody>
            <tr>
              <td className="text-center align-top w-1/2 doc-h-left">
                <div className="font-bold uppercase">Ngân hàng TMCP Công thương Việt Nam</div>
                <div className="font-bold uppercase">Chi nhánh Bắc Hưng Yên</div>
                <div className="doc-underline" />
              </td>
              <td className="text-center align-top w-1/2">
                <div className="font-bold uppercase">Cộng hoà xã hội chủ nghĩa Việt Nam</div>
                <div className="italic font-semibold">Độc lập - Tự do - Hạnh phúc</div>
                <div className="doc-underline" />
              </td>
            </tr>
          </tbody>
        </table>

        <h1 className="mt-8 text-center text-2xl font-bold uppercase">Giấy đề nghị sử dụng xe</h1>
        <p className="mt-1 text-center text-sm italic">Mã: {booking.request_code ?? booking.tracking_code}</p>

        <div className="mt-6 space-y-2 text-justify leading-relaxed">
          <p>Kính gửi: <b>Ban Giám đốc VietinBank Chi nhánh Bắc Hưng Yên</b></p>
          <p>Tôi tên là: <b>{booking.requester_name ?? DOC_DOTS}</b></p>
          <p>Đơn vị phòng/ban: <b>{deptName}</b></p>
          <p>Chức vụ: <b>{booking.position ?? DOC_DOTS}</b></p>
          <p>
            Đề nghị Ban Giám đốc xem xét, bố trí xe ô tô để phục vụ công tác với các nội dung sau:
          </p>
          <p>- Số lượng xe ô tô đề nghị: <b>01 xe</b> ({vehicleSummary(vehicle)})</p>
          <p>- Loại chuyến đi: <b>{tripScopeLabel(scope)}</b></p>
          <p>- Lý do công tác: <b>{booking.purpose ?? DOC_DOTS}</b></p>
          <p>- Nơi đến công tác: <b>{booking.destination ?? DOC_DOTS}</b></p>
          <p>- Địa điểm đón: <b>{booking.pickup_location ?? DOC_DOTS}</b></p>
          <p>- Thời gian đi: <b>{formatVNDateTime(booking.start_time)}</b></p>
          <p>- Thời gian về: <b>{formatVNDateTime(booking.end_time)}</b></p>
          <p>- Số người sử dụng xe: <b>{booking.passengers ?? 0}</b></p>
        </div>

        <div className="mt-3">
          <p className="font-semibold">Danh sách người sử dụng xe:</p>
          <table className="mt-2 w-full doc-table">
            <thead>
              <tr>
                <th className="w-12">STT</th>
                <th>Ông/Bà</th>
                <th>Chức vụ</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const list = [...passengers];
                while (list.length < 3) list.push({ full_name: "", position: "", phone: "" });
                return list.map((p, i) => (
                  <tr key={i}>
                    <td className="text-center">{i + 1}</td>
                    <td>{p.full_name || DOC_DOTS}</td>
                    <td>{p.position || DOC_DOTS}</td>
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>

        <p className="mt-6 text-right italic">
          Hưng Yên, ngày {String(today.getDate()).padStart(2, "0")} tháng {String(today.getMonth() + 1).padStart(2, "0")} năm {today.getFullYear()}
        </p>

        <table className="mt-6 w-full doc-sign">
          <tbody>
            <tr>
              {showDeptMgr && (
                <td className="text-center align-top">
                  <div className="font-bold uppercase">Xác nhận Trưởng</div>
                  <div className="font-bold uppercase">Phòng/Ban quản lý</div>
                  <div className="italic mt-1">(Ký, ghi rõ họ tên)</div>
                  <div className="h-40" />
                </td>
              )}
              <td className="text-center align-top">
                <div className="font-bold uppercase">Người đề nghị</div>
                <div className="italic mt-1">(Ký, ghi rõ họ tên)</div>
                <div className="h-40" />
                <div className="font-bold">{booking.requester_name ?? DOC_DOTS}</div>
              </td>
              <td className="text-center align-top">
                <div className="font-bold uppercase">Lãnh đạo phê duyệt</div>
                <div className="italic mt-1">(Ký, ghi rõ họ tên)</div>
                <div className="h-40" />
                <div className="font-bold">{approver.name}</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <style>{`
        .doc-page {
          font-family: 'Times New Roman', Times, serif;
          font-size: 13pt;
          width: 210mm;
          min-height: 297mm;
          padding: 20mm 18mm;
          box-sizing: border-box;
        }
        .doc-header td { padding: 0 6px; }
        .doc-underline {
          width: 60%; height: 0; border-top: 1px solid #000; margin: 6px auto 0;
        }
        .doc-table { border-collapse: collapse; }
        .doc-table th, .doc-table td {
          border: 1px solid #000; padding: 6px 8px; vertical-align: top;
        }
        .doc-table th { background: #f3f4f6; }
        .doc-sign td { padding: 4px; }
        @media print {
          @page { size: A4 portrait; margin: 0; }
          body { background: white !important; }
          .doc-page { box-shadow: none !important; margin: 0; }
        }
      `}</style>
    </div>
  );
}
