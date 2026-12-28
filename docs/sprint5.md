# FE Sprint 5 — Công bố QR Công khai & Hộp Thông báo Realtime

## 1. Mục tiêu

Hoàn thiện trải nghiệm truy xuất nguồn gốc đầu cuối: công bố/quản lý mã QR từ Workspace nhận hàng (`6.1A`), trang truy xuất công khai không cần đăng nhập theo mô hình Hybrid Snapshot (`6.2`), quét/tải QR trên điện thoại và hộp thông báo đồng bộ realtime qua STOMP.

- **Phụ thuộc:** FE Sprint 4; BE Sprint 5 (`trace`, `realtime`).
- **Nhánh thực hiện:** `feat/fe-sprint-5` (commit tuần tự từng task trực tiếp trên nhánh này, xong sprint merge `--no-ff` vào `main`).
- **Tài liệu tham chiếu:** [Contract API — Mục 4.6 & 5](api-contracts.md#46-public-trace--notifications-fe-sprint-5).

## 2. Thứ tự task và commit (trên nhánh `feat/fe-sprint-5`)

| Task | Chức năng | Phụ thuộc | Commit đề xuất |
|---|---|---|---|
| [FE5-01](#fe5-01) | Quản lý công bố QR cho lô đã nhận | FE4-14 | `feat(trace): công bố làm mới và tạm ngừng mã QR lô hàng` |
| [FE5-02](#fe5-02) | Trang truy xuất nguồn gốc công khai (`/trace/:token`) | FE5-01 | `feat(trace): hiển thị trang truy xuất nguồn gốc công khai` |
| [FE5-03](#fe5-03) | Quét camera QR & Tải ảnh QR PNG | FE5-02 | `feat(trace): tích hợp quét mã QR và tải ảnh PNG` |
| [FE5-04](#fe5-04) | Hộp thông báo & Đánh dấu đã đọc (REST) | FE1-20 | `feat(notifications): hiển thị danh sách và đánh dấu thông báo đã đọc` |
| [FE5-05](#fe5-05) | Đồng bộ thông báo realtime & REST resync | FE5-04, FE4-12 | `feat(realtime): đồng bộ thông báo realtime và resync khi kết nối lại` |

## 3. Chi tiết từng task

<a id="fe5-01"></a>

### FE5-01 — Quản lý công bố QR cho lô đã nhận

- **Phụ thuộc:** FE4-14.
- **API sử dụng:** `GET /api/v1/workspaces/{workspaceId}/batches`, `GET/POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication` (**`POST` có `@Idempotent`**), `POST .../suspend`, `POST .../resume`, `GET /api/v1/public/trace/{token}/qr`.
- **Phạm vi file:** `features/batches/api/tracePublication.api.ts`, `features/batches/components/TracePublicationPanel.tsx`, `features/batches/pages/WorkspaceTracePublicationsPage.tsx`, `features/batches/types.ts`, `features/batches/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Chỉ cho phép công bố các lô có `status = RECEIVED` (chặn/giải thích rõ với lô `REJECTED_ON_DELIVERY`).
  - Hỗ trợ công bố mới / làm mới revision (`Idempotency-Key`), tạm ngừng (`suspend`), mở lại (`resume`), sao chép `publicUrl`, xem trước và tải ảnh QR PNG 360×360.
- **Ranh giới commit:** Không tự sinh token QR ở phía FE.

<a id="fe5-02"></a>

### FE5-02 — Trang truy xuất nguồn gốc công khai (`/trace/:token`)

- **Phụ thuộc:** FE5-01.
- **API sử dụng:** `GET /api/v1/public/trace/{token}` (request công khai **không đính kèm Bearer và không trigger refresh**).
- **Phạm vi file:** `features/trace/types.ts`, `features/trace/api/publicTrace.api.ts`, `features/trace/components/TraceSections.tsx`, `features/trace/pages/PublicTracePage.tsx`, `features/trace/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Giao diện tối ưu cho cả điện thoại và desktop, mở được cả khi chưa đăng nhập hoặc khi trình duyệt đang lưu JWT hết hạn.
  - Hiển thị đầy đủ dữ liệu `PublicView`: tên mới nhất hiện tại (`names` — `6.2`), thông tin sản phẩm & thông số kỹ thuật, chu kỳ & timeline nhật ký sản xuất đã duyệt, chứng nhận lô & chứng nhận công ty (phân biệt rõ badge Còn hạn / Hết hạn lịch sử / **Đã thu hồi** theo `revokedNow`), hành trình tỉnh/thành đã đi qua (`transportation`) và thông tin nhận hàng (`receipt`).
  - Hiển thị trang thông báo rõ ràng khi BE trả `404` (mã không tồn tại hoặc đang tạm ngừng).
- **Ranh giới commit:** Chỉ hiển thị đúng trường trong allowlist `PublicView`, không gọi endpoint private.

<a id="fe5-03"></a>

### FE5-03 — Quét camera QR & Tải ảnh QR PNG

- **Phụ thuộc:** FE5-02.
- **API sử dụng:** `GET /api/v1/public/trace/{token}/qr`.
- **Phạm vi file:** `features/trace/components/QrScanner.tsx`, `features/trace/pages/PublicTracePage.tsx`, `features/batches/components/TracePublicationPanel.tsx`, `shared/layout/Navbar.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Tích hợp `html5-qrcode`: chỉ xin quyền camera khi người dùng chủ động mở scanner, giải phóng hoàn toàn camera tracks khi đóng modal/rời trang.
  - Có ô nhập token/URL dự phòng khi thiết bị không có camera hoặc bị từ chối quyền; xác thực đúng mẫu token trước khi điều hướng `/trace/:token`.
- **Ranh giới commit:** Không tự động bật camera khi tải trang.

<a id="fe5-04"></a>

### FE5-04 — Hộp thông báo & Đánh dấu đã đọc (REST)

- **Phụ thuộc:** FE1-20.
- **API sử dụng:** `GET /api/v1/notifications?unreadOnly=false|true&page=0&size=20`, `POST /api/v1/notifications/{id}/read`, `POST /api/v1/notifications/read-all`.
- **Phạm vi file:** `features/notifications/types.ts`, `features/notifications/api/notifications.api.ts`, `features/notifications/components/NotificationList.tsx`, `features/notifications/pages/NotificationsPage.tsx`, `features/notifications/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Lọc tất cả / chưa đọc, phân trang 0-indexed, đánh dấu đã đọc từng mục hoặc toàn bộ, cập nhật đồng bộ badge số chưa đọc trên `Navbar`.
  - Ánh xạ `targetType` + `targetId` sang các route nội bộ hợp lệ (bỏ qua an toàn nếu loại target không xác định).
- **Ranh giới commit:** Không tự suy diễn endpoint unread-count riêng.

<a id="fe5-05"></a>

### FE5-05 — Đồng bộ thông báo realtime & REST resync

- **Phụ thuộc:** FE5-04, FE4-12.
- **API sử dụng:** STOMP `/user/queue/notifications` + `GET /api/v1/notifications`.
- **Phạm vi file:** `core/realtime/useRealtimeSync.ts`, `core/realtime/stompClient.ts`, `features/notifications/api/notifications.api.ts`, `shared/layout/Navbar.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Nhận `NOTIFICATION_CREATED` không nhân đôi toast/listener khi remount; invalidate danh sách thông báo và số chưa đọc tức thì.
  - Tự động REST resync khi STOMP reconnect và ngắt/dọn sạch hoàn toàn khi đổi tài khoản.
- **Ranh giới commit:** Không suy diễn thay đổi quyền chỉ từ payload notification.
