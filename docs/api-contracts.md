# Contract API & Khoảng trống Backend (`supply-trace-frontend`)

> **Đây là tài liệu DUY NHẤT trong bộ `docs/` được phép cập nhật dần** khi phía Backend bổ sung các API còn thiếu (Mục 6) hoặc hoàn thiện BE Sprint 6. Mọi đường dẫn dưới đây đã được đối chiếu trực tiếp với **28 Controller** và toàn bộ `*Dtos.java` trong `../supply-trace-backend/src/main/java/com/supplytrace/`.

---

## 1. Quy ước chung

- **Base URL:** Prefix `/api/v1` (mặc định qua Vite proxy tới `http://localhost:8080`). Khi đặt `VITE_API_BASE_URL`, chỉ đặt origin (ví dụ `http://localhost:8080`), **không** nối `/api/v1`.
- **Kiểu định danh & ngày giờ:** Mọi ID là `UUID` (`string`); thời điểm là ISO-8601 `Instant` (`2026-12-28T07:00:00Z`); ngày là `YYYY-MM-DD` (`LocalDate`).
- **Phân trang (`PageResponse<T>`):** Query params `?page=0&size=20` (0-indexed). Response giữ `{ content, page, size, totalElements, totalPages }` và thêm `totalCapped: boolean` (mặc định false). BE ép size về tối đa 100; size phải là số nguyên dương, page là số nguyên không âm; giá trị sai định dạng/ngoài miền integer trả 400. `page * min(size,100) > 10000` trả 400; FE cần thu hẹp bộ lọc để tránh deep OFFSET. Không gửi `sort`, kể cả rỗng: BE trả 400. Chỉ dùng `sortBy` hoặc `sortDir` whitelist tại endpoint có hỗ trợ.
- **Query Zero-Trust:** Mọi `q`/`keyword` trim, rỗng là không lọc, tối đa 100 ký tự; vượt trần trả 400 ProblemDetail. Tìm chuỗi không phân biệt hoa thường; `!`, `%`, `_` là ký tự literal. Company/workspace discover, batches và trips ưu tiên UUID chuẩn bằng so khớp PK thay vì tìm chuỗi. Mọi enum/filter sai, UUID/ngày/cursor sai định dạng, tham số singleton bị lặp, `from > to` đều trả 400; lỗi nghiệp vụ thao tác ghi vẫn giữ contract riêng. Ngày query là Instant ISO-8601, năm 0001..9999. Mọi tham số mới đều optional.
- **Timeout truy vấn:** Các transaction đọc danh sách/tìm kiếm dùng timeout 5 giây. Khi hết thời gian truy vấn, BE trả 503 ProblemDetail và yêu cầu thu hẹp bộ lọc.
- **Tổng bản ghi:** BE bỏ COUNT nếu trang đầu chưa đầy. Audit trả tổng tối đa 10.000 và `totalCapped=true` khi còn nhiều hơn; không dùng số tổng này như tổng tuyệt đối khi bị capped. Cursor feed không trả total và không chạy COUNT.
- **Thứ tự cố định:** Các danh sách luôn có khóa ID phụ để ổn định phân trang. Mặc định timestamp mới nhất trước cho batches/products/trips/orders/certificates/notifications; cycles theo `startedOn DESC, id DESC`; units theo `code ASC, id ASC`; locations theo `name ASC, id ASC`; activity types theo `name ASC, id DESC`; vehicles theo `plateNumber ASC, id ASC`; versions/revisions theo số phiên bản giảm dần rồi `id DESC`; receipts/entries theo `receivedAt`/`recordedAt DESC, id DESC`. Supply awards dùng `selectedAt DESC, id DESC` vì entity không có createdAt. Các lịch sử List ownership transfer, lời mời/giá/award vận tải và phân công chuyến trả tối đa 200 bản ghi mới nhất, thứ tự thời điểm tương ứng DESC rồi ID DESC.
- **Lỗi chuẩn RFC 7807 (`ProblemDetail`):** `{ status, detail, title?, correlationId?, errors?: [{ field, message }] }`, kèm header `Retry-After` khi trả `429`.
- **Public Trace & Presigned S3:** Không dùng `apiClient` có gắn Bearer cho `GET /api/v1/public/trace/**` và cho bước `PUT uploadUrl` lên MinIO/R2.
- **Lưu ý quan trọng:** Các ghi chú endpoint trong file `src/features/*/index.tsx` của scaffold có một số path cũ không khớp BE — **luôn lấy đường dẫn trong tài liệu này làm chuẩn**.

---

## 2. Danh sách đầy đủ 14 endpoint có `@Idempotent`

Bắt buộc truyền header `Idempotency-Key` (`[A-Za-z0-9._:-]{1,150}`) qua `withIdempotencyKey(attemptKey)` cho đúng 14 lệnh sau (giữ cùng key khi retry cùng payload; đổi payload tạo key mới):

| # | Endpoint | Operation |
|---|---|---|
| 1 | `POST /api/v1/companies` | `CREATE_COMPANY` |
| 2 | `POST /api/v1/workspaces` | `CREATE_WORKSPACE` |
| 3 | `POST /api/v1/workspaces/{workspaceId}/supply-orders` | `CREATE_SUPPLY_ORDER` |
| 4 | `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations` | `INVITE_SUPPLY` |
| 5 | `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations/{invitationId}/accept` | `ACCEPT_SUPPLY_INVITATION` |
| 6 | `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/award` | `AWARD_SUPPLY_ORDER` |
| 7 | `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/awards/{awardId}/revoke` | `REVOKE_SUPPLY_AWARD` |
| 8 | `POST /api/v1/trips` | `CREATE_TRIP` |
| 9 | `POST /api/v1/trips/{tripId}/invitations` | `INVITE_TRANSPORT` |
| 10 | `POST /api/v1/trips/{tripId}/invitations/{invitationId}/accept` | `ACCEPT_TRANSPORT` |
| 11 | `POST /api/v1/trips/{tripId}/award` | `AWARD_TRANSPORT` |
| 12 | `POST /api/v1/trips/{tripId}/awards/{awardId}/revoke` | `REVOKE_TRANSPORT` |
| 13 | `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/receipt` | `CONFIRM_RECEIPT` |
| 14 | `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication` | `PUBLISH_TRACE` |

---

## 3. Danh sách 10 endpoint trả `Map<String, Object>` (key `snake_case`)

Các endpoint truy vấn trực tiếp từ SQL dưới đây trả key `snake_case` thay vì `camelCase` — cần khai báo TypeScript khớp chính xác hoặc map rõ tại lớp `api/`:

| Endpoint | Kiểu trả về & tên cột chính xác |
|---|---|
| `GET /api/v1/auth/me` | `{ user, systemRoles, company, bundles, companyPermissions, workspaces: [{ id, name, workspace_company_id, permissions }] }`, trong đó `user.emailVerifiedAt` là ISO-8601 hoặc `null`, `companyPermissions` và `workspaces[].permissions` là tập quyền hiệu lực; `workspaces` chỉ gồm workspace user có membership `ACTIVE` hoặc có quyền `COMPANY:workspace.join` |
| `GET /api/v1/access/permissions` | `Array<{ code, scope, description, bundle_code?: 'SUPPLY' \| 'TRANSPORT' \| 'DISTRIBUTION' \| null }>`; `bundle_code` vắng/null là quyền không phụ thuộc gói |
| `GET /api/v1/companies/{companyId}/bundles` | `Array<{ code, name, enabled }>` |
| `GET /api/v1/companies/{companyId}/members` | `PageResponse<{ id, user_id, status, joined_at, left_at, email, full_name, avatar_file_id, avatar_url, roles: Array<{ id, name, status, is_system_default }> }>`; `roles` rỗng khi chưa gán vai trò, gồm cả vai trò `INACTIVE` đang được gán |
| `GET /api/v1/companies/{companyId}/join-requests` | `PageResponse<{ id, user_id, message, status, created_at, reviewed_by, reviewed_at, full_name }>` |
| `GET /api/v1/workspaces` | `PageResponse<{ id, name, description, status, owner_company_id, owner_company_name }>`; chỉ trả workspace `ACTIVE` công ty đang tham gia |
| `GET /api/v1/workspaces/discover` | `PageResponse<{ id, name, description, owner_company_id, owner_company_name, created_at, partner_count, relation_status }>`; `relation_status`: `NONE` / `PENDING` / `ACTIVE` / `SUSPENDED`; `partner_count` đếm các công ty tham gia `ACTIVE` (gồm công ty chủ quản) |
| `GET /api/v1/workspaces/my-join-requests` | `PageResponse<{ id, workspace_id, workspace_name, owner_company_name, message, status, created_at, reviewed_at }>`; `status`: `PENDING` / `APPROVED` / `REJECTED`; `message`, `reviewed_at` có thể `null` |
| `GET /api/v1/workspaces/{workspaceId}/companies` | `PageResponse<{ id, company_id, name, status, joined_at, left_at, permissions: string[], bundles: BundleCode[] }>` (`id` là `workspaceCompanyId`, `permissions` là trần quyền trong workspace, `bundles` là các gói đang bật của từng công ty) |
| `GET /api/v1/workspaces/{workspaceId}/join-requests` | `PageResponse<{ id, company_id, name, status, message, requested_by, created_at }>` |
| `GET /api/v1/workspaces/{workspaceId}/members` | `PageResponse<{ id, company_membership_id, user_id, full_name, avatar_file_id, avatar_url, status, roles: Array<{ id, name, status }> }>` (`id` là `workspaceMembershipId`; trạng thái thành viên `ACTIVE` / `REVOKED`; chưa trả email) |
| `GET /api/v1/workspaces/{workspaceId}/inventory/summary` | `{ label, groups: Array<{ workspace_product_id, product_code, product_name, unit_id, unit_code, unit_name, total_received_quantity }> }` |

