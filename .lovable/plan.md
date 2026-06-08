
# Kế hoạch xây dựng: Web Đặt Xe Công Vụ VietinBank Bắc Hưng Yên

## 1. Phạm vi
Hệ thống nội bộ cho phép CBNV gửi yêu cầu đặt xe (không cần đăng nhập), TP Tổ chức Tổng hợp duyệt và phân xe/tài xế, tự động tạo sự kiện trên Google Calendar chung của chi nhánh, gửi email thông báo, có dashboard và báo cáo Excel/PDF.

## 2. Công nghệ
- Frontend: React + TypeScript (TanStack Start), Tailwind, shadcn/ui
- Backend: Lovable Cloud (Supabase) – DB, Auth (Google OAuth), RLS, server functions
- Email: Lovable Emails (cần cấu hình subdomain)
- Google Calendar API: Service Account / 1 tài khoản Google chung của chi nhánh, lưu refresh token trong Vault
- Export: ExcelJS (xlsx) + pdfmake/react-pdf cho PDF

## 3. Vai trò & phân quyền
- `requester` – ẩn danh, gửi form công khai (không login)
- `approver` – TP Tổ chức Tổng hợp (login Google, Admin gán)
- `driver` – Tài xế (login Google, Admin gán, xem lịch của mình)
- `admin` – Toàn quyền, quản lý users/xe/tài xế/cấu hình

Bảng `user_roles` + enum `app_role` + hàm `has_role()` SECURITY DEFINER (theo chuẩn).

## 4. Database (Supabase)
- `profiles` (id, full_name, email, phone, department, avatar_url) – auto-tạo khi login
- `user_roles` (user_id, role)
- `vehicles` (id, name, plate_number, seats, type, active)
- `drivers` (id, full_name, phone, email, license_no, active, user_id nullable nếu liên kết với account login)
- `booking_requests` – yêu cầu đặt xe (tất cả field theo đề bài + status enum: pending/approved/rejected/cancelled/completed, reject_reason, approved_by, approved_at, vehicle_id, driver_id, calendar_event_id)
- `vehicle_assignments` – view/materialized để truy vấn xung đột lịch theo (vehicle_id, driver_id, time range)
- `audit_log` – ghi nhận hành động duyệt/từ chối
- `app_config` – lưu Google Calendar ID, refresh token (Vault), cấu hình chung

Seed data:
- 7 xe mặc định theo đề bài
- 3 tài xế mẫu
- 1 admin (email do user cung cấp ở bước sau), 1 approver mẫu, 2 driver mẫu
- 5 booking mẫu ở các trạng thái khác nhau

## 5. Nghiệp vụ chính
### 5.1 Tạo yêu cầu (public)
- Trang `/dat-xe` – form không yêu cầu login
- Validate Zod (họ tên, SĐT VN, ngày về > ngày đi, số người >0…)
- Insert vào `booking_requests` qua server function dùng `supabaseAdmin` (RLS không cho anon insert trực tiếp để tránh spam → có thể thêm rate limit theo IP đơn giản)
- Gửi email thông báo tới tất cả approver
- Hiển thị mã tra cứu để người đặt theo dõi trạng thái tại `/tra-cuu/:code`

### 5.2 Duyệt yêu cầu (approver)
- Trang `/admin/requests` – danh sách + filter theo trạng thái/ngày
- Modal duyệt: chọn xe + tài xế
- Server function `approveBooking`:
  1. Kiểm tra trùng lịch xe: query bookings approved có overlap `[start, end]` cùng `vehicle_id`
  2. Kiểm tra trùng lịch tài xế: tương tự với `driver_id`
  3. Nếu trùng → trả về lỗi với danh sách booking xung đột
  4. Nếu OK → update status=approved, gọi Google Calendar API tạo event, lưu `calendar_event_id`, gửi email cho người đặt + tài xế
- Từ chối: nhập lý do, gửi email cho người đặt

