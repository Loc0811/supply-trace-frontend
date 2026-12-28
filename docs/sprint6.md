# FE Sprint 6 — Tính năng chờ BE Sprint 6 (Hardening & Quản trị Hệ thống)

## 1. Mục tiêu

Kết nối các chức năng bổ sung của BE Sprint 6 sau khi thợ BE hoàn thiện và cập nhật contract tương ứng vào [api-contracts.md](api-contracts.md): đặt lại mật khẩu, xác minh email, chuyển chủ sở hữu nội bộ công ty (`7.1`), quản trị hệ thống `SYSTEM_ADMIN` (công ty, người dùng, đơn vị tính, audit logs) và quản lý Dead-Letter Topics (`*.dlt`).

- **Phụ thuộc:** FE Sprint 1–5; từng task chỉ mở khi thợ BE đã bàn giao controller/DTO tương ứng trong [api-contracts.md](api-contracts.md).
- **Nhánh thực hiện:** `feat/fe-sprint-6` (commit tuần tự từng task trực tiếp trên nhánh này khi BE Sprint 6 sẵn sàng, xong sprint merge `--no-ff` vào `main`).
- **Tài liệu tham chiếu:** [Contract API — Mục 6](api-contracts.md#6-khoảng-trống--api-chờ-backend-bổ-sung-khu-vực-cập-nhật-dần).

## 2. Thứ tự task và commit (trên nhánh `feat/fe-sprint-6`)

| Task | Chức năng | Phụ thuộc | Commit đề xuất |
|---|---|---|---|
| [FE6-01](#fe6-01) | Quên mật khẩu & Đặt lại mật khẩu | FE1-06; BE `S6-03` | `feat(auth): hỗ trợ yêu cầu và xác nhận đặt lại mật khẩu` |
| [FE6-02](#fe6-02) | Xác minh địa chỉ email | FE6-01; BE `S6-03` | `feat(auth): hỗ trợ yêu cầu và xác minh email` |
| [FE6-03](#fe6-03) | Chuyển quyền sở hữu nội bộ công ty (`7.1`) | FE1-16; BE `S6-02` | `feat(company): chuyển quyền sở hữu cho nhân viên nội bộ` |
| [FE6-04](#fe6-04) | Quản trị `SYSTEM_ADMIN`, Units & Audit Logs | FE1-05; BE `S6-04` | `feat(admin): quản trị công ty tài khoản đơn vị và audit logs` |
| [FE6-05](#fe6-05) | Dead-Letter Topic Inspector & Replay (`*.dlt`) | FE6-04; BE `S6-06` | `feat(admin): xem và phát lại bản ghi lỗi dead-letter topic` |

## 3. Chi tiết từng task

<a id="fe6-01"></a>

### FE6-01 — Quên mật khẩu & Đặt lại mật khẩu

- **Phụ thuộc:** FE1-06; BE `S6-03` (`account_tokens`).
- **API sử dụng:** Theo contract BE `S6-03` đã cập nhật trong [api-contracts.md](api-contracts.md) (dự kiến `POST /api/v1/auth/password-reset/request` và `/confirm`).
- **Phạm vi file:** `features/auth/api/accountTokens.api.ts`, `features/auth/pages/PasswordResetPage.tsx`, `features/auth/auth.schema.ts`, `features/auth/index.tsx`, `app/router.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Màn yêu cầu luôn thông báo trung lập (không tiết lộ email có tồn tại hay không).
  - Màn xác nhận nhận token 1 lần, kiểm mật khẩu mới (`12–72` ký tự, `≤ 72 byte UTF-8`), xử lý rõ lỗi token hết hạn/đã dùng và điều hướng về `/login`.
- **Ranh giới commit:** Không log hoặc lưu token đặt lại mật khẩu vào storage lâu dài.

<a id="fe6-02"></a>

### FE6-02 — Xác minh địa chỉ email

- **Phụ thuộc:** FE6-01; BE `S6-03`.
- **API sử dụng:** Theo contract BE `S6-03` trong [api-contracts.md](api-contracts.md) (dự kiến `POST /api/v1/auth/verify-email/request` và `/confirm`).
- **Phạm vi file:** `features/auth/api/accountTokens.api.ts`, `features/auth/pages/VerifyEmailPage.tsx`, `features/auth/index.tsx`, `app/router.tsx`, `core/auth/auth.types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Cho phép gửi lại yêu cầu xác minh và xác nhận token từ link; làm mới `/auth/me` sau khi xác nhận thành công.
- **Ranh giới commit:** Không tự khóa đăng nhập nếu BE không bắt buộc.

<a id="fe6-03"></a>

### FE6-03 — Chuyển quyền sở hữu nội bộ công ty (`7.1`)

- **Phụ thuộc:** FE1-16; BE `S6-02` (`ownership_transfer_requests`).
- **API sử dụng:** Theo contract BE `S6-02` trong [api-contracts.md](api-contracts.md) (tạo yêu cầu, hủy, chấp nhận/từ chối chuyển sở hữu).
- **Phạm vi file:** `features/company/api/ownership.api.ts`, `features/company/components/OwnershipTransferPanel.tsx`, `features/company/pages/CompanyProfilePage.tsx`, `features/company/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Chủ sở hữu hiện tại chọn nhân viên đang `ACTIVE` cùng công ty để gửi yêu cầu hoặc hủy yêu cầu `PENDING`.
  - Người được chỉ định chấp nhận/từ chối trong hạn; sau khi chấp nhận thì tải lại `/auth/me` và cập nhật trạng thái owner ngay.
- **Ranh giới commit:** Chỉ chuyển nội bộ trong 1 công ty, không làm chuyển Workspace sang công ty khác.

<a id="fe6-04"></a>

### FE6-04 — Quản trị `SYSTEM_ADMIN`, Units & Audit Logs

- **Phụ thuộc:** FE1-05; BE `S6-04` (và `UnitController` đã có sẵn `POST/PATCH /api/v1/units`).
- **API sử dụng:** `POST /api/v1/units`, `PATCH /api/v1/units/{unitId}`, cùng các endpoint `SYSTEM_ADMIN` & `audit-logs` theo [api-contracts.md](api-contracts.md).
- **Phạm vi file:** `app/router.tsx`, `features/admin/types.ts`, `features/admin/api/admin.api.ts`, `features/admin/pages/AdminModerationPage.tsx`, `features/admin/pages/AdminAuditLogsPage.tsx`, `features/admin/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Đưa nhóm route `/admin/*` ra **ngoài `CompanyGuard`** (chỉ bọc bởi `AuthGuard` + `SystemAdminGuard`) để `SYSTEM_ADMIN` không thuộc công ty nào vẫn truy cập được.
  - Quản lý khóa/mở khóa Công ty & Người dùng, thêm/cập nhật Đơn vị tính hệ thống (`units`) và tra cứu Audit Logs có bộ lọc + phân trang 0-indexed (cả phạm vi toàn hệ thống và phạm vi công ty).
- **Ranh giới commit:** Có thể tách 2 commit con (Moderation + Units trước, Audit Logs sau).

<a id="fe6-05"></a>

### FE6-05 — Dead-Letter Topic Inspector & Replay (`*.dlt`)

- **Phụ thuộc:** FE6-04; BE `S6-06`.
- **API sử dụng:** Theo contract BE `S6-06` trong [api-contracts.md](api-contracts.md) (đọc danh sách và replay 3 topic `domain.events.dlt`, `gps.telemetry.dlt`, `ai.extraction.dlt`).
- **Phạm vi file:** `features/admin/api/dlt.api.ts`, `features/admin/components/DltReplayDialog.tsx`, `features/admin/pages/AdminDltPage.tsx`, `features/admin/types.ts`, `features/admin/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Chỉ cho chọn đúng 3 topic trong whitelist; xem trước partition, offset, key, timestamp, mã lỗi và xác nhận replay theo giới hạn batch của BE.
- **Ranh giới commit:** Không kết nối trực tiếp Kafka từ trình duyệt và không tự nhập tên topic ngoài danh sách.