---

## 4. Danh mục đầy đủ 28 Controller hiện có (BE Sprint 1 → Sprint 5)

### 4.1 Identity & Access (FE Sprint 1)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `POST /api/v1/auth/register` | `{ email, password, fullName }` | `201 UserView` | Không trả `Tokens`; `password` 12–72 ký tự và `≤72 byte UTF-8` (không trim); trùng email → `409` |
| `POST /api/v1/auth/login` | `{ email, password }` | `200 Tokens` | `{ accessToken, refreshToken, tokenType, expiresIn }`; sai thông tin → `401` |
| `POST /api/v1/auth/refresh` | `{ refreshToken }` | `200 Tokens` | Refresh rotation; tái sử dụng token cũ kích hoạt thu hồi cả gia đình phiên |
| `POST /api/v1/auth/logout` | `{ allDevices: boolean }` | `204` | Ngắt cả phiên WebSocket tương ứng |
| `GET /api/v1/auth/me` | — | `200 ActorContext` | `company` có thể `null` và khi có gồm `{ companyId, membershipId, owner }`. `user` gồm `{ id, email, fullName, status, emailVerifiedAt, phone, gender, avatarFileId, avatarUrl }`. Trả thêm `companyPermissions: string[]` và `workspaces[].permissions: string[]` là quyền hiệu lực theo gói đang bật và trần quyền; `workspaces` chỉ gồm workspace user là thành viên `ACTIVE` hoặc có `COMPANY:workspace.join`. |
| `PATCH /api/v1/auth/me` | `{ fullName?, phone?, gender?, avatarFileId?, clearPhone?, clearGender?, clearAvatar? }` | `200 UserView` | Cập nhật thông tin cá nhân (`gender: MALE \| FEMALE \| OTHER`; `avatarFileId` tải qua `/account/files/*`). Ghi audit `USER_PROFILE_UPDATED`. |
| `POST /api/v1/account/files/presign-upload` | `{ filename, contentType, sizeBytes }` | `201 Upload` | Upload ảnh cá nhân (`image/jpeg\|png\|webp`, tối đa 5 MB). Tiếp theo `PUT uploadUrl` không gắn Bearer. |
| `POST /api/v1/account/files/{fileId}/verify` | — | `200 FileView` | Xác minh ảnh cá nhân đã tải lên S3/MinIO (kiểm tra magic bytes & đóng băng bản `.verified`). |
| `GET /api/v1/access/permissions` | — | `200 List` | Danh mục định nghĩa quyền (`SYSTEM`/`COMPANY`/`WORKSPACE`), **không phải** tập quyền hiệu lực của user; có `bundle_code?: BundleCode \| null` để xác định gói phụ thuộc |
| `GET /api/v1/companies/{companyId}/roles` | `?page&size` | `200 PageResponse<RoleView>` | `RoleView: { id, name, status, systemDefault, permissions }`. Vai trò `systemDefault=true` (`Company Owner`) phản ánh động toàn bộ quyền `COMPANY:*` thuộc các gói công ty đang bật. |
| `POST /api/v1/companies/{companyId}/roles` | `{ name }` | `201 RoleView` | Yêu cầu `COMPANY:role.manage` |
| `PATCH /api/v1/companies/{companyId}/roles/{roleId}` | `{ name?, status? }` | `200 RoleView` | `status: ACTIVE \| INACTIVE`; role mặc định không sửa được |
| `PUT /api/v1/companies/{companyId}/roles/{roleId}/permissions` | `{ permissions: string[] }` | `204` | Ghi đè toàn bộ quyền của role |
| `PUT /api/v1/companies/{companyId}/members/{membershipId}/roles` | `{ roleIds: UUID[] }` | `204` | Ghi đè danh sách role của thành viên công ty |
| `GET /api/v1/workspaces/{workspaceId}/roles` | `?page&size` | `200 PageResponse<RoleView>` | Quản lý bởi `canManageWorkspacePeople`: công ty đang tham gia `ACTIVE` và người dùng có `COMPANY:workspace.join`; chỉ trả vai trò nội bộ của công ty mình. `RoleView` có `{ id, name, status, systemDefault, permissions }`, chưa có mô tả |
| `POST /api/v1/workspaces/{workspaceId}/roles` | `{ name }` | `201 RoleView` | — |
| `PATCH /api/v1/workspaces/{workspaceId}/roles/{roleId}` | `{ name?, status? }` | `200 RoleView` | — |
| `PUT /api/v1/workspaces/{workspaceId}/roles/{roleId}/permissions` | `{ permissions: string[] }` | `204` | Quyền phải nằm trong ceiling của công ty tại workspace |
| `PUT /api/v1/workspaces/{workspaceId}/members/{workspaceMembershipId}/roles` | `{ roleIds: UUID[] }` | `204` | Dùng `workspaceMembershipId`, không dùng `companyMembershipId` |

### 4.2 Company & Workspace (FE Sprint 1)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `POST /api/v1/companies` | `{ name, taxCode? }` | `201 CompanyView` | **`@Idempotent`**; 1 user tối đa 1 công ty đang tham gia |
| `GET /api/v1/companies/discover` | `?q&page&size` | `200 PageResponse<DiscoveryItem>` | Cần đăng nhập, không cần có công ty. Trả camelCase `{ id, name, taxCode, createdAt, memberCount, bundles, relationStatus }`; chỉ công ty ACTIVE, không trả chủ sở hữu/email nhân sự. `q` trim, tối đa 100 ký tự (400 nếu vượt), tìm tên/mã số thuế không phân biệt hoa thường hoặc UUID chính xác; `%`, `_`, `!` được hiểu là ký tự thường. `memberCount` chỉ đếm membership ACTIVE chưa rời; `bundles` là mã gói ACTIVE chưa tắt, sắp theo mã, có thể `[]`. `relationStatus` theo user đăng nhập: ACTIVE/SUSPENDED (chưa rời) ưu tiên hơn PENDING, còn lại NONE. Sắp xếp `createdAt DESC, id ASC`; từ chối sort tùy ý với 400. |
| `GET /api/v1/companies/my-join-requests` | `?page&size` | `200 PageResponse<MyJoinRequest>` | Cần đăng nhập. Chỉ lịch sử yêu cầu của user hiện tại, trả camelCase `{ id, companyId, companyName, taxCode, message, status, createdAt, reviewedAt }`; `reviewedAt` có thể null, trạng thái PENDING/APPROVED/REJECTED/CANCELLED. Bao gồm cả yêu cầu tới công ty đã SUSPENDED/ARCHIVED. Sắp xếp `createdAt DESC, id ASC`; từ chối sort tùy ý với 400. |
| `GET /api/v1/companies/{companyId}` | — | `200 CompanyView` | `{ id, name, taxCode, ownerUserId, status }` |
| `PATCH /api/v1/companies/{companyId}` | `{ name?, taxCode? }` | `200 CompanyView` | Đổi tên kích hoạt xóa cache Public QR (6.2) |
| `POST /api/v1/companies/{companyId}/join-requests` | `{ message? }` | `201 { id, status }` | Người ngoài gửi bằng `companyId` (UUID) |
| `GET /api/v1/companies/{companyId}/join-requests` | `?page&size` | `200 PageResponse` | Chỉ trả yêu cầu `PENDING` (cả danh sách và tổng phân trang); trả `snake_case`; dành cho `COMPANY:member.manage` |
| `POST /api/v1/companies/{companyId}/join-requests/{requestId}/approve` | Body tùy chọn `{ roleIds?: UUID[] }` (tối đa 100) | `204` | Duyệt và gán vai trò trong cùng transaction; gán lỗi thì không duyệt/không tạo thành viên. Chỉ cần `COMPANY:member.manage` nếu bỏ body hoặc `roleIds` rỗng; gán vai trò kèm theo cần `COMPANY:role.manage` và tuân thủ giới hạn quyền của người duyệt |
| `POST /api/v1/companies/{companyId}/join-requests/{requestId}/reject` | — | `204` | — |
| `GET /api/v1/companies/{companyId}/members` | `?page&size` | `200 PageResponse` | Trả `snake_case`, gồm `roles: [{ id, name, status: ACTIVE \| INACTIVE, is_system_default }]` để hiển thị và chọn sẵn vai trò khi sửa; không cần `role.manage` ngoài quyền `member.manage` của endpoint |
| `POST /api/v1/companies/{companyId}/members/{membershipId}/suspend` | — | `204` | Ngắt ngay WebSocket của nhân viên bị khóa |
| `POST /api/v1/companies/{companyId}/members/{membershipId}/reactivate` | — | `204` | — |
| `POST /api/v1/companies/{companyId}/leave` | — | `204` | Chủ công ty bị chặn khi chưa chuyển chủ sở hữu |
| `GET /api/v1/companies/{companyId}/bundles` | — | `200 List` | `[{ code, name, enabled }]` |
| `POST /api/v1/companies/{companyId}/bundles/{bundleCode}/enable` | — | `204` | `SUPPLY \| TRANSPORT \| DISTRIBUTION` |
| `POST /api/v1/companies/{companyId}/bundles/{bundleCode}/disable` | — | `204` | Bị chặn `422` nếu còn nghiệp vụ mở |
| `POST /api/v1/workspaces` | `{ name, description? }` | `201 WorkspaceView` | **`@Idempotent`**; cần bundle `DISTRIBUTION` |
| `GET /api/v1/workspaces` | `?q&relation&page&size` | `200 PageResponse` | q tìm tên workspace hoặc tên công ty chủ quản; relation: owned/partner. Trả `snake_case`, gồm `owner_company_name`; chỉ trả workspace `ACTIVE` mà user có membership `ACTIVE` hoặc có quyền `COMPANY:workspace.join`. **Hiện chưa có `GET /workspaces/{workspaceId}`** |
| `GET /api/v1/workspaces/discover` | `?q&page&size` | `200 PageResponse` | Workspace và công ty chủ quản phải `ACTIVE`, loại workspace công ty mình sở hữu; `q` tìm tên/mô tả/tên công ty hoặc UUID chính xác, không phân biệt hoa/thường với chuỗi văn bản; trả `relation_status` của công ty hiện tại; sắp xếp mới nhất trước |
| `GET /api/v1/workspaces/my-join-requests` | `?page&size` | `200 PageResponse` | Lịch sử yêu cầu tham gia của công ty hiện tại; gồm tên workspace, công ty chủ quản và kết quả duyệt; sắp xếp mới nhất trước |
| `PATCH /api/v1/workspaces/{workspaceId}` | `{ name?, description? }` | `200 WorkspaceView` | Đổi tên kích hoạt xóa cache Public QR |
| `POST /api/v1/workspaces/{workspaceId}/join-requests` | `{ message? }` | `201 { id, status }` | Công ty khác xin vào workspace; đã có yêu cầu `PENDING` → `409`, detail `A pending join request already exists for this workspace.` |
| `GET /api/v1/workspaces/{workspaceId}/join-requests` | `?page&size` | `200 PageResponse` | Trả `snake_case` |
| `POST /api/v1/workspaces/{workspaceId}/join-requests/{requestId}/approve` | — | `204` | Khi duyệt, BE tự thêm người gửi (`requested_by`) vào thành viên workspace nếu người đó vẫn là nhân viên `ACTIVE` của công ty xin tham gia. |
| `POST /api/v1/workspaces/{workspaceId}/join-requests/{requestId}/reject` | — | `204` | — |
| `GET /api/v1/workspaces/{workspaceId}/companies` | `?q&status&page&size` | `200 PageResponse` | q tìm tên công ty; status: ACTIVE/SUSPENDED/LEFT. Trả `snake_case`, gồm `id` (`workspaceCompanyId`), `permissions` và `bundles: BundleCode[]` của từng công ty. |
| `GET /api/v1/workspaces/{workspaceId}/my-permissions` | — | `200 string[]` | Trần quyền của chính công ty trong workspace. Yêu cầu `canManageWorkspacePeople` như màn Vai trò. Mảng rỗng khi công ty chưa được cấp quyền nào. |
| `PUT /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/permissions` | `{ permissions: string[] }` | `204` | Thiết lập trần quyền (ceiling) cho công ty đối tác. Yêu cầu chủ không gian có `WORKSPACE:settings.manage`; `WORKSPACE:settings.manage` chỉ dành cho công ty chủ quản và mỗi quyền phải thuộc gói chức năng đang bật của công ty nhận quyền. |
| `POST /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/suspend` | — | `204` | — |
| `POST /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/remove` | — | `204` | — |
| `POST /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/reactivate` | — | `204` | — |
| `GET /api/v1/workspaces/{workspaceId}/members` | `?q&status&page&size` | `200 PageResponse` | q tìm họ tên hoặc tên vai trò đã gán; status: ACTIVE/REVOKED. Trả `snake_case` nhân sự của công ty mình trong workspace |
| `POST /api/v1/workspaces/{workspaceId}/members` | `{ companyMembershipId }` | `201 { id, status }` | Cử nhân viên vào workspace |
| `DELETE /api/v1/workspaces/{workspaceId}/members/{workspaceMembershipId}` | — | `204` | Gỡ nhân viên khỏi workspace |

