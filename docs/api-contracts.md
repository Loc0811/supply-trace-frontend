# Contract API & Khoảng trống Backend (`supply-trace-frontend`)

> **Đây là tài liệu DUY NHẤT trong bộ `docs/` được phép cập nhật dần** khi phía Backend bổ sung các API còn thiếu (Mục 6) hoặc hoàn thiện BE Sprint 6. Mọi đường dẫn dưới đây đã được đối chiếu trực tiếp với **28 Controller** và toàn bộ `*Dtos.java` trong `../supply-trace-backend/src/main/java/com/supplytrace/`.

---

## 1. Quy ước chung

- **Base URL:** Prefix `/api/v1` (mặc định qua Vite proxy tới `http://localhost:8080`). Khi đặt `VITE_API_BASE_URL`, chỉ đặt origin (ví dụ `http://localhost:8080`), **không** nối `/api/v1`.
- **Kiểu định danh & ngày giờ:** Mọi ID là `UUID` (`string`); thời điểm là ISO-8601 `Instant` (`2026-12-28T07:00:00Z`); ngày là `YYYY-MM-DD` (`LocalDate`).
- **Phân trang (`PageResponse<T>`):** Query params `?page=0&size=20&sort=...` (0-indexed). Response luôn có `{ content, page, size, totalElements, totalPages }`.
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
| `GET /api/v1/auth/me` | `{ user, systemRoles, company, bundles, workspaces: [{ id, name, workspace_company_id }] }` |
| `GET /api/v1/access/permissions` | `Array<{ code, scope, description, bundle_code?: 'SUPPLY' \| 'TRANSPORT' \| 'DISTRIBUTION' \| null }>`; `bundle_code` vắng/null là quyền không phụ thuộc gói |
| `GET /api/v1/companies/{companyId}/bundles` | `Array<{ code, name, enabled }>` |
| `GET /api/v1/companies/{companyId}/members` | `PageResponse<{ id, user_id, status, joined_at, left_at, email, full_name, roles: Array<{ id, name, status, is_system_default }> }>`; `roles` rỗng khi chưa gán vai trò, gồm cả vai trò `INACTIVE` đang được gán |
| `GET /api/v1/companies/{companyId}/join-requests` | `PageResponse<{ id, user_id, message, status, created_at, reviewed_by, reviewed_at, full_name }>` |
| `GET /api/v1/workspaces` | `PageResponse<{ id, name, description, status, owner_company_id, owner_company_name }>`; chỉ trả workspace `ACTIVE` công ty đang tham gia |
| `GET /api/v1/workspaces/discover` | `PageResponse<{ id, name, description, owner_company_id, owner_company_name, created_at, partner_count, relation_status }>`; `relation_status`: `NONE` / `PENDING` / `ACTIVE` / `SUSPENDED`; `partner_count` đếm các công ty tham gia `ACTIVE` (gồm công ty chủ quản) |
| `GET /api/v1/workspaces/my-join-requests` | `PageResponse<{ id, workspace_id, workspace_name, owner_company_name, message, status, created_at, reviewed_at }>`; `status`: `PENDING` / `APPROVED` / `REJECTED`; `message`, `reviewed_at` có thể `null` |
| `GET /api/v1/workspaces/{workspaceId}/companies` | `PageResponse<{ id, company_id, name, status, joined_at, left_at, permissions: string[], bundles: BundleCode[] }>` (`id` là `workspaceCompanyId`, `permissions` là trần quyền trong workspace, `bundles` là các gói đang bật của từng công ty) |
| `GET /api/v1/workspaces/{workspaceId}/join-requests` | `PageResponse<{ id, company_id, name, status, message, requested_by, created_at }>` |
| `GET /api/v1/workspaces/{workspaceId}/members` | `PageResponse<{ id, company_membership_id, user_id, full_name, status, roles: Array<{ id, name, status }> }>` (`id` là `workspaceMembershipId`; trạng thái thành viên `ACTIVE` / `REVOKED`; chưa trả email) |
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
| `GET /api/v1/auth/me` | — | `200 ActorContext` | `company` có thể `null`; khi có gồm `{ companyId, membershipId, owner }` |
| `GET /api/v1/access/permissions` | — | `200 List` | Danh mục định nghĩa quyền (`SYSTEM`/`COMPANY`/`WORKSPACE`), **không phải** tập quyền hiệu lực của user; có `bundle_code?: BundleCode \| null` để xác định gói phụ thuộc |
| `GET /api/v1/companies/{companyId}/roles` | `?page&size` | `200 PageResponse<RoleView>` | `RoleView: { id, name, status, systemDefault, permissions }` |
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
| `GET /api/v1/companies/{companyId}` | — | `200 CompanyView` | `{ id, name, taxCode, ownerUserId, status }` |
| `PATCH /api/v1/companies/{companyId}` | `{ name?, taxCode? }` | `200 CompanyView` | Đổi tên kích hoạt xóa cache Public QR (6.2) |
| `POST /api/v1/companies/{companyId}/join-requests` | `{ message? }` | `201 { id, status }` | Người ngoài gửi bằng `companyId` (UUID) |
| `GET /api/v1/companies/{companyId}/join-requests` | `?page&size` | `200 PageResponse` | Trả `snake_case`; dành cho `COMPANY:member.manage` |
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
| `GET /api/v1/workspaces` | `?page&size` | `200 PageResponse` | Trả `snake_case`, gồm `owner_company_name`; **hiện chưa có `GET /workspaces/{workspaceId}`** |
| `GET /api/v1/workspaces/discover` | `?q&page&size` | `200 PageResponse` | Workspace và công ty chủ quản phải `ACTIVE`, loại workspace công ty mình sở hữu; `q` tìm tên/mô tả/tên công ty hoặc UUID chính xác, không phân biệt hoa/thường với chuỗi văn bản; trả `relation_status` của công ty hiện tại; sắp xếp mới nhất trước |
| `GET /api/v1/workspaces/my-join-requests` | `?page&size` | `200 PageResponse` | Lịch sử yêu cầu tham gia của công ty hiện tại; gồm tên workspace, công ty chủ quản và kết quả duyệt; sắp xếp mới nhất trước |
| `PATCH /api/v1/workspaces/{workspaceId}` | `{ name?, description? }` | `200 WorkspaceView` | Đổi tên kích hoạt xóa cache Public QR |
| `POST /api/v1/workspaces/{workspaceId}/join-requests` | `{ message? }` | `201 { id, status }` | Công ty khác xin vào workspace; đã có yêu cầu `PENDING` → `409`, detail `A pending join request already exists for this workspace.` |
| `GET /api/v1/workspaces/{workspaceId}/join-requests` | `?page&size` | `200 PageResponse` | Trả `snake_case` |
| `POST /api/v1/workspaces/{workspaceId}/join-requests/{requestId}/approve` | — | `204` | Khi duyệt, BE tự thêm người gửi (`requested_by`) vào thành viên workspace nếu người đó vẫn là nhân viên `ACTIVE` của công ty xin tham gia. |
| `POST /api/v1/workspaces/{workspaceId}/join-requests/{requestId}/reject` | — | `204` | — |
| `GET /api/v1/workspaces/{workspaceId}/companies` | `?page&size` | `200 PageResponse` | Trả `snake_case`, gồm `id` (`workspaceCompanyId`), `permissions` và `bundles: BundleCode[]` của từng công ty. |
| `GET /api/v1/workspaces/{workspaceId}/my-permissions` | — | `200 string[]` | Trần quyền của chính công ty trong workspace. Yêu cầu `canManageWorkspacePeople` như màn Vai trò. Mảng rỗng khi công ty chưa được cấp quyền nào. |
| `PUT /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/permissions` | `{ permissions: string[] }` | `204` | Thiết lập trần quyền (ceiling) cho công ty đối tác |
| `POST /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/suspend` | — | `204` | — |
| `POST /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/remove` | — | `204` | — |
| `POST /api/v1/workspaces/{workspaceId}/companies/{workspaceCompanyId}/reactivate` | — | `204` | — |
| `GET /api/v1/workspaces/{workspaceId}/members` | `?page&size` | `200 PageResponse` | Trả `snake_case` nhân sự của công ty mình trong workspace |
| `POST /api/v1/workspaces/{workspaceId}/members` | `{ companyMembershipId }` | `201 { id, status }` | Cử nhân viên vào workspace |
| `DELETE /api/v1/workspaces/{workspaceId}/members/{workspaceMembershipId}` | — | `204` | Gỡ nhân viên khỏi workspace |