### 5.3 Google Calendar Integration
- Setup 1 lần (admin): nhập Calendar ID + OAuth refresh token (lưu Supabase Vault qua secret)
- Server function dùng `googleapis` package, refresh access token mỗi lần gọi
- Tạo event theo format:
  - Title: `[XE CÔNG VỤ] - {Điểm đến}`
  - Description: chi tiết booking theo template
  - Attendees: email approver + driver
  - Start/End: ngày giờ đi/về
- Khi cancel/sửa → cập nhật/xóa event tương ứng

### 5.4 Trang Tài xế
- `/driver/schedule` – calendar view (FullCalendar/react-big-calendar) hiển thị các chuyến được phân
- Chi tiết chuyến: thông tin người đặt, điểm đón, điểm đến, SĐT

## 6. Dashboard `/admin/dashboard`
- 5 KPI cards: Chuyến hôm nay, tuần này, tháng này, Xe đang hoạt động, Yêu cầu chờ duyệt
- Calendar view tổng (FullCalendar) – tất cả chuyến đã duyệt
- Bảng yêu cầu chờ duyệt (top 10)

## 7. Báo cáo `/admin/reports`
- Bộ lọc: khoảng ngày, xe, tài xế, phòng ban, trạng thái
- Tab: theo ngày / tháng / xe / tài xế / phòng ban (chart Recharts + bảng)
- Nút **Xuất Excel** (exceljs, có format header VietinBank)
- Nút **Xuất PDF** (pdfmake với font Unicode tiếng Việt)

## 8. Quản trị (admin)
- `/admin/vehicles` CRUD xe
- `/admin/drivers` CRUD tài xế
- `/admin/users` gán role cho user đã login
- `/admin/settings` Google Calendar config + email config

## 9. UI/UX
- Tông màu VietinBank: xanh navy `#003E70` + đỏ `#E60012` + trắng, font Inter
- Layout: top nav cho public, sidebar cho admin/driver
- Responsive desktop + mobile (bottom nav cho mobile admin)
- Trang công khai: landing đơn giản giới thiệu + nút "Đặt xe ngay"

## 10. Email templates (Lovable Emails)
- `booking-submitted` → gửi approver
- `booking-approved` → gửi requester + driver (kèm thông tin xe/tài xế)
- `booking-rejected` → gửi requester (kèm lý do)
- `booking-reminder` (tùy chọn giai đoạn 2)

## 11. Kỹ thuật chi tiết
- File routing TanStack: `routes/index.tsx` (landing), `routes/dat-xe.tsx`, `routes/tra-cuu.$code.tsx`, `routes/auth.tsx`, `routes/_authenticated/admin/*`, `routes/_authenticated/driver/*`
- Server functions: `bookings.functions.ts`, `approval.functions.ts`, `calendar.functions.ts`, `reports.functions.ts`
- Google Calendar dùng `await import('googleapis')` trong handler để tránh leak
- Secrets cần thêm sau: `GOOGLE_CALENDAR_ID`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN`

## 12. Lộ trình triển khai
1. Bật Lovable Cloud + cấu hình Google OAuth provider
2. Tạo migration DB + seed data
3. Layout + design system VietinBank
4. Trang đặt xe công khai + tra cứu
5. Auth + role management + admin shell
6. Trang duyệt yêu cầu + logic kiểm tra trùng lịch
7. Email templates + gửi thông báo
8. Cấu hình email domain (yêu cầu user thiết lập)
9. Google Calendar integration (yêu cầu user cung cấp secrets)
10. Dashboard + Calendar view
11. Trang tài xế
12. Báo cáo + xuất Excel/PDF
13. QA, seed dữ liệu mẫu để demo

## 13. Cần user cung cấp sau khi bắt đầu build
- Email Gmail của admin đầu tiên (để seed role admin)
- Subdomain email (vd: `notify.vietinbank-bhy.vn`) – cho Lovable Emails
- Google Calendar ID + OAuth credentials cho tài khoản chung của chi nhánh (có thể bổ sung sau, hệ thống vẫn chạy được phần đặt/duyệt)

Bấm "Approve plan" để bắt đầu triển khai theo lộ trình trên.