### 4.3 Catalog, Production, Storage & Certification (FE Sprint 2)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `GET /api/v1/units` | `?page&size` | `200 PageResponse<UnitView>` | `{ id, code, name, allowsFraction, active }` |
| `POST /api/v1/units` | `{ code, name, allowsFraction }` | `201 UnitView` | Yêu cầu `SYSTEM:unit.manage` (FE Sprint 6) |
| `PATCH /api/v1/units/{unitId}` | `{ code?, name?, allowsFraction?, active? }` | `200 UnitView` | Yêu cầu `SYSTEM:unit.manage` (FE Sprint 6) |
| `GET /api/v1/companies/{companyId}/locations` | `?q&status&page&size` | `200 PageResponse<LocationView>` | q tìm name/address; status: ACTIVE/INACTIVE. Địa điểm thuộc Company; có trường optional `workspaceId` |
| `POST /api/v1/companies/{companyId}/locations` | `{ workspaceId?, name, address, latitude?, longitude? }` | `201 LocationView` | — |
| `PATCH /api/v1/companies/{companyId}/locations/{locationId}` | `{ workspaceId?, name?, address?, latitude?, longitude?, status?, clearCoordinates? }` | `200 LocationView` | `status: ACTIVE \| INACTIVE` |
| `GET /api/v1/companies/{companyId}/supplier-products` | `?q&status&page&size` | `200 PageResponse<SupplierView>` | q tìm code/name; status: ACTIVE/INACTIVE. Trả thêm `imageFileId`, `imageUrl` (presign inline 15 phút). Path thật là `supplier-products` |
| `POST /api/v1/companies/{companyId}/supplier-products` | `{ code, name, description?, imageFileId? }` | `201 SupplierView` | `imageFileId` là ảnh đã verify thuộc công ty |
| `PATCH /api/v1/companies/{companyId}/supplier-products/{productId}` | `{ code?, name?, description?, status?, imageFileId?, clearImage? }` | `200 SupplierView` | Đổi tên hoặc đổi/xóa ảnh kích hoạt xóa cache Public QR |
| `GET /api/v1/workspaces/{workspaceId}/products` | `?q&status&page&size` | `200 PageResponse<WorkspaceView>` | q tìm code/name; status: ACTIVE/INACTIVE. `{ id, workspaceId, code, name, unitId, specification, status, version, imageFileId, imageUrl }` |
| `POST /api/v1/workspaces/{workspaceId}/products` | `{ code, name, unitId, specification?, imageFileId? }` | `201 WorkspaceView` | `imageFileId` là ảnh đã verify thuộc công ty thao tác |
| `PATCH /api/v1/workspaces/{workspaceId}/products/{productId}` | `{ code?, name?, unitId?, specification?, status?, imageFileId?, clearImage? }` | `200 WorkspaceView` | Đổi tên hoặc đổi/xóa ảnh kích hoạt xóa cache Public QR |
| `GET /api/v1/companies/{companyId}/supplier-products/{productId}/mapping-workspaces` | — | `200 MappingWorkspace[]` | Trả các không gian công ty tham gia với `workspaceId, workspaceName, ownerCompanyName, canRequest, hasPendingProposal, approvedCount`. Chọn được khi `canRequest && !hasPendingProposal`, kể cả khi đã có liên kết được duyệt. |
| `POST /api/v1/companies/{companyId}/supplier-products/{productId}/mapping-proposals` | `{ workspaceIds: UUID[] }` | `201 MappingView[]` | Gửi 1–50 ID trong một giao dịch. BE loại ID trùng và tạo một lời mời `PENDING` chưa gắn đích cho mỗi không gian, kể cả tự cung cấp. Công ty phải có gói `SUPPLY`, sản phẩm nguồn phải `ACTIVE` và người gửi cần `WORKSPACE:mapping.request` ở từng không gian. Thiếu quyền (`403`), trùng lời mời chờ duyệt (`409`) hoặc sản phẩm ngừng hoạt động (`422`) thì không gửi cả đợt. |
| `GET /api/v1/workspaces/{workspaceId}/product-mappings` | `?page&size` | `200 PageResponse<MappingView>` | Chủ không gian xem tất cả, đối tác chỉ xem đề xuất của công ty mình. Mọi thao tác trả cùng cấu trúc `MappingView` gồm `id, workspaceId, status, requestedBy, requestedAt, approvedBy, approvedAt, reviewNote`, thông tin nguồn `supplierCompanyId, supplierCompanyName, supplierProductId, supplierProductCode, supplierProductName, supplierProductDescription, supplierProductStatus` và thông tin đích `workspaceProductId, workspaceProductCode, workspaceProductName, workspaceProductStatus, unitId, unitCode, unitName`. Toàn bộ trường đích có thể là `null` khi chưa gắn sản phẩm. |
| `POST /api/v1/workspaces/{workspaceId}/product-mappings` | `{ supplierProductId }` | `201 MappingView` | Gửi đề xuất cho một không gian theo cùng quy tắc với `mapping-proposals`. Chỉ nhận ID sản phẩm nguồn, không tự duyệt. |
| `POST /api/v1/workspaces/{workspaceId}/product-mappings/{mappingId}/approve` | `{ workspaceProductId?, newWorkspaceProduct?: { code, name, unitId, specification? }, note? }` | `200 MappingView` | Duyệt `PENDING` với `WORKSPACE:mapping.approve`. Bắt buộc chọn đúng một cách, dùng sản phẩm có sẵn hoặc tạo mới trong cùng giao dịch. Tạo mới cần thêm `WORKSPACE:product.manage` (`403` nếu thiếu). `specification` chứa `description, grade, variety, origin, packaging, netWeight, ingredients, storageInstructions, certificationStandard`. Trả `422` nếu gửi cả hai, thiếu đích hoặc sản phẩm ngừng hoạt động, `404` nếu đích ngoài không gian, `409` nếu trùng cặp hoặc mã sản phẩm. |
| `POST /api/v1/workspaces/{workspaceId}/product-mappings/{mappingId}/reject` | `{ note? }` | `200 MappingView` | Từ chối đề xuất `PENDING` kể cả khi chưa có đích. Chỉ gửi ghi chú. `note` tối đa 2.000 ký tự cho cả duyệt, từ chối và ngừng liên kết. |
| `POST /api/v1/workspaces/{workspaceId}/product-mappings/{mappingId}/disable` | `{ note? }` | `200 MappingView` | Chỉ ngừng liên kết `APPROVED`. Từ chối và ngừng đều cần `WORKSPACE:mapping.approve`. Gửi lại sau `REJECTED` / `DISABLED` tạo bản ghi mới, giữ lịch sử cũ. |
| `GET /api/v1/companies/{companyId}/production-cycles` | `?q&status&supplierProductId&page&size` | `200 PageResponse<CycleView>` | q tìm tên chu kỳ hoặc code/name sản phẩm nguồn; status: ACTIVE/COMPLETED/CANCELLED; supplierProductId là UUID. `productionType: CROP \| LIVESTOCK \| AQUACULTURE \| PACKAGING_BATCH` |
| `GET /api/v1/companies/{companyId}/production-cycles/{cycleId}` | — | `200 CycleView` | Thành viên công ty được xem chi tiết theo ID, gồm chu kỳ đã kết thúc/hủy; `404` nếu không tồn tại hoặc thuộc công ty khác, `403` nếu không thuộc công ty trong URL. |
| `POST /api/v1/companies/{companyId}/production-cycles` | `{ supplierProductId, name, productionType, locationId?, startedOn, expectedEndOn? }` | `201 CycleView` | — |
| `PATCH /api/v1/companies/{companyId}/production-cycles/{cycleId}` | `{ name?, locationId?, expectedEndOn?, endedOn?, status?, version? }` | `200 CycleView` | `status: ACTIVE \| COMPLETED \| CANCELLED` |
| `GET /api/v1/companies/{companyId}/activity-types` | `?page&size` | `200 PageResponse<TypeView>` | — |
| `POST /api/v1/companies/{companyId}/activity-types` | `{ code, name }` | `201 TypeView` | — |
| `PATCH /api/v1/companies/{companyId}/activity-types/{activityTypeId}` | `{ name?, status? }` | `200 TypeView` | — |
| `GET /api/v1/companies/{companyId}/activity-types/{activityTypeId}/versions` | `?page&size` | `200 PageResponse<VersionView>` | — |
| `POST /api/v1/companies/{companyId}/activity-types/{activityTypeId}/versions` | `{ fieldSchema }` | `201 VersionView` | `fieldSchema: { fields: [{ key, label, type, required, options?, publicTrace? }] }` (`string\|number\|date\|boolean\|enum`, tối đa 20 field) |
| `GET /api/v1/companies/{companyId}/production-cycles/{cycleId}/journals` | `?page&size` | `200 PageResponse<JournalView>` | Gồm `latestRevision` và `publishedRevision` |
| `POST /api/v1/companies/{companyId}/production-cycles/{cycleId}/journals` | `{ activityTypeVersionId, data, status, fileIds?, amendmentReason? }` | `201 JournalView` | `status: DRAFT \| SUBMITTED`; BE ép dùng phiên bản mới nhất của mẫu (`409` nếu cũ) và tự gán `occurredAt` (`Instant.now()` khi tạo, giữ nguyên khi đính chính) |
| `GET /api/v1/companies/{companyId}/journals/{journalId}/revisions` | `?page&size` | `200 PageResponse<RevisionView>` | Lịch sử bản sửa, sắp xếp theo `revisionNumber` giảm dần |
| `POST /api/v1/companies/{companyId}/journals/{journalId}/revisions` | `JournalInput` | `201 JournalView` | Tạo phiên bản đính chính mới |
| `POST /api/v1/companies/{companyId}/journals/{journalId}/revisions/{revisionId}/submit` | — | `200 JournalView` | — |
| `POST /api/v1/companies/{companyId}/journals/{journalId}/revisions/{revisionId}/approve` | `{ note? }` | `200 JournalView` | — |
| `POST /api/v1/companies/{companyId}/journals/{journalId}/revisions/{revisionId}/reject` | `{ note? }` | `200 JournalView` | — |
| `POST /api/v1/companies/{companyId}/files/presign-upload` | `{ filename, contentType, sizeBytes }` | `201 { fileId, uploadUrl, expiresAt, headers }` | Bước 1/3 upload; tiếp theo `PUT uploadUrl` không gắn Bearer |
| `POST /api/v1/companies/{companyId}/files/{fileId}/verify` | — | `200 FileView` | Bước 3/3 xác minh file đã lên S3/MinIO |
| `GET /api/v1/companies/{companyId}/files/{fileId}/download-url` | `?disposition=attachment\|inline` (optional, mặc định `attachment`) | `200 { fileId, downloadUrl, expiresAt }` | `attachment` hoặc không truyền: tải xuống. `inline`: xem trực tiếp PDF/ảnh; MIME khác vẫn ép `attachment`. PDF giữ tên file sạch có đuôi `.pdf`; link inline có Content-Type tương ứng. Giá trị disposition ngoài whitelist trả `400`; link hết hạn sau 5 phút. |
| `GET /api/v1/companies/{companyId}/certificates` | `?q&status&scope&sortDir&page&size` | `200 PageResponse<CertificateView>` | q tìm name/number/issuer ở revision mới nhất; status: DRAFT/SUBMITTED/APPROVED/REJECTED/REVOKED; REVOKED lọc chứng nhận đã thu hồi, các status khác lọc chứng nhận ACTIVE và review_status mới nhất. scope: SUPPLY/TRANSPORT/DISTRIBUTION; sortDir: desc (mặc định)/asc theo createdAt rồi id. Gồm `currentlyValid`, `latestRevision`, `publishedRevision`, `revokedAt`; thêm `scope: SUPPLY \| TRANSPORT \| DISTRIBUTION` cố định ở cấp chứng nhận |
| `POST /api/v1/companies/{companyId}/certificates` | `{ scope, number?, name, issuer, scopeDescription, validFrom, validUntil?, fileId, status }` | `201 CertificateView` | `status: DRAFT \| SUBMITTED`; `fileId` phải đã `verify`; `scope` bắt buộc, chỉ chọn gói công ty đang bật |
| `POST /api/v1/companies/{companyId}/certificates/{certId}/revisions` | `CertificateDtos.Input` | `201 CertificateView` | Giữ nguyên `scope` của chứng nhận, không thay đổi phạm vi qua bản sửa |
| `POST /api/v1/companies/{companyId}/certificates/{certId}/revisions/{revId}/submit` | — | `200 CertificateView` | — |
| `POST /api/v1/companies/{companyId}/certificates/{certId}/revisions/{revId}/approve` | `{ note? }` | `200 CertificateView` | — |
| `POST /api/v1/companies/{companyId}/certificates/{certId}/revisions/{revId}/reject` | `{ note? }` | `200 CertificateView` | — |
| `POST /api/v1/companies/{companyId}/certificates/{certId}/revoke` | `{ revocationReason }` | `200 CertificateView` | Thu hồi chứng nhận & xóa cache Public QR |
| `POST /api/v1/companies/{companyId}/certificates/extract-jobs` | `{ fileId }` | `202 JobView` | Path thật là `certificates/extract-jobs` |
| `GET /api/v1/companies/{companyId}/certificates/extract-jobs/{jobId}` | — | `200 JobView` | `{ jobId, fileId, status, result, errorCode, attemptCount, createdAt, completedAt }` |