### 4.3 Catalog, Production, Storage & Certification (FE Sprint 2)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `GET /api/v1/units` | `?page&size` | `200 PageResponse<UnitView>` | `{ id, code, name, allowsFraction, active }` |
| `POST /api/v1/units` | `{ code, name, allowsFraction }` | `201 UnitView` | Yêu cầu `SYSTEM:unit.manage` (FE Sprint 6) |
| `PATCH /api/v1/units/{unitId}` | `{ code?, name?, allowsFraction?, active? }` | `200 UnitView` | Yêu cầu `SYSTEM:unit.manage` (FE Sprint 6) |
| `GET /api/v1/companies/{companyId}/locations` | `?page&size` | `200 PageResponse<LocationView>` | Địa điểm thuộc Company; có trường optional `workspaceId` |
| `POST /api/v1/companies/{companyId}/locations` | `{ workspaceId?, name, address, latitude?, longitude? }` | `201 LocationView` | — |
| `PATCH /api/v1/companies/{companyId}/locations/{locationId}` | `{ workspaceId?, name?, address?, latitude?, longitude?, status?, clearCoordinates? }` | `200 LocationView` | `status: ACTIVE \| INACTIVE` |
| `GET /api/v1/companies/{companyId}/supplier-products` | `?page&size` | `200 PageResponse<SupplierView>` | Path thật là `supplier-products` |
| `POST /api/v1/companies/{companyId}/supplier-products` | `{ code, name, description? }` | `201 SupplierView` | — |
| `PATCH /api/v1/companies/{companyId}/supplier-products/{productId}` | `{ code?, name?, description?, status? }` | `200 SupplierView` | Đổi tên kích hoạt xóa cache Public QR |
| `GET /api/v1/workspaces/{workspaceId}/products` | `?page&size` | `200 PageResponse<WorkspaceView>` | `{ id, workspaceId, code, name, unitId, specification, status, version }` |
| `POST /api/v1/workspaces/{workspaceId}/products` | `{ code, name, unitId, specification? }` | `201 WorkspaceView` | — |
| `PATCH /api/v1/workspaces/{workspaceId}/products/{productId}` | `{ code?, name?, unitId?, specification?, status? }` | `200 WorkspaceView` | Đổi tên kích hoạt xóa cache Public QR |
| `GET /api/v1/companies/{companyId}/supplier-products/{productId}/mapping-workspaces` | — | `200 MappingWorkspace[]` | Trả các không gian công ty tham gia với `workspaceId, workspaceName, ownerCompanyName, canRequest, hasPendingProposal, approvedCount`. Chọn được khi `canRequest && !hasPendingProposal`, kể cả khi đã có liên kết được duyệt. |
| `POST /api/v1/companies/{companyId}/supplier-products/{productId}/mapping-proposals` | `{ workspaceIds: UUID[] }` | `201 MappingView[]` | Gửi 1–50 ID trong một giao dịch. BE loại ID trùng và tạo một lời mời `PENDING` chưa gắn đích cho mỗi không gian, kể cả tự cung cấp. Công ty phải có gói `SUPPLY`, sản phẩm nguồn phải `ACTIVE` và người gửi cần `WORKSPACE:mapping.request` ở từng không gian. Thiếu quyền (`403`), trùng lời mời chờ duyệt (`409`) hoặc sản phẩm ngừng hoạt động (`422`) thì không gửi cả đợt. |
| `GET /api/v1/workspaces/{workspaceId}/product-mappings` | `?page&size` | `200 PageResponse<MappingView>` | Chủ không gian xem tất cả, đối tác chỉ xem đề xuất của công ty mình. Mọi thao tác trả cùng cấu trúc `MappingView` gồm `id, workspaceId, status, requestedBy, requestedAt, approvedBy, approvedAt, reviewNote`, thông tin nguồn `supplierCompanyId, supplierCompanyName, supplierProductId, supplierProductCode, supplierProductName, supplierProductDescription, supplierProductStatus` và thông tin đích `workspaceProductId, workspaceProductCode, workspaceProductName, workspaceProductStatus, unitId, unitCode, unitName`. Toàn bộ trường đích có thể là `null` khi chưa gắn sản phẩm. |
| `POST /api/v1/workspaces/{workspaceId}/product-mappings` | `{ supplierProductId }` | `201 MappingView` | Gửi đề xuất cho một không gian theo cùng quy tắc với `mapping-proposals`. Chỉ nhận ID sản phẩm nguồn, không tự duyệt. |
| `POST /api/v1/workspaces/{workspaceId}/product-mappings/{mappingId}/approve` | `{ workspaceProductId?, newWorkspaceProduct?: { code, name, unitId, specification? }, note? }` | `200 MappingView` | Duyệt `PENDING` với `WORKSPACE:mapping.approve`. Bắt buộc chọn đúng một cách, dùng sản phẩm có sẵn hoặc tạo mới trong cùng giao dịch. Tạo mới cần thêm `WORKSPACE:product.manage` (`403` nếu thiếu). `specification` chứa `description, grade, variety, origin, packaging, netWeight, ingredients, storageInstructions, certificationStandard`. Trả `422` nếu gửi cả hai, thiếu đích hoặc sản phẩm ngừng hoạt động, `404` nếu đích ngoài không gian, `409` nếu trùng cặp hoặc mã sản phẩm. |
| `POST /api/v1/workspaces/{workspaceId}/product-mappings/{mappingId}/reject` | `{ note? }` | `200 MappingView` | Từ chối đề xuất `PENDING` kể cả khi chưa có đích. Chỉ gửi ghi chú. `note` tối đa 2.000 ký tự cho cả duyệt, từ chối và ngừng liên kết. |
| `POST /api/v1/workspaces/{workspaceId}/product-mappings/{mappingId}/disable` | `{ note? }` | `200 MappingView` | Chỉ ngừng liên kết `APPROVED`. Từ chối và ngừng đều cần `WORKSPACE:mapping.approve`. Gửi lại sau `REJECTED` / `DISABLED` tạo bản ghi mới, giữ lịch sử cũ. |
| `GET /api/v1/companies/{companyId}/production-cycles` | `?page&size` | `200 PageResponse<CycleView>` | `productionType: CROP \| LIVESTOCK \| AQUACULTURE \| PACKAGING_BATCH` |
| `POST /api/v1/companies/{companyId}/production-cycles` | `{ supplierProductId, name, productionType, locationId?, startedOn, expectedEndOn? }` | `201 CycleView` | — |
| `PATCH /api/v1/companies/{companyId}/production-cycles/{cycleId}` | `{ name?, locationId?, expectedEndOn?, endedOn?, status?, version? }` | `200 CycleView` | `status: ACTIVE \| COMPLETED \| CANCELLED` |
| `GET /api/v1/companies/{companyId}/activity-types` | `?page&size` | `200 PageResponse<TypeView>` | — |
| `POST /api/v1/companies/{companyId}/activity-types` | `{ code, name }` | `201 TypeView` | — |
| `PATCH /api/v1/companies/{companyId}/activity-types/{activityTypeId}` | `{ name?, status? }` | `200 TypeView` | — |
| `GET /api/v1/companies/{companyId}/activity-types/{activityTypeId}/versions` | `?page&size&sort=versionNumber,desc` | `200 PageResponse<VersionView>` | — |
| `POST /api/v1/companies/{companyId}/activity-types/{activityTypeId}/versions` | `{ fieldSchema }` | `201 VersionView` | `fieldSchema: { fields: [{ key, label, type, required, options?, publicTrace? }] }` (`string\|number\|date\|boolean\|enum`, tối đa 20 field) |
| `GET /api/v1/companies/{companyId}/production-cycles/{cycleId}/journals` | `?page&size` | `200 PageResponse<JournalView>` | Gồm `latestRevision` và `publishedRevision` |
| `POST /api/v1/companies/{companyId}/production-cycles/{cycleId}/journals` | `{ activityTypeVersionId, occurredAt, data, status, fileIds?, amendmentReason? }` | `201 JournalView` | `status: DRAFT \| SUBMITTED` |
| `GET /api/v1/companies/{companyId}/journals/{journalId}/revisions` | `?page&size` | `200 PageResponse<RevisionView>` | Lịch sử bản sửa, sắp xếp theo `revisionNumber` giảm dần |
| `POST /api/v1/companies/{companyId}/journals/{journalId}/revisions` | `JournalInput` | `201 JournalView` | Tạo phiên bản đính chính mới |
| `POST /api/v1/companies/{companyId}/journals/{journalId}/revisions/{revisionId}/submit` | — | `200 JournalView` | — |
| `POST /api/v1/companies/{companyId}/journals/{journalId}/revisions/{revisionId}/approve` | `{ note? }` | `200 JournalView` | — |
| `POST /api/v1/companies/{companyId}/journals/{journalId}/revisions/{revisionId}/reject` | `{ note? }` | `200 JournalView` | — |
| `POST /api/v1/companies/{companyId}/files/presign-upload` | `{ filename, contentType, sizeBytes }` | `201 { fileId, uploadUrl, expiresAt, headers }` | Bước 1/3 upload; tiếp theo `PUT uploadUrl` không gắn Bearer |
| `POST /api/v1/companies/{companyId}/files/{fileId}/verify` | — | `200 FileView` | Bước 3/3 xác minh file đã lên S3/MinIO |
| `GET /api/v1/companies/{companyId}/files/{fileId}/download-url` | — | `200 { fileId, downloadUrl, expiresAt }` | Lấy link tải tạm xem PDF chứng nhận / ảnh POD |
| `GET /api/v1/companies/{companyId}/certificates` | `?page&size` | `200 PageResponse<CertificateView>` | Gồm `currentlyValid`, `latestRevision`, `publishedRevision`, `revokedAt`; thêm `scope: SUPPLY \| TRANSPORT \| DISTRIBUTION` cố định ở cấp chứng nhận |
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
| `GET /api/v1/workspaces/{workspaceId}/supply-orders` | `?page&size` | `200 PageResponse<OrderView>` | — |
| `GET /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}` | — | `200 OrderView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders` | `{ workspaceProductId, code?, selectionMethod, shippingResponsibility, requestedQuantity, bidDeadline?, deliveryDeadline? }` | `201 OrderView` | **`@Idempotent`**; `DIRECT\|BIDDING`, `SUPPLIER_ARRANGED\|BUYER_PICKUP` |
| `PATCH /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}` | `ProcurementDtos.Update` | `200 OrderView` | Chỉ khi đang `DRAFT` |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/publish` | — | `200 OrderView` | Phát hành đơn |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/switch-to-bidding` | `{ bidDeadline, deliveryDeadline? }` | `200 OrderView` | Chuyển đơn `DIRECT` sang mở thầu |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/cancel` | — | `200 OrderView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations` | `{ supplierCompanyId, supplierProductId, offeredUnitPrice, expiresAt }` | `201 InvitationView` | **`@Idempotent`** |
| `GET /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations` | `?page&size&sort` | `200 PageResponse<InvitationView>` | Bên mua xem lịch sử, nhà cung cấp chỉ xem lời mời của công ty mình. |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations/{invitationId}/cancel` | — | `200 InvitationView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations/{invitationId}/accept` | — | `200 AwardView` | **`@Idempotent`**; BE tự sinh `batchId` nguyên tử |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/invitations/{invitationId}/reject` | — | `200 InvitationView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/bids` | `{ supplierProductId, unitPrice }` | `200 BidView` | Nộp mới hoặc sửa revision giá thầu kín |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/bids/withdraw` | — | `200 BidView` | Chỉ rút khi đang nhận giá và báo giá còn `SUBMITTED`. Có thể nộp lại, giữ sản phẩm nguồn ban đầu. |
| `GET /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/bids` | `?page&size&sort` | `200 PageResponse<BidView>` | Supplier chỉ thấy giá của chính công ty mình. `BidView.revisions` chứa `id, revisionNumber, unitPrice, current, submittedBy, submittedAt`. |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/close-bidding` | — | `200 OrderView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/reopen-bidding` | `{ bidDeadline, deliveryDeadline? }` | `200 OrderView` | — |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/award` | `{ bidId }` | `201 AwardView` | **`@Idempotent`**; path số ít `/award`; BE tự tạo batch |
| `POST /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/awards/{awardId}/revoke` | `{ reason, reopenMode, newBidDeadline?, newDeliveryDeadline? }` | `200 AwardView` | **`@Idempotent`**; `reopenMode: OPEN_DIRECT\|OPEN_FOR_BIDDING\|BIDDING_CLOSED` |
| `GET /api/v1/workspaces/{workspaceId}/supply-orders/{orderId}/awards` | `?page&size&sort` | `200 PageResponse<AwardView>` | Lịch sử `ACTIVE / REVOKED` kèm `batchId`, thời điểm lựa chọn, thời điểm và lý do thu hồi. Nhà cung cấp chỉ xem quyết định của công ty mình. |
| `GET /api/v1/companies/{companyId}/batches` | `?page&size` | `200 PageResponse<BatchView>` | Không có `POST /batches`; lô do BE tạo khi award |
| `GET /api/v1/companies/{companyId}/batches/{batchId}` | — | `200 BatchView` | — |
| `GET /api/v1/workspaces/{workspaceId}/batches` | `?page&size` | `200 PageResponse<BatchView>` | Góc nhìn Workspace nhận hàng |
| `GET /api/v1/workspaces/{workspaceId}/batches/{batchId}` | — | `200 BatchView` | — |
| `PATCH /api/v1/companies/{companyId}/batches/{batchId}/preparation` | `{ productionCycleId?, preparedQuantity? }` | `200 BatchView` | — |
| `PUT /api/v1/companies/{companyId}/batches/{batchId}/certificates` | `{ certificateRevisionIds: UUID[] }` | `200 BatchView` | Method là `PUT` (thay thế danh sách) |
| `POST /api/v1/companies/{companyId}/batches/{batchId}/ready` | — | `200 BatchView` | Bắt buộc `requestedQuantity <= preparedQuantity <= requestedQuantity * 1.1` (dự phòng hao hụt tối đa +10%). |

