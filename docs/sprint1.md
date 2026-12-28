# FE Sprint 1 — Auth, App Shell, Công ty & Workspace

## 1. Mục tiêu

Hoàn thiện toàn bộ luồng từ đăng ký/đăng nhập, vòng đời phiên JWT + Refresh rotation, giao diện App Shell theo Figma, onboarding doanh nghiệp, quản lý hồ sơ/gói chức năng/nhân sự/role công ty cho đến quản lý Workspace, đối tác, trần quyền và phân quyền nội bộ Workspace.

- **Phụ thuộc:** FE Sprint 0; BE Sprint 1 (`identity`, `access`, `company`, `workspace`).
- **Nhánh thực hiện:** `feat/fe-sprint-1` (commit tuần tự từng task trực tiếp trên nhánh này, xong sprint merge `--no-ff` vào `main`).
- **Tài liệu tham chiếu:** [Contract API — Mục 4.1 & 4.2](api-contracts.md#41-identity--access-fe-sprint-1).

## 2. Thứ tự task và commit (trên nhánh `feat/fe-sprint-1`)

| Task | Chức năng | Phụ thuộc | Commit đề xuất |
|---|---|---|---|
| [FE1-01](#fe1-01) | Bộ giao diện Auth theo Figma | FE0-02 | `feat(auth): dựng bố cục và trường nhập theo Figma` |
| [FE1-02](#fe1-02) | Đăng nhập & tải ngữ cảnh `/auth/me` | FE1-01 | `feat(auth): kết nối đăng nhập và tải ngữ cảnh tài khoản` |
| [FE1-03](#fe1-03) | Đăng ký tài khoản | FE1-02 | `feat(auth): kết nối đăng ký tài khoản mới` |
| [FE1-04](#fe1-04) | Hoàn thiện khôi phục phiên & Refresh rotation | FE1-02 | `fix(auth): hoàn thiện khôi phục và làm mới phiên` |
| [FE1-05](#fe1-05) | Guard điều hướng & màn phục hồi phiên lỗi | FE1-03, FE1-04 | `feat(auth): bảo vệ route và màn thử lại khi lỗi tải phiên` |
| [FE1-06](#fe1-06) | Đăng xuất (1 phiên / mọi thiết bị) | FE1-05 | `feat(auth): hỗ trợ đăng xuất tại shell và onboarding` |
| [FE1-07](#fe1-07) | App Shell desktop theo Figma | FE1-06 | `feat(layout): áp dụng thiết kế điều hướng desktop` |
| [FE1-08](#fe1-08) | Điều hướng mobile responsive | FE1-07 | `feat(layout): hoàn thiện menu và chuyển ngữ cảnh mobile` |
| [FE1-09](#fe1-09) | Onboarding — Tạo công ty mới | FE1-06 | `feat(company): tạo công ty từ màn onboarding` |
| [FE1-10](#fe1-10) | Onboarding — Gửi yêu cầu gia nhập công ty | FE1-09 | `feat(company): gửi yêu cầu gia nhập theo mã công ty` |
| [FE1-11](#fe1-11) | Hồ sơ công ty | FE1-09 | `feat(company): xem và cập nhật hồ sơ công ty` |
| [FE1-12](#fe1-12) | Quản lý gói chức năng (Bundles) | FE1-11 | `feat(company): bật tắt gói chức năng và đồng bộ menu` |
| [FE1-13](#fe1-13) | Trang tổng quan (Dashboard) | FE1-12 | `feat(company): hiển thị tổng quan công ty và workspace` |
| [FE1-14](#fe1-14) | Duyệt yêu cầu gia nhập công ty | FE1-10, FE1-11 | `feat(company): duyệt yêu cầu gia nhập công ty` |
| [FE1-15](#fe1-15) | Quản lý thành viên công ty & Rời công ty | FE1-14 | `feat(company): quản lý trạng thái nhân sự và rời công ty` |
| [FE1-16](#fe1-16) | Vai trò & Phân quyền Công ty | FE1-15 | `feat(access): quản lý vai trò và gán quyền công ty` |
| [FE1-17](#fe1-17) | Danh sách & Tạo Workspace | FE1-12 | `feat(workspace): xem danh sách và tạo workspace` |
| [FE1-18](#fe1-18) | Đối tác Workspace & Yêu cầu tham gia | FE1-17 | `feat(workspace): quản lý yêu cầu và trạng thái đối tác` |
| [FE1-19](#fe1-19) | Trần quyền đối tác (Permission Ceiling) | FE1-18 | `feat(access): cấu hình trần quyền công ty trong workspace` |
| [FE1-20](#fe1-20) | Nhân sự & Vai trò nội bộ Workspace | FE1-19, FE1-16 | `feat(access): quản lý nhân sự và vai trò trong workspace` |

## 3. Chi tiết từng task

*(Đường dẫn bắt đầu bằng `app/`, `core/`, `shared/`, `features/` tính từ `src/`.)*

<a id="fe1-01"></a>

### FE1-01 — Bộ giao diện Auth theo Figma

- **Phụ thuộc:** FE0-02.
- **API sử dụng:** Chưa gọi API.
- **Phạm vi file:** `features/auth/components/AuthLayout.tsx`, `features/auth/components/AuthField.tsx`, `features/auth/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Đối chiếu 2 frame Auth trên Figma (`4005:1436`, `4005:1462`), viết style trực tiếp bằng **Tailwind CSS inline trong `.tsx`** (không tạo file `.css` riêng, không sửa `@theme` toàn cục của `src/index.css`).
  - Hỗ trợ hiện/ẩn mật khẩu, label/focus/keyboard chuẩn, responsive `320/768/1024/1440px`.
- **Ranh giới commit:** Chưa đổi theme App Shell và chưa kết nối API.

<a id="fe1-02"></a>

### FE1-02 — Đăng nhập & tải ngữ cảnh `/auth/me`

- **Phụ thuộc:** FE1-01.
- **API sử dụng:** `POST /api/v1/auth/login`, `GET /api/v1/auth/me`.
- **Phạm vi file:** `core/auth/auth.api.ts`, `features/auth/auth.schema.ts`, `features/auth/api/useLogin.ts`, `features/auth/pages/LoginPage.tsx`, `features/auth/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Trim/lowercase email; không trim/biến đổi mật khẩu; login schema không ép `min 12` như register.
  - Lưu cặp token qua `useAuthStore.setSession`, tải `/auth/me`, khóa nút khi pending, hiển thị rõ lỗi `400` (`fieldErrors`), `401`, `429` và lỗi mạng.
- **Ranh giới commit:** Chưa làm đăng ký hoặc sửa vòng đời refresh.

<a id="fe1-03"></a>

### FE1-03 — Đăng ký tài khoản

- **Phụ thuộc:** FE1-02.
- **API sử dụng:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`.
- **Phạm vi file:** `core/auth/auth.api.ts`, `features/auth/auth.schema.ts`, `features/auth/api/useRegister.ts`, `features/auth/pages/RegisterPage.tsx`, `features/auth/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Validate `fullName ≤ 200`, `email ≤ 254`, `password` không trắng, `12–72` ký tự và `≤ 72 byte UTF-8`.
  - `POST /auth/register` chỉ trả `UserView` (không có token): sau khi tạo thành công thì tự đăng nhập; nếu bước tự đăng nhập lỗi thì báo tài khoản đã được tạo và dẫn về `/login` (không bắt đăng ký lại). Lỗi `409` gắn vào trường `email`.
- **Ranh giới commit:** Không mở form xác minh email / quên mật khẩu (thuộc FE6).

<a id="fe1-04"></a>

### FE1-04 — Hoàn thiện khôi phục phiên & Refresh rotation

- **Phụ thuộc:** FE1-02.
- **API sử dụng:** `POST /api/v1/auth/refresh`, `GET /api/v1/auth/me`.
- **Phạm vi file:** `core/api/client.ts`, `core/api/tokens.ts`, `core/auth/auth.store.ts`, `core/auth/useBootstrapAuth.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Nhiều request `401` đồng thời trong tab chỉ phát đúng 1 `POST /auth/refresh`, cập nhật cả `accessToken` và `refreshToken` mới.
  - Nếu người dùng bấm logout khi refresh đang chạy, response refresh trễ không được ghi đè khôi phục lại phiên.
  - Lỗi mạng/5xx khi nạp `/auth/me` không xóa nhầm phiên mà trả trạng thái lỗi để `FE1-05` cho thử lại.
- **Ranh giới commit:** Không viết lại Axios client ở từng feature.

<a id="fe1-05"></a>

### FE1-05 — Guard điều hướng & màn phục hồi phiên lỗi

- **Phụ thuộc:** FE1-03, FE1-04.
- **API sử dụng:** `GET /api/v1/auth/me`.
- **Phạm vi file:** `core/guards/Guards.tsx`, `core/auth/auth.navigation.ts`, `core/auth/SessionRecovery.tsx`, `app/router.tsx`, `app/App.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Người đã đăng nhập vào `/login` hoặc `/register` tự điều hướng đúng đích (`/onboarding/company` nếu `company == null`, ngược lại về route nội bộ ban đầu hoặc `/home/dashboard`).
  - Khi `/auth/me` lỗi mạng/5xx, hiện màn `SessionRecovery` có nút **Thử lại** và **Đăng xuất**.
  - Trang công khai `/trace/:token` không bao giờ bị guard chặn.
- **Ranh giới commit:** Chưa bỏ `CompanyGuard` cho nghiệp vụ công ty; nhánh `/admin` tách ở FE6.

<a id="fe1-06"></a>

### FE1-06 — Đăng xuất (1 phiên / mọi thiết bị)

- **Phụ thuộc:** FE1-05.
- **API sử dụng:** `POST /api/v1/auth/logout` (`{ allDevices: boolean }`).
- **Phạm vi file:** `core/auth/auth.api.ts`, `core/auth/useLogout.ts`, `core/auth/AuthSessionBar.tsx`, `shared/layout/Navbar.tsx`, `features/company/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Dọn sạch token, Zustand auth store, TanStack Query cache (`queryClient.clear()`) và ngắt `stompManager.disconnect()`.
  - Có nút đăng xuất ngay trên màn `/onboarding/company` để tài khoản chưa có công ty vẫn thoát được.
- **Ranh giới commit:** Chưa làm form tạo/gia nhập công ty trong commit này.

<a id="fe1-07"></a>

### FE1-07 — App Shell desktop theo Figma

- **Phụ thuộc:** FE1-06.
- **API sử dụng:** Đọc `actor` từ `/auth/me`.
- **Phạm vi file:** `src/index.css`, `shared/layout/Navbar.tsx`, `shared/layout/SidebarRail.tsx`, `shared/layout/NavigationDrawer.tsx`, `shared/layout/AppLayout.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Đồng bộ token, thanh rail Workspace (UUID), nhóm menu Home/Workspace theo Figma ở `1024px / 1440px`.
  - Hiển thị active route chính xác và tự ẩn/hiện mục menu theo `bundles` / `systemRoles`.
- **Ranh giới commit:** Chưa sửa mobile drawer hoặc gắn số liệu giả cho Dashboard.

<a id="fe1-08"></a>

### FE1-08 — Điều hướng mobile responsive

- **Phụ thuộc:** FE1-07.
- **API sử dụng:** Đọc `actor` từ `/auth/me`.
- **Phạm vi file:** `shared/layout/MobileDrawer.tsx`, `shared/layout/AppLayout.tsx`, `shared/layout/Navbar.tsx`, `shared/layout/NavigationDrawer.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Dùng chung danh sách điều hướng với desktop, bổ sung chuyển nhanh giữa Home và các Workspace trên mobile.
  - Không tràn ngang ở `320px / 768px`; tự đóng drawer khi chọn route hoặc nhấn `Escape`.
- **Ranh giới commit:** Không nhân đôi cấu hình menu riêng biệt cho mobile.

<a id="fe1-09"></a>

### FE1-09 — Onboarding — Tạo công ty mới

- **Phụ thuộc:** FE1-06.
- **API sử dụng:** `POST /api/v1/companies` (**`@Idempotent`**), `GET /api/v1/auth/me`.
- **Phạm vi file:** `features/company/types.ts`, `features/company/api/company.api.ts`, `features/company/api/useCreateCompany.ts`, `features/company/pages/CompanyOnboardingPage.tsx`, `features/company/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Gắn `withIdempotencyKey` ổn định theo attempt; sau khi tạo thành công thì invalidate `/auth/me` và chuyển vào `/home/dashboard`.
  - Giữ dữ liệu form khi lỗi `400/409/422`.
- **Ranh giới commit:** Chưa gộp tab gia nhập công ty hoặc trang hồ sơ.

<a id="fe1-10"></a>

### FE1-10 — Onboarding — Gửi yêu cầu gia nhập công ty

- **Phụ thuộc:** FE1-09.
- **API sử dụng:** `POST /api/v1/companies/{companyId}/join-requests`, `GET /api/v1/auth/me`.
- **Phạm vi file:** `features/company/api/company.api.ts`, `features/company/components/JoinCompanyForm.tsx`, `features/company/pages/CompanyOnboardingPage.tsx`, `features/company/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Validate đúng định dạng UUID cho `companyId`, nhập lời nhắn tùy chọn (`≤ 2000` ký tự).
  - Hiển thị trạng thái `PENDING` sau khi gửi kèm nút **Kiểm tra lại trạng thái** (tải lại `/auth/me`).
- **Ranh giới commit:** BE chưa có tìm kiếm công ty công khai — không tạo danh sách giả.

<a id="fe1-11"></a>

### FE1-11 — Hồ sơ công ty

- **Phụ thuộc:** FE1-09.
- **API sử dụng:** `GET /api/v1/companies/{companyId}`, `PATCH /api/v1/companies/{companyId}`.
- **Phạm vi file:** `features/company/api/company.api.ts`, `features/company/components/CompanyProfileForm.tsx`, `features/company/pages/CompanyProfilePage.tsx`, `features/company/types.ts`, `features/company/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị tên, mã số thuế, trạng thái; cập nhật tên/MST (đồng bộ cache theo `companyId` và xử lý `403` cho nhân viên không có quyền sửa).
- **Ranh giới commit:** Chưa làm phần chuyển quyền sở hữu công ty (thuộc FE6).

<a id="fe1-12"></a>

### FE1-12 — Quản lý gói chức năng (Bundles)

- **Phụ thuộc:** FE1-11.
- **API sử dụng:** `GET /api/v1/companies/{companyId}/bundles`, `POST /api/v1/companies/{companyId}/bundles/{bundleCode}/enable|disable`.
- **Phạm vi file:** `features/company/api/company.api.ts`, `features/company/components/BundleSettings.tsx`, `features/company/pages/CompanyProfilePage.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị 3 gói `SUPPLY`, `TRANSPORT`, `DISTRIBUTION` đúng trạng thái `enabled` từ BE; bật/tắt xong invalidate cả `bundles` và `/auth/me` để menu cập nhật tức thì.
  - Khi BE trả `422` (còn nghiệp vụ mở không tắt được), giữ nguyên trạng thái cũ và hiển thị rõ lý do.
- **Ranh giới commit:** Không cập nhật trạng thái lạc quan sai sự thật.

<a id="fe1-13"></a>

### FE1-13 — Trang tổng quan (Dashboard)

- **Phụ thuộc:** FE1-12.
- **API sử dụng:** `GET /api/v1/auth/me`, `GET /api/v1/companies/{companyId}`, `GET /api/v1/workspaces`.
- **Phạm vi file:** `features/company/pages/DashboardPage.tsx`, `features/company/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị tóm tắt công ty hiện tại, các gói chức năng đang bật, danh sách Workspace đang tham gia (điều hướng đúng UUID) và lối tắt tới các phân hệ khả dụng.
- **Ranh giới commit:** Không gắn số liệu KPI doanh thu/đơn hàng giả.

<a id="fe1-14"></a>

### FE1-14 — Duyệt yêu cầu gia nhập công ty

- **Phụ thuộc:** FE1-10, FE1-11.
- **API sử dụng:** `GET /api/v1/companies/{companyId}/join-requests` (`snake_case`), `POST .../approve`, `POST .../reject`.
- **Phạm vi file:** `features/company/api/company.api.ts`, `features/company/components/JoinRequestList.tsx`, `features/company/pages/CompanyMembersRolesPage.tsx`, `features/company/types.ts`, `features/company/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Danh sách phân trang 0-indexed khớp cột `full_name`, `message`, `status`, `created_at`.
  - Xác nhận trước khi duyệt/từ chối; làm mới danh sách yêu cầu và thành viên sau thao tác.
- **Ranh giới commit:** Chưa gộp phần quản lý trạng thái thành viên và vai trò.

<a id="fe1-15"></a>

### FE1-15 — Quản lý thành viên công ty & Rời công ty

- **Phụ thuộc:** FE1-14.
- **API sử dụng:** `GET /api/v1/companies/{companyId}/members` (`snake_case`), `POST .../members/{membershipId}/suspend|reactivate`, `POST /api/v1/companies/{companyId}/leave`.
- **Phạm vi file:** `features/company/api/company.api.ts`, `features/company/components/MemberList.tsx`, `features/company/pages/CompanyMembersRolesPage.tsx`, `features/company/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị `full_name`, `email`, `status`, `joined_at`, `left_at`; cho phép đình chỉ / mở lại nhân viên.
  - Nút **Rời công ty** (kèm `ConfirmModal`); sau khi rời thành công tải lại `/auth/me` và chuyển về `/onboarding/company`; hiển thị rõ lỗi BE khi chủ công ty chưa chuyển sở hữu.
- **Ranh giới commit:** Chưa làm phần quản lý vai trò.

<a id="fe1-16"></a>

### FE1-16 — Vai trò & Phân quyền Công ty

- **Phụ thuộc:** FE1-15.
- **API sử dụng:** `GET /api/v1/access/permissions`, `GET/POST /api/v1/companies/{companyId}/roles`, `PATCH .../roles/{roleId}`, `PUT .../roles/{roleId}/permissions`, `PUT .../members/{membershipId}/roles`.
- **Phạm vi file:** `features/company/api/roles.api.ts`, `features/company/components/CompanyRoleEditor.tsx`, `features/company/components/MemberRoleAssignment.tsx`, `features/company/pages/CompanyMembersRolesPage.tsx`, `features/company/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Lọc catalog quyền theo `scope === 'COMPANY'`; khóa thao tác sửa/vô hiệu hóa với role có `systemDefault === true`.
  - Cho phép tạo/đổi tên/đổi trạng thái role, cấu hình danh sách mã quyền và gán nhiều role cho từng `membershipId`.
- **Ranh giới commit:** Nếu phạm vi lớn, có thể tách 2 commit con (Editor Role trước, Gán Role cho thành viên sau).

<a id="fe1-17"></a>

### FE1-17 — Danh sách & Tạo Workspace

- **Phụ thuộc:** FE1-12.
- **API sử dụng:** `GET /api/v1/workspaces` (`snake_case`), `POST /api/v1/workspaces` (**`@Idempotent`**), `PATCH /api/v1/workspaces/{workspaceId}`.
- **Phạm vi file:** `features/workspaces/types.ts`, `features/workspaces/api/workspace.api.ts`, `features/workspaces/components/WorkspaceForm.tsx`, `features/workspaces/pages/WorkspaceListPage.tsx`, `features/workspaces/pages/WorkspaceOverviewPage.tsx`, `features/workspaces/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị danh sách Workspace công ty đang tham gia, tạo mới (chỉ hiện với bundle `DISTRIBUTION`, gắn `Idempotency-Key`, invalidate `/auth/me` để thanh rail bên trái cập nhật ngay).
  - Màn `WorkspaceOverviewPage` đọc thông tin cơ bản từ danh sách `/workspaces` (do BE chưa có `GET /workspaces/{workspaceId}`) và hỗ trợ `PATCH` đổi tên/mô tả.
- **Ranh giới commit:** Chưa làm quản lý đối tác, ceiling và role nội bộ Workspace.

<a id="fe1-18"></a>

### FE1-18 — Đối tác Workspace & Yêu cầu tham gia

- **Phụ thuộc:** FE1-17.
- **API sử dụng:** `POST /api/v1/workspaces/{workspaceId}/join-requests`, `GET .../join-requests`, `POST .../approve|reject`, `GET .../companies` (`snake_case`), `POST .../companies/{workspaceCompanyId}/suspend|remove|reactivate`.
- **Phạm vi file:** `features/workspaces/api/workspace.api.ts`, `features/workspaces/components/WorkspacePartnerList.tsx`, `features/workspaces/components/WorkspaceJoinForm.tsx`, `features/workspaces/pages/WorkspaceListPage.tsx`, `features/workspaces/pages/WorkspaceOverviewPage.tsx`, `features/workspaces/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Công ty khác gửi đơn xin gia nhập theo `workspaceId` (UUID) từ trang danh sách Workspace.
  - Chủ Workspace duyệt/từ chối yêu cầu, xem danh sách công ty đối tác (`id` là `workspaceCompanyId`) và khóa/gỡ/tái kích hoạt đối tác.
- **Ranh giới commit:** Phân biệt rõ `company_id` và `workspaceCompanyId`; chưa gộp phần ceiling.

<a id="fe1-19"></a>

### FE1-19 — Trần quyền đối tác (Permission Ceiling)

- **Phụ thuộc:** FE1-18.
- **API sử dụng:** `GET /api/v1/access/permissions`, `PUT /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/permissions`.
- **Phạm vi file:** `features/workspaces/api/workspace.api.ts`, `features/workspaces/components/PermissionCeilingEditor.tsx`, `features/workspaces/pages/WorkspaceOverviewPage.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Lọc danh mục quyền theo `scope === 'WORKSPACE'`, cho phép chủ Workspace cập nhật trần quyền tối đa cho từng công ty đối tác (`workspaceCompanyId`).
- **Ranh giới commit:** Tách bạch UI trần quyền công ty với UI vai trò nhân viên.

<a id="fe1-20"></a>

### FE1-20 — Nhân sự & Vai trò nội bộ Workspace

- **Phụ thuộc:** FE1-19, FE1-16.
- **API sử dụng:** `GET/POST /api/v1/workspaces/{workspaceId}/members` (`snake_case`), `DELETE .../members/{workspaceMembershipId}`, `GET/POST /api/v1/workspaces/{workspaceId}/roles`, `PATCH .../roles/{roleId}`, `PUT .../roles/{roleId}/permissions`, `PUT .../members/{workspaceMembershipId}/roles`.
- **Phạm vi file:** `features/workspaces/api/workspaceRoles.api.ts`, `features/workspaces/components/WorkspaceMemberList.tsx`, `features/workspaces/components/WorkspaceRoleEditor.tsx`, `features/workspaces/pages/WorkspaceOverviewPage.tsx`, `features/workspaces/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Cử nhân viên từ danh sách `company_memberships` vào Workspace, gỡ nhân viên, tạo/sửa `WorkspaceRole` và gán role bằng đúng `workspaceMembershipId`.
  - Xử lý rõ lỗi `403/422` khi chọn quyền vượt quá ceiling của công ty.
- **Ranh giới commit:** Có thể tách 2 commit con (Quản lý nhân sự Workspace trước, Role Workspace sau).