### 4.4 Procurement & Batches (FE Sprint 3)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `GET /api/v1/workspaces/{workspaceId}/supply-orders` | `?q&status&selectionMethod&shippingResponsibility&deliveryDeadlineFrom&deliveryDeadlineTo&sortBy&page&size` | `200 PageResponse<OrderView>` | q tìm code hoặc code/name trong product_snapshot; status: DRAFT/OPEN_DIRECT/OPEN_FOR_BIDDING/BIDDING_CLOSED/AWARDED/COMPLETED/CANCELLED; selectionMethod: DIRECT/BIDDING; shippingResponsibility: SUPPLIER_ARRANGED/BUYER_PICKUP; khoảng deliveryDeadline dùng Instant, tính cả hai biên. sortBy: created_desc (mặc định), delivery_deadline_asc, delivery_deadline_desc; deadline null xếp cuối, ID phụ DESC. Giữ nguyên phạm vi đọc của bên mua/NCC. |
| `GET /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}` | — | `200 OrderView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders` | `{ workspaceProductId, code?, selectionMethod, shippingResponsibility, requestedQuantity, bidDeadline?, deliveryDeadline? }` | `201 OrderView` | **`@Idempotent`**; `DIRECT\|BIDDING`, `SUPPLIER_ARRANGED\|BUYER_PICKUP` |
| `PATCH /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}` | `ProcurementDtos.Update` | `200 OrderView` | Chỉ khi đang `DRAFT` |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/publish` | — | `200 OrderView` | Phát hành đơn |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/switch-to-bidding` | `{ bidDeadline, deliveryDeadline? }` | `200 OrderView` | Chuyển đơn `DIRECT` sang mở thầu |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/cancel` | — | `200 OrderView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations` | `{ supplierCompanyId, supplierProductId, offeredUnitPrice, expiresAt }` | `201 InvitationView` | **`@Idempotent`** |
| `GET /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations` | `?page&size` | `200 PageResponse<InvitationView>` | Bên mua xem lịch sử, nhà cung cấp chỉ xem lời mời của công ty mình. |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations/{invitationId}/cancel` | — | `200 InvitationView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations/{invitationId}/accept` | — | `200 AwardView` | **`@Idempotent`**; BE tự sinh `batchId` nguyên tử |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations/{invitationId}/reject` | — | `200 InvitationView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/bids` | `{ supplierProductId, unitPrice }` | `200 BidView` | Nộp mới hoặc sửa revision giá thầu kín |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/bids/withdraw` | — | `200 BidView` | Chỉ rút khi đang nhận giá và báo giá còn `SUBMITTED`. Có thể nộp lại, giữ sản phẩm nguồn ban đầu. |
| `GET /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/bids` | `?page&size` | `200 PageResponse<BidView>` | Supplier chỉ thấy giá của chính công ty mình. `BidView.revisions` chứa `id, revisionNumber, unitPrice, current, submittedBy, submittedAt`. |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/close-bidding` | — | `200 OrderView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/reopen-bidding` | `{ bidDeadline, deliveryDeadline? }` | `200 OrderView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/award` | `{ bidId }` | `201 AwardView` | **`@Idempotent`**; path số ít `/award`; BE tự tạo batch |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/awards/{awardId}/revoke` | `{ reason, reopenMode, newBidDeadline?, newDeliveryDeadline? }` | `200 AwardView` | **`@Idempotent`**; `reopenMode: OPEN_DIRECT\|OPEN_FOR_BIDDING\|BIDDING_CLOSED` |
| `GET /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/awards` | `?page&size` | `200 PageResponse<AwardView>` | Lịch sử `ACTIVE / REVOKED` kèm `batchId`, thời điểm lựa chọn, thời điểm và lý do thu hồi. Nhà cung cấp chỉ xem quyết định của công ty mình. |
| `GET /api/v1/companies/{companyId}/batches` | `?q&status&page&size` | `200 PageResponse<BatchView>` | q tìm code/UUID lô hoặc code/name sản phẩm nguồn; status lặp được, ví dụ status=RECEIVED&status=REJECTED_ON_DELIVERY. Whitelist: PREPARING/READY/ALLOCATED/IN_TRANSIT/RECEIVED/REJECTED_ON_DELIVERY/CANCELLED. Không có `POST /batches`; lô do BE tạo khi award |
| `GET /api/v1/companies/{companyId}/batches/{batchId}` | — | `200 BatchView` | — |
| `GET /api/v1/workspaces/{workspaceId}/batches` | `?q&status&page&size` | `200 PageResponse<BatchView>` | q tìm code/UUID lô, code/name sản phẩm nguồn và tên công ty NCC; status lặp được theo cùng whitelist của batches công ty. Góc nhìn Workspace nhận hàng |
| `GET /api/v1/workspaces/{workspaceId}/batches/{batchId}` | — | `200 BatchView` | — |
| `PATCH /api/v1/companies/{companyId}/batches/{batchId}/preparation` | `{ productionCycleId?, preparedQuantity? }` | `200 BatchView` | — |
| `PUT /api/v1/companies/{companyId}/batches/{batchId}/certificates` | `{ certificateRevisionIds: UUID[] }` | `200 BatchView` | Method là `PUT` (thay thế danh sách) |
| `POST /api/v1/companies/{companyId}/batches/{batchId}/ready` | — | `200 BatchView` | Bắt buộc `requestedQuantity <= preparedQuantity <= requestedQuantity * 1.1` (dự phòng hao hụt tối đa +10%). |