### 4.5 Transport & Receiving (FE Sprint 4)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `GET /api/v1/companies/{companyId}/vehicles` | `?page&size` | `200 PageResponse<VehicleView>` | `{ id, companyId, plateNumber, capacityKg, status }` |
| `POST /api/v1/companies/{companyId}/vehicles` | `{ plateNumber, capacityKg? }` | `201 VehicleView` | Biển số được BE chuẩn hóa |
| `PATCH /api/v1/companies/{companyId}/vehicles/{vehicleId}` | `{ plateNumber?, capacityKg?, status? }` | `200 VehicleView` | `ACTIVE \| INACTIVE \| MAINTENANCE` |
| `POST /api/v1/trips` | `{ pickupSupplierCompanyId, pickupLocationId, selectionMethod?, bidDeadline? }` | `201 TripView` | **`@Idempotent`**; `selectionMethod` có thể `null` trong `TripSummary`/`TripView`; FE tạo chuyến chỉ gửi nhà cung cấp và kho lấy. Sau khi chốt tới `MANIFEST_LOCKED`, chọn phương thức qua `dispatch-internal` (`INTERNAL`), tạo `invitations` (`DIRECT`) hoặc `open-bidding` (`BIDDING`, kèm hạn nhận giá). |
| `GET /api/v1/trips/pickup-options` | `?page&size` | `200 PageResponse<PickupOption>` | Cần `COMPANY:supply_trip.manage` hoặc `COMPANY:pickup_trip.manage`; `{ companyId, companyName, locations: [{ id, name, address }] }`; công ty mình có gói `SUPPLY`, hoặc NCC có lô `READY` giao `BUYER_PICKUP` vào workspace công ty tổ chức sở hữu; chỉ công ty/địa điểm đang hoạt động |
| `GET /api/v1/trips/{tripId}/delivery-options` | `?page&size` | `200 PageResponse<DeliveryOption>` | Cần `canManageTrip`, chỉ `DRAFT`; `{ workspaceId, workspaceName, ownerCompanyId, ownerCompanyName, locations: [{ id, name, address }], readyBatches: [{ id, code, productCode, productName, preparedQuantity, unitCode, shippingResponsibility }] }`; kho thuộc chủ workspace, không gắn workspace khác; lô cùng NCC, đúng quyền tổ chức và trách nhiệm vận chuyển hiện có; không mở rộng quyền đọc danh mục nội bộ công ty khác |
| `GET /api/v1/trips` | `?page&size` | `200 PageResponse<TripSummary>` | Dành cho Organizer / Carrier / Driver |
| `GET /api/v1/trips/{tripId}` | — | `200 TripView` | Chi tiết đầy đủ cho bên vận hành |
| `GET /api/v1/trips/{tripId}/events` | `?page&size` | `200 PageResponse<EventView>` | Phạm vi vận hành |
| `GET /api/v1/workspaces/{workspaceId}/trips` | `?page&size` | `200 PageResponse<TripSummary>` | Góc nhìn thu hẹp cho Workspace nhận hàng |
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
| `GET /api/v1/transport-market/trips` | `?page&size` | `200 PageResponse<MarketView>` | Bổ sung `tripCode`, `estimatedDistanceKm`, `pickup: { province, address, latitude, longitude }`, `stops: [{ sequenceNumber, province, address, latitude, longitude, transportWeightKg }]`. Địa chỉ/tọa độ/tải/khoảng cách có thể `null`; khoảng cách là tổng đường thẳng nối các điểm, không phải đường bộ. Giữ các trường `pickupProvince`, `destinationProvinces`, `stopCount`, `transportWeightKg`, `bidDeadline`. Không công khai tên khách hàng/kho, sản phẩm hoặc giá hàng. |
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
| `GET /api/v1/workspaces/{workspaceId}/inventory/entries` | `?page&size` | `200 PageResponse<EntryView>` | Path thật là `/inventory/entries` |
| `GET /api/v1/workspaces/{workspaceId}/inventory/summary` | — | `200 { label, groups }` | `groups` gồm `workspace_product_id`, `product_code`, `product_name`, `unit_id`, `unit_code`, `unit_name`, `total_received_quantity`; tổng lượng thực nhận theo sản phẩm và đơn vị |

