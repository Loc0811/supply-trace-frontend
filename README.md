# Supply Trace Frontend

Giao diện Web Responsive cho hệ thống chuỗi cung ứng và truy xuất nguồn gốc nông sản/thực phẩm, kết nối trực tiếp với `supply-trace-backend` qua REST API, Presigned Object Storage và WebSocket STOMP.

## Tính năng chính (Features)

- Xác thực email/mật khẩu với JWT access token, refresh token rotation (single-flight) và đăng xuất theo phiên hoặc mọi thiết bị.
- Onboarding doanh nghiệp (tạo công ty hoặc gửi yêu cầu gia nhập), quản lý hồ sơ, nhân sự, gói chức năng (`SUPPLY`, `TRANSPORT`, `DISTRIBUTION`) và vai trò động theo công ty.
- Không gian cộng tác đa Workspace (chuyển đổi theo UUID), quản lý đối tác, trần quyền (permission ceiling), nhân sự và vai trò nội bộ Workspace.
- Quản lý danh mục sản phẩm Supplier/Workspace, ánh xạ sản phẩm, địa điểm/kho bãi, đơn vị tính, chu kỳ sản xuất và nhật ký sản xuất theo schema động.
- Quản lý chứng nhận chất lượng với luồng upload PDF trực tiếp lên MinIO/R2 và gợi ý bóc tách dữ liệu tự động từ AI.
- Đặt đơn cung cấp (`DIRECT` / `BIDDING`), đấu thầu kín nhiều vòng, trao thầu/thu hồi và chuẩn bị lô hàng.
- Điều phối vận tải (đội xe, gom lô đa workspace, 3 chế độ `INTERNAL` / `DIRECT` / `BIDDING`, phân công tài xế), theo dõi GPS realtime trên bản đồ Leaflet theo phạm vi quyền, xác nhận nhận hàng kèm ảnh POD và sổ nhập kho bất biến.
- Công bố mã QR truy xuất nguồn gốc công khai (`/trace/:token`), quét/tải QR PNG và hộp thông báo đồng bộ realtime qua STOMP WebSocket.

## Công nghệ sử dụng (Tech Stack)

| Nhóm | Công nghệ |
|---|---|
| Ngôn ngữ và build | TypeScript 5.8, Vite 6 |
| Giao diện | React 19, Tailwind CSS v4, Lucide Icons, Motion |
| Điều hướng và trạng thái | React Router 7, TanStack Query v5, Zustand |
| Biểu mẫu và xác thực dữ liệu | React Hook Form, Zod |
| Kết nối API và Realtime | Axios (Bearer + Refresh single-flight), `@stomp/stompjs` |
| Bản đồ và mã QR | Leaflet, React-Leaflet v5, `html5-qrcode` |

## Yêu cầu hệ thống (Prerequisites)

- Node.js **20+** (khuyến nghị Node 22 LTS) và npm **10+**; kiểm tra bằng `node -v` và `npm -v`.
- Git để quản lý nhánh và mã nguồn.
- `supply-trace-backend` đang chạy (mặc định tại `http://localhost:8080`) cùng hạ tầng Docker (PostgreSQL, Redis, Kafka, MinIO).
- Cổng mặc định `5173` còn trống.

## Hướng dẫn cài đặt (Installation)

### 1. Di chuyển vào thư mục dự án

```powershell
cd supply-trace-frontend
```

### 2. Tạo cấu hình local

```powershell
# Chỉ sao chép nếu chưa có .env, tránh ghi đè cấu hình đang dùng.
if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
```

`.env` được Git bỏ qua; không đưa token, mật khẩu hoặc cấu hình nhạy cảm vào README, mã nguồn hoặc commit.

### 3. Cài đặt dependency

```powershell
npm install
```

## Cấu hình môi trường (Environment Variables)

Ứng dụng đọc biến môi trường tiền tố `VITE_` từ `.env`. Bắt đầu từ [.env.example](.env.example).

| Biến | Bắt buộc | Ý nghĩa / mặc định |
|---|---|---|
| `VITE_DEV_PROXY_TARGET` | Không | Địa chỉ backend cho Vite dev proxy (`/api` và `/ws`); mặc định `http://localhost:8080`. |
| `VITE_API_BASE_URL` | Không | Origin backend khi gọi trực tiếp không qua proxy (ví dụ `http://192.168.1.10:8080`, **không** nối `/api/v1`); để rỗng khi dùng proxy local. |
| `VITE_WS_URL` | Không | URL WebSocket STOMP khi kết nối trực tiếp (ví dụ `ws://192.168.1.10:8080/ws`); để rỗng khi dùng proxy local. |
| `VITE_APP_NAME` | Không | Tên hiển thị trên thanh điều hướng; mặc định `SupplyTrace`. |

### Lưu ý khi mở demo qua mạng LAN hoặc tách origin

- Phía **backend** (`.env` của `supply-trace-backend`):
  - Bổ sung origin FE vào cả `APP_CORS_ALLOWED_ORIGINS` và `APP_WS_ALLOWED_ORIGINS` (ví dụ `http://localhost:5173` hoặc `http://<LAN_IP>:5173`).
  - Đặt `APP_PUBLIC_TRACE_BASE_URL=http://<FE_HOST>:5173/trace/` để ảnh QR PNG mở thẳng trang truy xuất nguồn gốc của FE.
- Phía **frontend**: cấu hình `VITE_API_BASE_URL` và `VITE_WS_URL` trỏ tới địa chỉ LAN của backend nếu truy cập từ điện thoại.

## Cách sử dụng (Usage)

### 1. Chạy môi trường phát triển

```powershell
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`. Vite tự proxy `/api` và `/ws` (có WebSocket upgrade) sang `VITE_DEV_PROXY_TARGET`.

### 2. Kiểm tra kiểu và đóng gói production

```powershell
npm run lint
npm run build
```

- `npm run lint`: kiểm tra kiểu TypeScript (`tsc --noEmit`).
- `npm run build`: kiểm tra kiểu và xuất bản đóng gói vào thư mục `dist/`.

### 3. Xem trước bản build production

```powershell
npm run preview
```

### 4. Dừng ứng dụng

Nhấn `Ctrl+C` tại terminal đang chạy Vite.

## Tài liệu triển khai

Kiến trúc mã nguồn, quy trình nhánh/commit GitHub, bảng contract API đầy đủ và kế hoạch chi tiết từng sprint nằm tại [docs/README.md](docs/README.md).
