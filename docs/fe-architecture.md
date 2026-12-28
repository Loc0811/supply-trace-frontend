# Kiến trúc Frontend — `supply-trace-frontend`

## 1. Mục tiêu thiết kế

`supply-trace-frontend` sử dụng kiến trúc **Feature-based Modular** khớp trực tiếp với các phân hệ nghiệp vụ của `supply-trace-backend` (UUID, JWT session + Refresh rotation, RBAC động theo phạm vi Công ty/Workspace, Bundle nghiệp vụ, STOMP WebSocket, Presigned Object Storage và AI PDF bất đồng bộ).

### Nguồn thiết kế UI & quy tắc fallback

- **Figma Supply Trace V2** là nguồn thiết kế chính cho bố cục, bảng màu, typography và trạng thái tương tác. Đọc layout/token/component của đúng màn hình trên Figma trước khi triển khai.
- **Styling thống nhất bằng Tailwind CSS v4 inline trong `.tsx`:** Toàn dự án chỉ dùng **1 file CSS duy nhất là `src/index.css`** để khai báo `@import "tailwindcss"` và `@theme` token (giống cách làm của FE cũ); **không tạo file `.css` rời** trong từng feature. Hai frame Auth (`4005:1436`, `4005:1462`) viết trực tiếp bằng utility class Tailwind trong `features/auth/`, còn cập nhật `@theme` & App Shell thực hiện riêng ở `FE1-07` và `FE1-08` để giữ diff gọn.
- **Quy tắc fallback:** Nếu một màn hình nghiệp vụ ở FE2–FE6 chưa có frame Figma cụ thể, tái sử dụng nhất quán design token trong `src/index.css` và các component dùng chung trong `src/shared/components/` đã chốt ở FE1, đảm bảo responsive ở các mốc `320px / 768px / 1024px / 1440px`.

### Khác biệt cốt lõi so với bản cũ (`organic-traceability-frontend`)

| Khía cạnh | FE cũ (`organic-traceability-frontend`) | FE mới (`supply-trace-frontend`) |
|---|---|---|
| Tổ chức mã nguồn | Chia ngang theo tầng (`components/`, `hooks/`, `pages/`, `services/`, `types/`) | **Feature-based Modular** (`core/` + `shared/` + `features/<module>/`) |
| Định danh | `workspaceId` kiểu `number`, địa chỉ ví MetaMask | Toàn bộ thực thể dùng **UUID** (`string`) |
| Xác thực | 1 JWT + ví MetaMask (`web3`) | **Access JWT + Refresh Token rotation** có khóa single-flight chống `REFRESH_REUSE_DETECTED` |
| Phân quyền | 4 role tĩnh (`Supplier`, `Transporter`, `Distributor`, `Admin`) | Động theo `GET /api/v1/auth/me`: `company`, `bundles`, `workspaces`, `systemRoles` |
| Dữ liệu server | Fetch tay bằng `useEffect` | **TanStack Query v5** quản lý cache, phân trang 0-indexed (`PageResponse<T>`), invalidation |
| Thời gian thực | Không có | **STOMP over WebSocket (`/ws`)** gắn JWT lúc `CONNECT`, auto-reconnect + REST resync |
| Lưu trữ tệp | Không có presigned upload | Chuẩn 3 bước `presign-upload` → `PUT` trực tiếp MinIO/R2 → `verify` |
| Bản đồ & QR | Không có bản đồ GPS | **Leaflet + React-Leaflet v5** cho Live GPS Tracking & `html5-qrcode` cho quét QR |

---

## 2. Cấu trúc thư mục chuẩn