### 4.6 Public Trace & Notifications (FE Sprint 5)

| Method & Path | Payload chính | Response / Status | Ghi chú |
|---|---|---|---|
| `GET /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication` | — | `200 Publication` | `{ id, batchId, publicToken, status, revisionNumber, publishedAt, publicUrl }` |
| `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication` | — | `200 Publication` | **`@Idempotent`**; chỉ cho phép khi `batches.status = RECEIVED` và `receivedQuantity > 0` |
| `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication/suspend` | — | `200 Publication` | Tạm ngừng mã QR |
| `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/trace-publication/resume` | — | `200 Publication` | Mở lại mã QR |
| `GET /api/v1/public/trace/{token}` | — | `200 PublicView` | **`permitAll()`**, gọi **không Bearer**; `{ token, revisionNumber, publishedAt, names, history }`; token sai/tạm ngừng → `404`; `history.certificates[]` và `history.companyCertificates[]` thêm `scope: SUPPLY \| TRANSPORT \| DISTRIBUTION`, có thể thiếu hoặc `null` trong bản công bố cũ; không tự gán phạm vi khi đơn vị sở hữu không xác định rõ |
| `GET /api/v1/public/trace/{token}/certificates/{certificateId}/pdf` | — | `200 application/pdf` | **`permitAll()`**, gọi **không Bearer**; xem trực tiếp (`Content-Disposition: inline`, `Cache-Control: no-store`); chứng nhận phải thuộc bản truy xuất công khai, token sai/tạm ngừng hoặc không có PDF → `404` |
| `GET /api/v1/public/trace/{token}/qr` | — | `200 image/png` | **`permitAll()`**, gọi **không Bearer**; ảnh QR PNG 360×360 |
| `GET /api/v1/notifications` | `?unreadOnly=false&page=0&size=20` | `200 PageResponse<NotificationView>` | Dùng `unreadOnly=true&size=1` lấy `totalElements` làm badge số chưa đọc |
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

