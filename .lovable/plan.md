
# Kế hoạch hoàn thiện hệ thống đặt xe VietinBank Bắc Hưng Yên

Phạm vi rất rộng — tôi chia thành **6 phase** để bạn duyệt từng phần. Sau mỗi phase tôi sẽ chạy build/kiểm thử rồi tiếp tục.

---

## Phase 1 — Chuẩn hóa quy trình 2 cấp + chống trùng lịch (Backend + DB)

**Database (1 migration):**
- Thêm cột `tentatively_assigned_at`, `assigned_by` vào `booking_requests` (nếu chưa có).
- Thêm trạng thái chuẩn: `pending_level_1`, `pending_level_2`, `approved_final`, `rejected_level_1`, `rejected_level_2`, `cancelled`. Giữ tương thích status cũ.
- Tạo bảng `notifications` (id, recipient_user_id, recipient_role, booking_id, title, message, notification_type, is_read, read_at, created_at) + GRANT + RLS (lái xe chỉ đọc thông báo của mình; admin/super_admin xem hết).
- Function `check_vehicle_conflict(vehicle_id, start, end, exclude_booking_id)` và `check_driver_conflict(...)` — coi cả booking `approved_final` lẫn `pending_level_2` là chiếm chỗ (tạm giữ).

**Server functions (`src/lib/bookings.functions.ts`):**
- `assignByLevel1({ booking_id, vehicle_id, driver_id, note })`:
  - Yêu cầu role `approver_level_1` (hoặc admin).
  - Kiểm tra trùng xe + trùng lái xe → trả lỗi rõ ràng nếu trùng.
  - Set `status = pending_level_2`, lưu `vehicle_id`, `driver_id`, `assigned_by = userId`, `tentatively_assigned_at = now()`.
  - **KHÔNG** gửi thông báo cho lái xe ở bước này.
- `approveByLevel2({ booking_id })`:
  - Yêu cầu role `approver_level_2` (hoặc admin).
  - Set `status = approved_final`, `approved_at`, `approved_by`.
  - Gọi `notifyDriverAssigned(booking_id)` → tạo row trong `notifications` + gửi email nếu lái xe có email.
- `rejectByLevel2({ booking_id, reason })`:
  - Set `status = rejected_level_2`, **giải phóng** vehicle_id/driver_id (set NULL) hoặc giữ lại nhưng đánh dấu released — chọn cách giữ lại để có lịch sử, nhưng `check_*_conflict` bỏ qua các booking rejected/cancelled.
- `reassignDriver({ booking_id, new_driver_id })` (sau khi đã duyệt): gửi 2 thông báo — hủy cho lái xe cũ + giao mới cho lái xe mới.

**Bỏ logic gửi thông báo lái xe ở bước assign cấp 1** (nếu hiện đang có).

---

## Phase 2 — UI phê duyệt 2 cấp (`src/routes/admin.approvals.tsx`)

- Tab/filter theo role:
  - `approver_level_1`: chỉ thấy bookings `pending_level_1`. Form phân công: Select xe + Select lái xe (load từ `vehicles`/`drivers` đang active, hiển thị cảnh báo realtime nếu trùng), ô ghi chú, nút **"Chuyển lãnh đạo phê duyệt"**, nút **"Từ chối cấp 1"**.
  - `approver_level_2`: chỉ thấy bookings `pending_level_2`. Hiển thị read-only: thông tin đề nghị + xe đã phân + lái xe đã phân + ghi chú cấp 1. Chỉ 2 nút: **"Phê duyệt"** / **"Từ chối"**. Ẩn hoàn toàn select xe/lái xe.
  - Admin/super_admin: thấy cả 2 tab.
- Validate trùng lịch ở client trước khi submit + server vẫn check lại.

---

## Phase 3 — Thông báo cho lái xe + giao diện lái xe

- `src/routes/driver.schedule.tsx`: bổ sung tab "Hôm nay", "Sắp tới", "Tuần này", "Tháng này". Click chuyến → modal/route chi tiết với đầy đủ thông tin người đề nghị, SĐT, giờ, điểm, mục đích, số người, xe, ghi chú.
- Thêm icon chuông (Bell) ở header của lái xe + dropdown danh sách thông báo chưa đọc + badge số lượng. Nút "Đánh dấu đã đọc".
- Server fns: `listMyNotifications`, `markNotificationRead`, `countUnreadNotifications`.

---

## Phase 4 — Email cho lái xe (sau khi cấp 2 duyệt)

- Dùng hạ tầng Lovable Email (cần `setup_email_infra` + `scaffold_transactional_email` nếu chưa có).
- Template `driver-assignment.tsx` tiếng Việt chuyên nghiệp, định dạng giờ Asia/Ho_Chi_Minh.
- Trigger trong `approveByLevel2` và `reassignDriver`: chỉ gửi nếu `drivers.email` không rỗng.
- Idempotency key: `driver-assign-{booking_id}-{driver_id}-{version}`.

> Nếu bạn chưa cấu hình email domain, tôi sẽ mở dialog setup ở đầu phase này.

---

## Phase 5 — Giấy đề nghị sử dụng xe

- Đảm bảo hiển thị: xe được phân (`booking.vehicle_id`), lái xe được phân (`booking.driver_id`), không hiển thị tên cấp 1 ở ô "Lãnh đạo phê duyệt".
- Lãnh đạo phê duyệt cuối: theo `trip_scope` (nội tỉnh = Nguyễn Đức Thái Hoàng PGĐ, ngoại tỉnh = Trần Đức Anh GĐCN) — đã có sẵn `finalApproverFor()`, rà soát chỉ hiển thị **chức danh** (đã bỏ tên ở turn trước).
- Tất cả giờ dùng `formatVietnamDateTime` (đã chuẩn hóa ở turn trước) — rà soát Word/PDF export.

---

## Phase 6 — Rà soát phân quyền + nhãn tiếng Việt

- Sidebar/menu ẩn đúng theo role (đã làm phần lớn, rà soát nốt).
- Chuẩn hóa nhãn nút theo danh sách bạn liệt kê.
- Chuẩn hóa `STATUS_LABEL` hiển thị đúng tiếng Việt ở mọi nơi.

---

## Kỹ thuật

- DB: 1 migration cho Phase 1 (bảng `notifications`, cột mới, functions chống trùng).
- Email: dùng React Email + queue có sẵn của Lovable Cloud.
- Giữ nguyên dữ liệu cũ. Map status cũ → mới trong UI label, không UPDATE dữ liệu.
- Múi giờ: tiếp tục dùng `formatVietnamDateTime` cho mọi nơi hiển thị/in/email.

---

## Bạn xác nhận giúp:

1. **Bắt đầu từ Phase 1** (DB + backend quy trình + chống trùng) — đúng không?
2. **Email lái xe** (Phase 4): bạn đã có email domain Lovable Email chưa, hay tôi mở dialog setup khi tới phase đó?
3. **Reassign lái xe sau khi đã duyệt**: cho phép cấp 1 đổi, hay phải cấp 2 đổi?

Nếu OK, tôi bắt đầu Phase 1 ngay.