### 4.5 Transport & Receiving (FE Sprint 4)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `GET /api/v1/companies/{companyId}/vehicles` | `?q&status&page&size` | `200 PageResponse<VehicleView>` | q tìm plate_number; status: ACTIVE/MAINTENANCE/INACTIVE. `{ id, companyId, plateNumber, capacityKg, status, imageFileId, imageUrl }` |
| `POST /api/v1/companies/{companyId}/vehicles` | `{ plateNumber, capacityKg?, imageFileId? }` | `201 VehicleView` | Biển số được BE chuẩn hóa |
| `PATCH /api/v1/companies/{companyId}/vehicles/{vehicleId}` | `{ plateNumber?, capacityKg?, status?, imageFileId?, clearImage? }` | `200 VehicleView` | `ACTIVE \| INACTIVE \| MAINTENANCE`; cho phép đổi/xóa ảnh kể cả khi xe đang chạy |
| `POST /api/v1/trips` | `{ pickupSupplierCompanyId, pickupLocationId, selectionMethod?, bidDeadline? }` | `201 TripView` | **`@Idempotent`**; `selectionMethod` có thể `null` trong `TripSummary`/`TripView`; FE tạo chuyến chỉ gửi nhà cung cấp và kho lấy. Sau khi chốt tới `MANIFEST_LOCKED`, chọn phương thức qua `dispatch-internal` (`INTERNAL`), tạo `invitations` (`DIRECT`) hoặc `open-bidding` (`BIDDING`, kèm hạn nhận giá). |
| `GET /api/v1/trips/pickup-options` | `?page&size` | `200 PageResponse<PickupOption>` | Cần `COMPANY:supply_trip.manage` hoặc `COMPANY:pickup_trip.manage`; `{ companyId, companyName, locations: [{ id, name, address }] }`; công ty mình có gói `SUPPLY`, hoặc NCC có lô `READY` giao `BUYER_PICKUP` vào workspace công ty tổ chức sở hữu; chỉ công ty/địa điểm đang hoạt động |
| `GET /api/v1/trips/{tripId}/delivery-options` | `?page&size` | `200 PageResponse<DeliveryOption>` | Cần `canManageTrip`, chỉ `DRAFT`; `{ workspaceId, workspaceName, ownerCompanyId, ownerCompanyName, locations: [{ id, name, address }], readyBatches: [{ id, code, productCode, productName, preparedQuantity, unitCode, shippingResponsibility }] }`; kho thuộc chủ workspace, không gắn workspace khác; lô cùng NCC, đúng quyền tổ chức và trách nhiệm vận chuyển hiện có; không mở rộng quyền đọc danh mục nội bộ công ty khác |
| `GET /api/v1/trips` | `?q&status&selectionMethod&page&size` | `200 PageResponse<TripSummary>` | q tìm code/UUID; status: DRAFT/MANIFEST_LOCKED/OPEN_DIRECT/OPEN_FOR_BIDDING/BIDDING_CLOSED/CARRIER_ASSIGNED/IN_TRANSIT/COMPLETED/CANCELLED; selectionMethod: INTERNAL/DIRECT/BIDDING. Giữ ABAC Organizer/Carrier/Driver. Dành cho Organizer / Carrier / Driver |
| `GET /api/v1/trips/{tripId}` | — | `200 TripView` | Chi tiết đầy đủ cho bên vận hành |
| `GET /api/v1/trips/{tripId}/events` | `?page&size` | `200 PageResponse<EventView>` | Phạm vi vận hành |
| `GET /api/v1/workspaces/{workspaceId}/trips` | `?q&status&selectionMethod&page&size` | `200 PageResponse<TripSummary>` | q, status và selectionMethod giống GET /trips; giữ phạm vi stop active của workspace. Góc nhìn thu hẹp cho Workspace nhận hàng |
| `GET /api/v1/workspaces/{workspaceId}/trips/{tripId}` | — | `200 TripView` | Chỉ chứa stop/lô thuộc `workspaceId` |
| `GET /api/v1/workspaces/{workspaceId}/trips/{tripId}/events` | `?page&size` | `200 PageResponse<EventView>` | Cắt sự kiện đúng phạm vi chặng của workspace |
| `POST /api/v1/trips/{tripId}/stops` | `{ workspaceId, destinationLocationId, sequenceNumber? }` | `200 StopView` | Chỉ khi `DRAFT` |
| `PUT /api/v1/trips/{tripId}/stops/order` | `{ stopIds: UUID[] }` | `200 TripView` | Chỉ khi `DRAFT`, bên tổ chức chuyến; gửi đủ ID của tất cả điểm giao hiện tại, không trùng; BE đánh lại `sequenceNumber` từ 1 theo thứ tự mảng |
| `DELETE /api/v1/trips/{tripId}/stops/{stopId}` | — | `204` | Chỉ khi `DRAFT`, tự giải phóng toàn bộ lô đang gắn tại điểm giao về `READY` trong cùng giao dịch. Điểm chưa từng có lô được xóa cứng; điểm có lịch sử lô chuyển `CANCELLED` để giữ liên kết FK. |
| `POST /api/v1/trips/{tripId}/batches` | `{ stopId, batchId, transportWeightKg }` | `200 CargoView` | Chỉ khi `DRAFT`; `CargoView: { id, stopId, batchId, batchCode, transportWeightKg, status }` (cũng có trong `TripView.cargo`) |
| `DELETE /api/v1/trips/{tripId}/batches/{tripBatchId}` | — | `204` | Gỡ lô khỏi chuyến trước khi khóa manifest |
| `POST /api/v1/trips/{tripId}/lock-manifest` | — | `200 TripView` | — |
| `POST /api/v1/trips/{tripId}/cancel` | — | `204` | Giải phóng các lô của chuyến |
| `POST /api/v1/trips/{tripId}/dispatch-internal` | — | `204` | Chế độ tự vận chuyển (`INTERNAL`) |
| `POST /api/v1/trips/{tripId}/invitations` | `{ transporterCompanyId, offeredPrice, expiresAt }` | `201 InvitationView` | **`@Idempotent`** |
| `POST /api/v1/trips/{tripId}/invitations/{invitationId}/cancel` | — | `200 InvitationView` | — |
| `POST /api/v1/trips/{tripId}/invitations/{invitationId}/accept` | — | `200 AwardView` | **`@Idempotent`** |
| `POST /api/v1/trips/{tripId}/invitations/{invitationId}/reject` | — | `200 InvitationView` | — |
| `POST /api/v1/trips/{tripId}/open-bidding` | `{ bidDeadline }` | `204` | — |
| `POST /api/v1/trips/{tripId}/bids` | `{ tripPrice }` | `200 BidView` | — |
| `POST /api/v1/trips/{tripId}/bids/withdraw` | — | `204` | — |
| `POST /api/v1/trips/{tripId}/close-bidding` | — | `204` | — |
| `POST /api/v1/trips/{tripId}/award` | `{ bidId }` | `201 AwardView` | **`@Idempotent`**; path số ít `/award` |
| `POST /api/v1/trips/{tripId}/awards/{awardId}/revoke` | `{ reason, reopenMode, newBidDeadline? }` | `200 AwardView` | **`@Idempotent`** |
| `GET /api/v1/trips/{tripId}/invitations` | — | `200 List<InvitationView>` | `InvitationView` bổ sung `transporterCompanyName`; FE dùng `transporterCompanyId` nếu chưa có tên |
| `GET /api/v1/trips/{tripId}/bids` | — | `200 List<BidView>` | `BidView` bổ sung `transporterCompanyName`; FE dùng `transporterCompanyId` nếu chưa có tên |
| `GET /api/v1/trips/{tripId}/awards` | — | `200 List<AwardView>` | `AwardView` bổ sung `transporterCompanyName`; FE dùng `transporterCompanyId` nếu chưa có tên |
| `GET /api/v1/transport-market/trips` | `?q&page&size` | `200 PageResponse<MarketView>` | q tìm code/UUID chuyến, tên/địa chỉ điểm lấy và điểm giao chưa CANCELLED, hoặc tỉnh của tọa độ theo cùng bộ ranh giới GPS. Search/filter diễn ra trước phân trang; response lộ trình vẫn ẩn tên kho/công ty/hàng/giá. Bổ sung `tripCode`, `estimatedDistanceKm`, `pickup: { province, address, latitude, longitude }`, `stops: [{ sequenceNumber, province, address, latitude, longitude, transportWeightKg }]`. Địa chỉ/tọa độ/tải/khoảng cách có thể `null`; khoảng cách là tổng đường thẳng nối các điểm, không phải đường bộ. Giữ các trường `pickupProvince`, `destinationProvinces`, `stopCount`, `transportWeightKg`, `bidDeadline`. Không công khai tên khách hàng/kho, sản phẩm hoặc giá hàng. |
| `GET /api/v1/transport-market/invitations` | `?page&size` | `200 PageResponse<InvitationView>` | Bổ sung `tripCode`, `transportWeightKg`, `estimatedDistanceKm`, `pickup` và `stops` cùng cấu trúc công khai của `MarketView`; có thể `null` (đặc biệt response thao tác lời mời chỉ có dữ liệu gốc, chưa có lộ trình). `transporterCompanyName` giữ nguyên. |
| `POST /api/v1/trips/{tripId}/assignments` | `{ vehicleId, driverMembershipId }` | `200 AssignmentView` | Phân công hoặc đổi xe/tài xế |
| `GET /api/v1/trips/{tripId}/assignments` | — | `200 List<AssignmentView>` | `{ id, tripId, vehicleId, driverMembershipId, assignedAt, endedAt }` |
| `POST /api/v1/trips/{tripId}/start` | `{ latitude?, longitude? }` | `204` | Body optional; tài xế được phân công gọi |
| `POST /api/v1/trips/{tripId}/stops/{stopId}/arrive` | — | `204` | Tài xế báo tới điểm giao |
| `POST /api/v1/trips/{tripId}/gps` | `Sample` hoặc `Sample[]` (≤50) | `202 { tripId, acceptedSamples }` | `Sample: { sampleId, latitude, longitude, accuracyMeters, occurredAt }` |
| `GET /api/v1/trips/{tripId}/latest-position` | — | `200 JsonNode` | Trả `404` nếu chưa có vị trí cached |
| `GET /api/v1/workspaces/{workspaceId}/trips/{tripId}/latest-position` | — | `200 JsonNode` | Chặn `403` ngay khi stop của workspace đã `COMPLETED` |
| `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/receipt` | `{ receivedQuantity, podFileIds, note? }` | `201 ReceiptView` | **`@Idempotent`** (header bắt buộc); tối thiểu 1 file `image/*` thuộc công ty nhận; `0 ≤ receivedQuantity ≤ expectedQuantity`; `0` = từ chối giao (`REJECTED_ON_DELIVERY`), không sinh inventory entry |
| `GET /api/v1/workspaces/{workspaceId}/receipts` | `?page&size` | `200 PageResponse<ReceiptView>` | Phiếu nhận bất biến (không sửa/xóa ở V1) |
| `GET /api/v1/workspaces/{workspaceId}/receipts/{receiptId}` | — | `200 ReceiptView` | — |
| `GET /api/v1/workspaces/{workspaceId}/inventory/entries` | `?workspaceProductId&page&size` | `200 PageResponse<EntryView>` | workspaceProductId là UUID optional, lọc trong đúng workspace hiện tại. Path thật là `/inventory/entries` |
| `GET /api/v1/workspaces/{workspaceId}/inventory/summary` | — | `200 { label, groups }` | `groups` gồm `workspace_product_id`, `product_code`, `product_name`, `unit_id`, `unit_code`, `unit_name`, `total_received_quantity`; tổng lượng thực nhận theo sản phẩm và đơn vị |