## 6. Khoảng trống & API chờ Backend bổ sung *(khu vực cập nhật dần)*

FE tiếp tục triển khai các phần đã có contract ở Mục 4–5; khi thợ BE bổ sung endpoint mới cho các mục dưới đây, cập nhật trực tiếp vào bảng này để FE nối vào:

| Hạng mục | Thực trạng BE hiện tại | Cách xử lý trên FE trước khi BE bổ sung | Trạng thái |
|---|---|---|---|
| **Chi tiết 1 Workspace theo ID** (`GET /api/v1/workspaces/{workspaceId}`) | `WorkspaceController` hiện chỉ có `GET /api/v1/workspaces` (list) và `PATCH /{workspaceId}` | Đọc tạm từ `GET /api/v1/workspaces` hoặc `actor.workspaces` trong `/auth/me` | Chờ BE bổ sung |
| **Tìm công ty công khai** | `CompanyController` chưa có endpoint tìm/liệt kê công ty cho người ngoài | Form gia nhập công ty nhập trực tiếp `companyId` (UUID) | Chờ BE bổ sung |
| **Lịch sử yêu cầu gia nhập của chính user** | `GET /companies/{id}/join-requests` chỉ dành cho `COMPANY:member.manage` | Hiển thị xác nhận ngay sau khi gửi và nút tải lại `/auth/me` | Chờ BE bổ sung |
| **Quyền hiệu lực của user** | `/auth/me` trả `company`, `bundles`, `workspaces`, `systemRoles`; `/access/permissions` chỉ là catalog | Điều hướng theo `bundles`/`company.owner`/`systemRoles`, xử lý `403` từ BE | Chờ BE bổ sung |
| **Liệt kê lịch sử AI Extract Job** | `ExtractionController` chỉ có `POST` và `GET /{jobId}` | Lưu tạm `jobId` gần nhất theo `companyId` (sessionStorage) để theo dõi nếu reload | Chờ BE bổ sung |
| **Tổng hợp KPI Dashboard** | Chưa có endpoint tổng hợp doanh thu / đếm đơn | Dashboard hiển thị thông tin thật (hồ sơ công ty, bundles, workspaces, lối tắt) | Chờ BE bổ sung |
| **Đặt lại mật khẩu & Xác minh email** (BE Sprint 6 — `S6-03`) | Chưa có controller (`account_tokens`) | Triển khai ở `FE6-01`, `FE6-02` sau khi BE6 chốt | Chờ BE Sprint 6 |
| **Chuyển chủ sở hữu công ty** (BE Sprint 6 — `S6-02`) | Chưa có controller (`ownership_transfer_requests`) | Triển khai ở `FE6-03` sau khi BE6 chốt | Chờ BE Sprint 6 |
| **Quản trị `SYSTEM_ADMIN`, Audit Logs & DLT Replay** (BE Sprint 6 — `S6-04`, `S6-06`) | Chưa có module `admin` (riêng `UnitController` đã có `POST`/`PATCH` cần `SYSTEM:unit.manage`) | Triển khai ở `FE6-04`, `FE6-05` sau khi BE6 chốt (đặt `/admin` ngoài `CompanyGuard`) | Chờ BE Sprint 6 |