```text
supply-trace-frontend/
├── docs/                           # Bộ tài liệu đặc tả (chỉ cập nhật api-contracts.md khi BE thêm API)
├── src/
│   ├── app/                        # Entry app: providers.tsx, router.tsx, App.tsx
│   ├── core/                       # Hạ tầng dùng chung (không phụ thuộc nghiệp vụ từng màn)
│   │   ├── api/
│   │   │   ├── client.ts           # Axios instance + Bearer + single-flight Refresh + 429
│   │   │   ├── problem.ts          # Parser chuẩn RFC 7807 ProblemDetail -> ApiError
│   │   │   ├── idempotency.ts      # Sinh & gắn header Idempotency-Key
│   │   │   ├── tokens.ts           # Lưu trữ access/refresh token & sự kiện đồng bộ
│   │   │   └── upload.ts           # Helper 3 bước presign -> PUT -> verify & download-url
│   │   ├── auth/
│   │   │   ├── auth.types.ts       # Kiểu dữ liệu AuthDtos, CompanyActor, ActorContext
│   │   │   ├── auth.store.ts       # Zustand store lưu phiên & helper hasBundle/hasSystemRole
│   │   │   └── useBootstrapAuth.ts # Nạp GET /api/v1/auth/me khi khởi động app
│   │   ├── guards/
│   │   │   └── Guards.tsx          # AuthGuard, CompanyGuard, BundleGuard, SystemAdminGuard
│   │   ├── realtime/
│   │   │   ├── stompClient.ts      # Singleton STOMP /ws client + auto-resubscribe + onReconnect
│   │   │   └── useRealtimeSync.ts  # Nối /user/queue/notifications + invalidation TanStack Query
│   │   └── ui/
│   │       └── ui.store.ts         # Toast notifications toàn cục
│   ├── shared/
│   │   ├── components/             # LoadingSpinner, PageHeader, Pagination, ConfirmModal, StatusBadge, ToastContainer
│   │   ├── layout/                 # AppLayout, SidebarRail, NavigationDrawer, MobileDrawer, Navbar
│   │   ├── types/                  # common.ts (UUID, BundleCode, PageResponse, ProblemDetail)
│   │   └── utils/                  # format.ts (ngày giờ, tiền tệ VND, số lượng, dung lượng file)
│   └── features/                   # 13 phân hệ nghiệp vụ độc lập
│       ├── auth/                   # Đăng nhập, Đăng ký (+ Quên mật khẩu/Verify Email ở FE6)
│       ├── company/                # Onboarding Công ty, Hồ sơ, Bundles, Nhân sự & Company Roles
│       ├── workspaces/             # Danh sách/Tạo Workspace, Đối tác, Ceiling quyền, Workspace Roles
│       ├── catalog/                # Địa điểm/Kho, Units, Sản phẩm Supplier/Workspace, Product Mapping
│       ├── production/             # Activity Type Schema động (5 kiểu), Chu kỳ & Nhật ký SX
│       ├── certifications/         # Chứng nhận + Luồng AI PDF Anthropic + Thu hồi chứng nhận
│       ├── procurement/            # Đơn cung cấp, Đấu thầu nhà cung cấp, Chọn/Thu hồi
│       ├── batches/                # Chuẩn bị lô (5.1), Gắn chứng nhận, Công bố/Tạm ngừng QR (6.1A)
│       ├── transport/              # Đội xe, Gom chuyến đa workspace, 3 chế độ chọn vận tải, Live GPS Map
│       ├── receiving/              # Nhận hàng (đủ/thiếu/0kg), Upload POD, Sổ kho bất biến
│       ├── notifications/          # Hộp thông báo (REST resync + realtime push)
│       ├── trace/                  # Trang công khai /trace/:token (Hybrid 6.2) + Quét/Tải QR PNG
│       └── admin/                  # SYSTEM_ADMIN, Units, Audit Logs & DLT Replay (FE6)
```

---

## 3. Quy ước bên trong mỗi `src/features/<name>/`

```text
src/features/<name>/
├── api/            # Hàm gọi apiClient + TanStack Query hooks (useXxxQuery, useXxxMutation)
├── components/     # Modal, bảng, form cục bộ của feature
├── pages/          # Các trang gắn vào router.tsx
├── types.ts        # TypeScript interface khớp chính xác với DTO / SQL column từ BE
└── index.tsx       # Barrel export công khai cho router.tsx (không import chéo nội bộ giữa 2 feature)
```

### Quy tắc kỹ thuật bắt buộc

1. **Client HTTP tập trung:** Toàn bộ API cần đăng nhập đi qua `apiClient` (`@core/api/client`), không tạo `axios.create()` riêng trong từng feature để bảo toàn khóa single-flight refresh. Riêng **Public Trace** (`/api/v1/public/trace/**`) dùng client/request **không đính kèm Bearer và không trigger refresh** để token cũ trong `localStorage` không chặn khách xem QR.
2. **Idempotency chính xác:** Chỉ gắn `withIdempotencyKey(attemptKey)` cho đúng **14 endpoint có `@Idempotent`** liệt kê trong [api-contracts.md](api-contracts.md). Giữ nguyên `attemptKey` khi retry cùng payload; đổi payload hoặc bắt đầu lượt gửi mới phải tạo key mới.
3. **Upload & xem tệp MinIO/R2:** Luôn dùng `uploadCompanyFile(companyId, file)` và `getCompanyFileDownloadUrl(companyId, fileId)` tại `@core/api/upload`. Tuyệt đối không gắn `Authorization: Bearer` vào request `PUT` lên presigned URL và không coi URL S3 là public vĩnh viễn.
4. **Phân trang 0-indexed & cô lập cache:** Spring `Pageable` bắt đầu từ `page=0`. Mọi TanStack Query key phải gắn rõ phạm vi (`companyId`, `workspaceId`, `tripId`, `scope`) và gọi `queryClient.clear()` khi đăng xuất hoặc đổi tài khoản để không bao giờ lộ dữ liệu tài khoản cũ.
5. **Realtime STOMP + REST Resync:** Mọi màn hình nghe STOMP (AI PDF, Live GPS Map, Hộp thông báo) phải tải trạng thái ban đầu qua REST khi mount, đăng ký `stompManager.onReconnect(...)` để đồng bộ lại sau rớt mạng, và cleanup listener khi unmount/đổi ngữ cảnh. Khi nhận `STOP_TRACKING_ENDED` trên kênh workspace, phải dừng hiển thị trạng thái live ngay.
6. **Xử lý lỗi chuẩn RFC 7807:** Mọi lỗi từ `apiClient` đều chuẩn hóa thành `ApiError` (`status`, `detail`, `fieldErrors`, `correlationId`, `retryAfterSeconds`). Gắn `fieldErrors` trực tiếp vào form (`setError`) khi `400`; hiển thị thông báo rõ ràng và không giữ trạng thái optimistic sai khi gặp `403`, `409`, `422`, `429`.
7. **Quyền authoritative thuộc về BE:** `BundleGuard` và ẩn/hiện menu chỉ hỗ trợ trải nghiệm điều hướng, không thay thế kiểm tra quyền phía BE. Luôn xử lý lịch sự khi BE trả `403`.