### 4.6 Public Trace & Notifications (FE Sprint 5)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `GET /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication` | — | `200 Publication` | `{ id, batchId, publicToken, status, revisionNumber, publishedAt, publicUrl }` |
| `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication` | — | `200 Publication` | **`@Idempotent`**; chỉ cho phép khi `batches.status = RECEIVED` và `receivedQuantity > 0` |
| `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication/suspend` | — | `200 Publication` | Tạm ngừng mã QR |
| `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication/resume` | — | `200 Publication` | Mở lại mã QR |
| `GET /api/v1/public/trace/{token}` | — | `200 PublicView` | **`permitAll()`**, gọi **không Bearer**; `{ token, revisionNumber, publishedAt, names, history }`; `names` có thêm `hasProductImage: boolean`; token sai/tạm ngừng → `404`; `history.certificates[]` và `history.companyCertificates[]` thêm `scope: SUPPLY \| TRANSPORT \| DISTRIBUTION`, có thể thiếu hoặc `null` trong bản công bố cũ; không tự gán phạm vi khi đơn vị sở hữu không xác định rõ |
| `GET /api/v1/public/trace/{token}/product-image` | — | `200 image/*` | **`permitAll()`**, gọi **không Bearer**; ưu tiên ảnh `workspace_products`, fallback `supplier_products`; `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`; token sai/tạm ngừng hoặc không có ảnh → `404` |
| `GET /api/v1/public/trace/{token}/certificates/{certificateId}/pdf` | — | `200 application/pdf` | **`permitAll()`**, gọi **không Bearer**; xem trực tiếp (`Content-Disposition: inline`, `Cache-Control: no-store`); chứng nhận phải thuộc bản truy xuất công khai, token sai/tạm ngừng hoặc không có PDF → `404` |
| `GET /api/v1/public/trace/{token}/qr` | — | `200 image/png` | **`permitAll()`**, gọi **không Bearer**; ảnh QR PNG 360×360 |
| `GET /api/v1/notifications` | `?unreadOnly=false&page=0&size=20` | `200 PageResponse<NotificationView>` | Dùng `unreadOnly=true&size=1` lấy `totalElements` làm badge số chưa đọc |
| `GET /api/v1/notifications/feed` | `?unreadOnly=false&limit=10&cursor=...` | `200 { items: NotificationView[], nextCursor: string hoặc null, hasMore: boolean }` | Cần đăng nhập; limit 1..50, sai miền trả 400. Cursor opaque Base64URL, giữ nguyên khi gọi trang kế tiếp, không tự tạo/chỉnh sửa; cursor hỏng trả 400. Xếp createdAt DESC, id DESC với độ chính xác timestamp micro/nanosecond; đọc limit+1 để xác định hasMore, không COUNT. nextCursor null khi hết dữ liệu. Endpoint /notifications cũ giữ nguyên. |
| `POST /api/v1/notifications/{id}/read` | — | `200 NotificationView` | — |
| `POST /api/v1/notifications/read-all` | — | `204` | — |

---

## 5. Hợp đồng WebSocket STOMP (`/ws`)

- **Endpoint:** Native WebSocket `/ws` (và fallback SockJS `/ws/sockjs`). Heartbeat `10000ms` / `10000ms`.
- **Xác thực `CONNECT`:** Header `Authorization: Bearer <accessToken>`. BE kiểm tra chữ ký JWT + phiên còn hoạt động trong DB; hết hạn hoặc bị thu hồi sẽ ngắt kết nối.

| Destination | Ai được subscribe | Cấu trúc JSON payload |
|---|---|---|
| `/user/queue/notifications` | Mọi user đã xác thực | `{ "type": "NOTIFICATION_CREATED", "notification": NotificationView }` |
| `/topic/trips/{tripId}/ops` | Organizer, Awarded Carrier, Assigned Driver | `{ "type": "<EVENT_TYPE>", "tripId": "<UUID>", "data": { ... } }` |
| `/topic/trips/{tripId}/workspace/{workspaceId}` | Thành viên Workspace có stop đang `PENDING \| ARRIVED` | Cùng cấu trúc trên; khi stop hoàn tất sẽ nhận event cuối `type = "STOP_TRACKING_ENDED"` và mọi GPS sau đó bị chặn |

**Các `type` chính trên topic chuyến:**
- `TRIP_LOCATION_UPDATED`: `data` là `{ tripId, sampleId, latitude, longitude, accuracyMeters, occurredAt, areaCode }`.
- `TRIP_PROVINCE_ENTERED`: `data` có `tripId`, `areaCode`, `sampleId`, `areaName`, `occurredAt`.
- `TRIP_STARTED`, `TRIP_STOP_ARRIVED`, `TRIP_STOP_COMPLETED`, `TRIP_COMPLETED`, `GOODS_RECEIVED`, `TRANSPORT_AWARDED`, `TRANSPORT_AWARD_REVOKED`, `STOP_TRACKING_ENDED`: `data` chứa các khóa liên quan (`tripId`, `workspaceId`, `stopId`, `batchId`, `receiptId`).

---

## 6. API Sprint 6 và các hạng mục còn chờ

### 6.1 Xác minh email, đặt lại và đổi mật khẩu

`UserView` gồm `{ id, email, fullName, status, emailVerifiedAt }`. `emailVerifiedAt` là ISO-8601 hoặc `null`. trường này cũng có trong `GET /api/v1/auth/me -> user`.

| Method & Path | Request | Response | Quy tắc |
|---|---|---|---|
| `POST /api/v1/auth/verify-email/request` | `{ email }` | `202`, không body | Công khai. Phản hồi trung lập kể cả email không tồn tại, đã xác minh hoặc tài khoản không ACTIVE. Token dùng một lần, TTL 24 giờ. Cooldown trả 429. |
| `POST /api/v1/auth/verify-email/preview` | `{ token }` | `200 { email }` | Công khai, thuộc rate limit nhóm auth. Chỉ đọc email từ token EMAIL_VERIFICATION còn hạn, chưa dùng và tài khoản ACTIVE; không tiêu thụ token hoặc kích hoạt cooldown gửi mail. Token sai mục đích/sai/hết hạn/đã dùng hoặc tài khoản không hoạt động trả 422. Token chỉ gửi trong body POST. |
| `POST /api/v1/auth/verify-email/confirm` | `{ token }` | `204` | Công khai. Token sai/hết hạn/đã dùng hoặc tài khoản không hoạt động trả 422. |
| `POST /api/v1/auth/password-reset/request` | `{ email }` | `202`, không body | Công khai, trả 202 trung lập với email hợp lệ dù email không tồn tại, trừ khi còn cooldown hoặc vượt rate limit (429). Token TTL 30 phút, chỉ tạo cho tài khoản ACTIVE. |
| `POST /api/v1/auth/password-reset/preview` | `{ token }` | `200 { email }` | Công khai, thuộc rate limit nhóm auth. Chỉ đọc email từ token PASSWORD_RESET còn hạn, chưa dùng và tài khoản ACTIVE; không tiêu thụ token hoặc kích hoạt cooldown gửi mail. Token sai mục đích/sai/hết hạn/đã dùng hoặc tài khoản không hoạt động trả 422. Token chỉ gửi trong body POST. |
| `POST /api/v1/auth/password-reset/confirm` | `{ token, newPassword }` | `204` | Công khai. Mật khẩu 12–72 ký tự và tối đa 72 byte UTF-8. Token dùng một lần, sai/hết hạn/đã dùng trả 422. Thành công thu hồi mọi phiên với PASSWORD_CHANGED và ngắt WebSocket. |
| `POST /api/v1/auth/change-password` | `{ currentPassword, newPassword }` | `204` | Cần đăng nhập và tài khoản ACTIVE. Mật khẩu hiện tại sai trả 422 với detail `Current password is incorrect.`; mật khẩu mới phải có 12–72 ký tự, tối đa 72 byte UTF-8 và khác mật khẩu hiện tại (422 nếu vi phạm). Thành công thu hồi mọi phiên với PASSWORD_CHANGED và ngắt WebSocket. FE xóa token cục bộ và yêu cầu đăng nhập lại. |

Đăng ký mới tự tạo token xác minh trong cùng transaction với User và gửi email sau commit. Mặc định `APP_AUTH_REQUIRE_EMAIL_VERIFICATION=true`: đăng nhập chỉ thành công khi email đã được xác minh. Chỉ khi mật khẩu đúng và tài khoản ACTIVE, email chưa xác minh mới trả `403` với ProblemDetail có `detail: "Email has not been verified."`, `code: "EMAIL_NOT_VERIFIED"`; mật khẩu sai hoặc tài khoản không hoạt động vẫn trả lỗi đăng nhập thông thường. FE có thể mở màn gửi lại email xác minh mà không cần JWT. Có thể đặt cờ này thành `false` khi cần bỏ yêu cầu xác minh ở môi trường local. Migration V13 backfill tài khoản đã tồn tại; Bootstrap Admin mới được đánh dấu xác minh khi tạo.

Hai API gửi email có cooldown **300 giây**, tính riêng theo từng mục đích và email đã chuẩn hóa (trim, lowercase), áp dụng cả với email không tồn tại trước khi tra DB. Yêu cầu tiếp theo khi chưa hết hạn trả `429 Too Many Requests` kèm `Retry-After: <số giây còn lại>`; request bị chặn không kéo dài thời hạn. Email vừa đăng ký cũng được đánh dấu cooldown xác minh 5 phút sau commit. Cooldown vẫn có hiệu lực khi `APP_RATE_LIMIT_ENABLED=false`; giới hạn theo IP của nhóm auth là lớp bảo vệ riêng. Header `Retry-After` được CORS expose để FE đọc được. FE chờ đúng thời gian này trước khi gửi lại; `202` không tiết lộ tài khoản có tồn tại hay đã xác minh hay chưa. Body thiếu trường bắt buộc/null hoặc email sai định dạng vẫn trả 400 theo validation chung.

Token xác minh/đặt lại không xuất hiện trong HTTP response hoặc audit. Backend lưu SHA-256 hash. Mỗi lần xác nhận thành công vô hiệu hóa các token còn lại cùng mục đích của tài khoản.

Backend hỗ trợ gửi email SMTP bất đồng bộ sau khi transaction lưu token đã commit, không chờ SMTP trước khi trả `202`. Bật `APP_MAIL_ENABLED=true`, cấu hình `MAIL_HOST`, `MAIL_PORT` (mặc định `587`), `MAIL_USERNAME`, `MAIL_PASSWORD` và `APP_MAIL_FROM` (mặc định lấy `MAIL_USERNAME` nếu không khai báo). Với Gmail dùng `smtp.gmail.com`, STARTTLS và mật khẩu ứng dụng. `APP_FRONTEND_BASE_URL` mặc định `http://localhost:5173`; email chứa liên kết `{APP_FRONTEND_BASE_URL}/verify-email?token=...` (hạn 24 giờ) hoặc `{APP_FRONTEND_BASE_URL}/reset-password?token=...` (hạn 30 phút), khớp route FE.

Mặc định `APP_MAIL_ENABLED=false`. Khi tắt mail, thiếu sender/địa chỉ gửi, queue đầy hoặc SMTP lỗi, API vẫn giữ phản hồi an toàn; `202` không cam kết email đã được giao và cooldown vẫn được áp dụng. Hàng đợi có giới hạn và không lưu bền; người dùng có thể yêu cầu gửi lại sau cooldown. Kiểm tra SMTP không tham gia `/actuator/health`. Để thử local không cần SMTP, có thể bật `APP_AUTH_DEV_LOG_ACCOUNT_TOKENS=true` và profile `dev` hoặc `local` (mặc định cờ là `false`), hoặc tắt `APP_AUTH_REQUIRE_EMAIL_VERIFICATION` để cho phép đăng nhập chưa xác minh. Log dev chứa token cần bảo vệ như mật khẩu; log lỗi gửi mail không chứa token hoặc liên kết chứa token.

### 6.2 Chuyển chủ sở hữu công ty

| Method & Path | Request | Response | Quy tắc |
|---|---|---|---|
| `GET /api/v1/companies/{companyId}/ownership-transfers` | — | `200 OwnershipTransferView[]` | Thành viên ACTIVE của công ty, mới nhất trước. PENDING quá hạn hiển thị EXPIRED. |
| `POST /api/v1/companies/{companyId}/ownership-transfers` | `{ toUserId }` | `201 OwnershipTransferView` | Chỉ chủ hiện tại. Người nhận phải là user và nhân viên ACTIVE trong cùng công ty. TTL 72 giờ. Yêu cầu còn chờ trùng trả 409, người nhận không đủ điều kiện trả 422. |
| `POST /api/v1/companies/{companyId}/ownership-transfers/{transferId}/accept` | — | `204` | Chỉ người nhận. công ty ACTIVE, chủ cũ chưa thay đổi, người nhận còn ACTIVE. |
| `POST /api/v1/companies/{companyId}/ownership-transfers/{transferId}/reject` | — | `204` | Chỉ người nhận. |
| `POST /api/v1/companies/{companyId}/ownership-transfers/{transferId}/cancel` | — | `204` | Chỉ người gửi. |

`OwnershipTransferView` gồm `{ id, companyId, fromUserId, fromUserName, toUserId, toUserName, status, createdAt, expiresAt, resolvedAt }`. Trạng thái là `PENDING | ACCEPTED | REJECTED | CANCELLED | EXPIRED`. thao tác vào yêu cầu đã giải quyết/quá hạn trả 409, sai người trả 403.

Accept thực hiện trong một transaction, khóa công ty rồi yêu cầu, cập nhật chủ công ty, gán role Company Owner mặc định cho chủ mới và gỡ role mặc định khỏi chủ cũ. Các role khác giữ nguyên. Ghi audit/outbox COMPANY_OWNERSHIP_TRANSFERRED và làm mới quyền WebSocket. Sau khi accept, FE gọi lại `/auth/me` và tải lại quyền/danh sách thành viên.

### 6.3 Quản trị công ty, người dùng và audit

Mọi danh sách dưới đây trả `PageResponse<T> = { content, page, size, totalElements, totalPages, totalCapped }`. Dùng `page` từ 0, `size` tối đa 100. Tham số `sort` bị từ chối với 400, BE áp dụng thứ tự cố định.

| Method & Path | Query / Request | Response | Quyền |
|---|---|---|---|
| `GET /api/v1/admin/companies` | `?page&size&status&keyword` | `200 PageResponse<AdminCompanyView>` | `SYSTEM:company.view_all` |
| `POST /api/v1/admin/companies/{companyId}/suspend` | — | `204` | `SYSTEM:company.suspend` |
| `POST /api/v1/admin/companies/{companyId}/reactivate` | — | `204` | `SYSTEM:company.suspend` |
| `GET /api/v1/admin/users` | `?page&size&status&keyword` | `200 PageResponse<AdminUserView>` | `SYSTEM:user.suspend` |
| `POST /api/v1/admin/users/{userId}/suspend` | — | `204` | `SYSTEM:user.suspend` |
| `POST /api/v1/admin/users/{userId}/reactivate` | — | `204` | `SYSTEM:user.suspend` |
| `GET /api/v1/admin/audit-logs` | `?companyId&workspaceId&actorUserId&action&entityType&entityId&from&to&q&page&size` | `200 PageResponse<AuditView>` | `SYSTEM:audit.view_all` |
| `GET /api/v1/companies/{companyId}/audit-logs` | `?workspaceId&actorUserId&action&entityType&entityId&from&to&q&page&size` | `200 PageResponse<AuditView>` | `COMPANY:audit.view` |

- `AdminCompanyView` gồm `{ id, name, taxCode, ownerUserId, ownerEmail, ownerFullName, status, createdAt }`.
- `AdminUserView` gồm `{ id, email, fullName, status, emailVerifiedAt, companyId, companyName, systemRoles, createdAt }`. Chưa có công ty thì các trường công ty là `null`. `systemRoles` là mảng mã role đang ACTIVE.
- `AuditView` giữ `{ id, actorUserId, companyId, workspaceId, action, entityType, entityId, details, correlationId, occurredAt }`, bổ sung `actorName`, `actorEmail`, `companyName`, `workspaceName`, `entityLabel` và `detailLabels: Record<string, string>`. Các tên/nhãn có thể null khi không áp dụng, đối tượng không còn hoặc không nhận diện được; detailLabels luôn là map (rỗng `{}` nếu không giải mã được). `details` JSON gốc và mọi UUID cũ giữ nguyên.
- Audit `q` là optional: trim, rỗng bỏ qua, tối đa 100 ký tự (vượt trả 400), tìm không phân biệt hoa thường theo họ tên/email người thao tác, action hoặc entityType; `!`, `%`, `_` được hiểu literal. UUID chuẩn lọc chính xác actorUserId/entityId/workspaceId; endpoint admin còn khớp companyId. Endpoint công ty luôn giữ companyId theo path, tham số companyId từ query không thể mở rộng phạm vi.
- Nhãn audit được tra hàng loạt sau phân trang, chỉ cho ID xuất hiện trên trang hiện tại, không JOIN bảng nghiệp vụ vào truy vấn phân trang/count. Dữ liệu audit cũ có nhãn ngay mà không migrate/backfill. Tên phản ánh dữ liệu hiện tại trong DB, không phải snapshot tại thời điểm ghi log. Giữ timeout 5 giây, thứ tự và capped count cũ.
- `detailLabels` giải mã `toUserId`/`fromUserId` thành `Họ tên (email)`, `batchId` thành `Lô <mã lô>`, `workspaceId` thành tên workspace; UUID hỏng/đối tượng thiếu được bỏ qua. `entityLabel` giải mã đúng theo entityType và action (gồm MEMBER_ROLES_CHANGED, các hành động WORKSPACE/PRODUCTION dùng chung entityType), tên/mã sản phẩm, chu kỳ, chứng nhận mới nhất, file và nghiệp vụ cung ứng/vận tải. Mapping chưa chọn sản phẩm đích hiển thị `<mã nguồn> → Chờ chọn khi duyệt`. AUTH_SESSION là `Phiên đăng nhập`; KAFKA_TOPIC lấy `details.topic` nếu có.
- Danh sách công ty/người dùng sắp xếp `createdAt DESC, id DESC`. audit sắp xếp `occurredAt DESC, id DESC`.
- `keyword` tìm chuỗi không phân biệt hoa thường, tối đa 100 ký tự, theo tên/mã số thuế công ty hoặc email/họ tên người dùng. `status` nhận đúng enum tương ứng.
- Audit: action/entityType được trim, bỏ qua khi rỗng, tối đa 100 ký tự; enum/độ dài query sai trả 400. Tổng audit capped 10.000, totalCapped=true nếu vượt. Bộ lọc audit so khớp chính xác. `from`, `to` là ISO-8601 Instant và tính cả hai biên, `from > to` trả 400. API audit công ty luôn khóa cứng `companyId` theo path.
- Cấm tự khóa tài khoản đang thao tác (422). Khóa user thu hồi mọi phiên với ADMIN_REVOKE và ngắt WebSocket. Khóa công ty ngắt WebSocket các thành viên, quyền công ty bị kiểm tra lại qua trạng thái ACTIVE.
- Các endpoint admin hoạt động ngoài CompanyGuard trên FE. không yêu cầu admin có công ty.

### 6.4 Rate limit

| Nhóm | Phạm vi | Khóa | Mặc định |
|---|---|---|---|
| Auth | `POST /auth/login`, `/auth/register`, `/auth/refresh`, `/auth/password-reset/**` dưới `/api/v1` | IP kết nối | 60 lần / 15 phút |
| Public trace | `/api/v1/public/trace/**` gồm QR và PDF | IP kết nối | 120 lần / phút |
| GPS | `POST /api/v1/trips/{tripId}/gps` | userId đã xác thực | 120 request / phút |
| Search | GET có q/keyword; company/workspace discover; admin companies/users/audit-logs; company audit-logs | userId đã xác thực, nếu chưa có thì IP | 120 request / phút |

Quá giới hạn trả 429 với `application/problem+json` và header `Retry-After` tính bằng giây. FE chờ theo header, không tự gọi lại liên tục. Ngưỡng cấu hình qua `app.rate-limit.*`, `APP_RATE_LIMIT_ENABLED`, `APP_RATE_LIMIT_{AUTH|PUBLIC_TRACE|GPS|SEARCH}_{LIMIT|WINDOW}`. Window dùng ISO-8601 Duration như `PT1M`.

Redis dùng Lua atomic. Khi Redis lỗi, BE dùng bộ đếm theo từng instance với dung lượng tối đa `APP_RATE_LIMIT_FALLBACK_CAPACITY` (mặc định 20.000 khóa). nếu đầy thì request với khóa mới được đi tiếp. Không tin trực tiếp header X-Forwarded-For do client tự gửi.

### 6.5 Xem và replay DLT

Cần quyền `SYSTEM:audit.view_all`. Chỉ chấp nhận ba cặp topic cố định.

| DLT | Topic đích |
|---|---|
| `domain.events.dlt` | `domain.events` |
| `gps.telemetry.dlt` | `gps.telemetry` |
| `ai.extraction.dlt` | `ai.extraction` |

| Method & Path | Request | Response |
|---|---|---|
| `GET /api/v1/admin/dlt/{topic}` | `?limit=20`, chấp nhận 1..50, ngoài miền trả 400 | `200 DltRecordView[]` |
| `POST /api/v1/admin/dlt/{topic}/replay` | `{ records: [{ partition, offset }] }`, 1..20 phần tử | `200 { topic, targetTopic, replayedCount, skippedCount }` |

`DltRecordView` gồm `{ topic, partition, offset, key, timestamp, headers, payloadPreview }`. Timestamp là epoch milliseconds. headers là object tên header tới mảng giá trị. Preview tối đa 2.000 code point, lọc control characters và che các trường nhạy cảm trong JSON/header. Các topic khác trả 422. Topic chưa có partition trả `[]`. consumer đọc thủ công và không commit offset.

Replay đọc đúng vị trí đã chọn, bỏ qua vị trí không tồn tại và phần tử trùng. Gửi lại key/value/header gốc vào topic đích, chờ Kafka xác nhận tối đa 5 giây cho mỗi bản ghi và ghi audit DLT_REPLAYED. Consumer hiện có tiếp tục chịu trách nhiệm idempotency. Nếu xác nhận Kafka thất bại/hết thời gian, BE ghi nhận số đã xác nhận và trả 503. có thể đã giao một phần hoặc Kafka hoàn tất muộn, cần kiểm tra trước khi retry.

### 6.6 Các API còn chờ ngoài Sprint 6

| Hạng mục | Thực trạng | Trạng thái |
|---|---|---|
| Chi tiết Workspace theo ID | Dùng danh sách workspace hoặc `actor.workspaces` | Chờ BE bổ sung |
| Quyền hiệu lực của user | `/access/permissions` là danh mục quyền | Chờ BE bổ sung |
| Lịch sử AI Extract Job | Hiện có POST và GET theo jobId | Chờ BE bổ sung |
| Tổng hợp KPI Dashboard | Chưa có endpoint tổng hợp | Chờ BE bổ sung |
