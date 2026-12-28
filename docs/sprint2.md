# FE Sprint 2 — Danh mục, Sản xuất động & Chứng nhận AI PDF

## 1. Mục tiêu

Hoàn thiện toàn bộ lớp dữ liệu nền về kho bãi/địa điểm, sản phẩm, ánh xạ sản phẩm Supplier ↔ Workspace, chu kỳ & nhật ký sản xuất theo schema động, upload tệp trực tiếp lên MinIO/R2 và quy trình chứng nhận kết hợp gợi ý AI Anthropic.

- **Phụ thuộc:** FE Sprint 1; BE Sprint 2 (`catalog`, `production`, `storage`, `certification`) và STOMP `/ws` (BE Sprint 5) cho kết quả AI.
- **Nhánh thực hiện:** `feat/fe-sprint-2` (commit tuần tự từng task trực tiếp trên nhánh này, xong sprint merge `--no-ff` vào `main`).
- **Tài liệu tham chiếu:** [Contract API — Mục 4.3](api-contracts.md#43-catalog-production-storage--certification-fe-sprint-2).

## 2. Thứ tự task và commit (trên nhánh `feat/fe-sprint-2`)

| Task | Chức năng | Phụ thuộc | Commit đề xuất |
|---|---|---|---|
| [FE2-01](#fe2-01) | Địa điểm/Kho bãi & Tra cứu đơn vị tính | FE1-20 | `feat(catalog): quản lý địa điểm kho bãi và tra cứu đơn vị` |
| [FE2-02](#fe2-02) | Sản phẩm nhà cung cấp | FE2-01 | `feat(catalog): quản lý sản phẩm nhà cung cấp` |
| [FE2-03](#fe2-03) | Sản phẩm Workspace | FE2-02 | `feat(catalog): quản lý danh mục sản phẩm workspace` |
| [FE2-04](#fe2-04) | Ánh xạ sản phẩm (Product Mapping) | FE2-03 | `feat(catalog): đề xuất duyệt và vô hiệu hóa ánh xạ sản phẩm` |
| [FE2-05](#fe2-05) | Chu kỳ sản xuất | FE2-02 | `feat(production): quản lý chu kỳ sản xuất` |
| [FE2-06](#fe2-06) | Mẫu hoạt động động (Activity Type Versions) | FE2-05 | `feat(production): dựng mẫu hoạt động có phiên bản schema` |
| [FE2-07](#fe2-07) | Ghi nhật ký sản xuất từ schema động | FE2-06 | `feat(production): ghi nhật ký sản xuất theo mẫu động` |
| [FE2-08](#fe2-08) | Duyệt, công bố & đính chính nhật ký | FE2-07 | `feat(production): duyệt công bố và đính chính nhật ký` |
| [FE2-09](#fe2-09) | Chứng nhận & Upload PDF 3 bước | FE2-01 | `feat(certification): tạo chứng nhận từ tệp PDF đã xác minh` |
| [FE2-10](#fe2-10) | Duyệt, xem PDF & thu hồi chứng nhận | FE2-09 | `feat(certification): duyệt phiên bản và thu hồi chứng nhận` |
| [FE2-11](#fe2-11) | Gợi ý trích xuất chứng nhận bằng AI PDF | FE2-10 | `feat(certification): theo dõi job AI PDF và điền gợi ý vào form` |

## 3. Chi tiết từng task

<a id="fe2-01"></a>

### FE2-01 — Địa điểm/Kho bãi & Tra cứu đơn vị tính

- **Phụ thuộc:** FE1-20.
- **API sử dụng:** `GET /api/v1/units`, `GET/POST /api/v1/companies/{companyId}/locations`, `PATCH .../locations/{locationId}`.
- **Phạm vi file:** `features/catalog/types.ts`, `features/catalog/api/locations.api.ts`, `features/catalog/components/LocationForm.tsx`, `features/catalog/pages/LocationsPage.tsx`, `features/catalog/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Địa điểm quản lý theo `companyId`, có tùy chọn gắn `workspaceId` (từ danh sách Workspace đang tham gia) và chọn tọa độ trên bản đồ Leaflet hoặc nhập tay `latitude`/`longitude` (hỗ trợ `clearCoordinates` khi sửa).
  - Bổ sung hook đọc `GET /api/v1/units` dùng chung cho các form sản phẩm.
- **Ranh giới commit:** Chưa làm trang quản trị thêm/sửa `units` của `SYSTEM_ADMIN` (thuộc FE6).

<a id="fe2-02"></a>

### FE2-02 — Sản phẩm nhà cung cấp

- **Phụ thuộc:** FE2-01.
- **API sử dụng:** `GET/POST /api/v1/companies/{companyId}/supplier-products`, `PATCH .../supplier-products/{productId}`.
- **Phạm vi file:** `features/catalog/api/products.api.ts`, `features/catalog/components/SupplierProductForm.tsx`, `features/catalog/pages/SupplierProductsPage.tsx`, `features/catalog/types.ts`, `features/catalog/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Dùng đúng path `/supplier-products`; hỗ trợ tạo/cập nhật mã, tên, mô tả, trạng thái `ACTIVE | INACTIVE` với phân trang 0-indexed.
- **Ranh giới commit:** Chỉ xử lý danh mục sản phẩm Supplier.

<a id="fe2-03"></a>

### FE2-03 — Sản phẩm Workspace

- **Phụ thuộc:** FE2-02.
- **API sử dụng:** `GET/POST /api/v1/workspaces/{workspaceId}/products`, `PATCH .../products/{productId}`, `GET /api/v1/units`.
- **Phạm vi file:** `features/catalog/api/products.api.ts`, `features/catalog/components/WorkspaceProductForm.tsx`, `features/catalog/pages/WorkspaceProductsPage.tsx`, `features/catalog/types.ts`, `features/catalog/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Chọn `unitId` từ `GET /api/v1/units`; hỗ trợ nhập thông số chuẩn (`specification` gồm các khóa công khai như `grade`, `variety`, `origin`, `packaging`, `netWeight`, `ingredients`, `storageInstructions`, `certificationStandard`).
  - Query key cô lập theo `workspaceId`.
- **Ranh giới commit:** Chưa gộp phần ánh xạ sản phẩm.

<a id="fe2-04"></a>

### FE2-04 — Ánh xạ sản phẩm (Product Mapping)

- **Phụ thuộc:** FE2-03.
- **API sử dụng:** `GET/POST /api/v1/workspaces/{workspaceId}/product-mappings`, `POST .../approve`, `POST .../reject`, `POST .../disable`.
- **Phạm vi file:** `features/catalog/api/mappings.api.ts`, `features/catalog/components/ProductMappingList.tsx`, `features/catalog/components/ProductMappingForm.tsx`, `features/catalog/pages/WorkspaceProductsPage.tsx`, `features/catalog/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Cho phép đề xuất ánh xạ `supplierProductId ↔ workspaceProductId` (kể cả tự cung cấp nội bộ) và thực hiện đủ 3 thao tác quản trị: **Duyệt (`approve`)**, **Từ chối (`reject`)**, **Vô hiệu hóa (`disable`)** kèm ghi chú.
- **Ranh giới commit:** Không tự quy đổi đơn vị trên FE.

<a id="fe2-05"></a>

### FE2-05 — Chu kỳ sản xuất

- **Phụ thuộc:** FE2-02.
- **API sử dụng:** `GET/POST /api/v1/companies/{companyId}/production-cycles`, `PATCH .../production-cycles/{cycleId}`.
- **Phạm vi file:** `features/production/types.ts`, `features/production/api/production.api.ts`, `features/production/components/CycleForm.tsx`, `features/production/pages/ProductionPage.tsx`, `features/production/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Hỗ trợ đủ 4 loại `CROP`, `LIVESTOCK`, `AQUACULTURE`, `PACKAGING_BATCH`, chọn `supplierProductId`, `locationId`, ngày bắt đầu/dự kiến/kết thúc, trạng thái `ACTIVE | COMPLETED | CANCELLED` (truyền kèm `version` khi cập nhật).
- **Ranh giới commit:** Chưa làm mẫu hoạt động và nhật ký.

<a id="fe2-06"></a>

### FE2-06 — Mẫu hoạt động động (Activity Type Versions)

- **Phụ thuộc:** FE2-05.
- **API sử dụng:** `GET/POST /api/v1/companies/{companyId}/activity-types`, `PATCH .../activity-types/{id}`, `GET/POST .../activity-types/{id}/versions`.
- **Phạm vi file:** `features/production/api/activityTypes.api.ts`, `features/production/components/ActivityTypeList.tsx`, `features/production/components/ActivitySchemaEditor.tsx`, `features/production/pages/ProductionPage.tsx`, `features/production/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Trình tạo `fieldSchema` chuẩn `{ fields: [...] }` (tối đa 20 field, `key` khớp `[a-z][a-z0-9_]{0,49}`), hỗ trợ 5 kiểu `string | number | date | boolean | enum` (có danh sách `options` khi là `enum`), bật/tắt `required` và cờ **`publicTrace`**.
  - Version đã tạo là bất biến; chỉnh sửa tạo version mới.
- **Ranh giới commit:** Không mở rộng kiểu field ngoài 5 kiểu validator BE hỗ trợ.

<a id="fe2-07"></a>

### FE2-07 — Ghi nhật ký sản xuất từ schema động

- **Phụ thuộc:** FE2-06.
- **API sử dụng:** `GET/POST /api/v1/companies/{companyId}/production-cycles/{cycleId}/journals`, `uploadCompanyFile` (nếu đính kèm tệp).
- **Phạm vi file:** `features/production/api/journals.api.ts`, `features/production/components/DynamicJournalForm.tsx`, `features/production/components/JournalList.tsx`, `features/production/pages/ProductionPage.tsx`, `features/production/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Render input động theo `fieldSchema` của `activityTypeVersionId` đã chọn, chọn `occurredAt`, chọn lưu `DRAFT` hoặc gửi duyệt `SUBMITTED`, hỗ trợ đính kèm `fileIds` đã verify.
- **Ranh giới commit:** Chưa gộp phần duyệt/công bố và đính chính.

<a id="fe2-08"></a>

### FE2-08 — Duyệt, công bố & đính chính nhật ký

- **Phụ thuộc:** FE2-07.
- **API sử dụng:** `POST .../journals/{journalId}/revisions`, `POST .../revisions/{revisionId}/submit|approve|reject`, `GET .../files/{fileId}/download-url`.
- **Phạm vi file:** `features/production/api/journals.api.ts`, `features/production/components/JournalReviewPanel.tsx`, `features/production/pages/ProductionPage.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Phân biệt rõ `latestRevision` và `publishedRevision`; hỗ trợ nộp duyệt, duyệt/từ chối kèm ghi chú, tạo revision đính chính kèm `amendmentReason` và mở xem tệp đính kèm qua `download-url`.
- **Ranh giới commit:** Không cho phép sửa trực tiếp bản đã duyệt.

<a id="fe2-09"></a>

### FE2-09 — Chứng nhận & Upload PDF 3 bước

- **Phụ thuộc:** FE2-01.
- **API sử dụng:** `uploadCompanyFile` (`presign-upload` → `PUT` MinIO → `verify`), `GET/POST /api/v1/companies/{companyId}/certificates`, `POST .../certificates/{certId}/revisions`.
- **Phạm vi file:** `features/certifications/types.ts`, `features/certifications/api/certificates.api.ts`, `features/certifications/components/CertificateForm.tsx`, `features/certifications/pages/CertificationsPage.tsx`, `features/certifications/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Chỉ cho submit chứng nhận sau khi file PDF đã hoàn tất bước `verify` và có `fileId`; hỗ trợ lưu `DRAFT` / `SUBMITTED` và tạo revision mới.
- **Ranh giới commit:** Chưa làm bước duyệt/thu hồi và AI trích xuất.

<a id="fe2-10"></a>

### FE2-10 — Duyệt, xem PDF & thu hồi chứng nhận

- **Phụ thuộc:** FE2-09.
- **API sử dụng:** `POST .../certificates/{certId}/revisions/{revId}/submit|approve|reject`, `POST .../certificates/{certId}/revoke`, `GET .../files/{fileId}/download-url`.
- **Phạm vi file:** `features/certifications/api/certificates.api.ts`, `features/certifications/components/CertificateReviewPanel.tsx`, `features/certifications/pages/CertificationsPage.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị rõ badge `currentlyValid`, hết hạn và đã thu hồi (`revokedAt`, `revocationReason`); hỗ trợ mở xem PDF gốc bằng `getCompanyFileDownloadUrl`, duyệt/từ chối revision và thu hồi chứng nhận có lý do (kèm `ConfirmModal`).
- **Ranh giới commit:** Không xóa lịch sử chứng nhận đã thu hồi.

<a id="fe2-11"></a>

### FE2-11 — Gợi ý trích xuất chứng nhận bằng AI PDF

- **Phụ thuộc:** FE2-10.
- **API sử dụng:** `POST /api/v1/companies/{companyId}/certificates/extract-jobs`, `GET .../certificates/extract-jobs/{jobId}`, STOMP `/user/queue/notifications`.
- **Phạm vi file:** `features/certifications/api/extraction.api.ts`, `features/certifications/components/ExtractionPanel.tsx`, `features/certifications/components/CertificateForm.tsx`, `features/certifications/pages/CertificationsPage.tsx`, `features/certifications/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Dùng đúng path `/certificates/extract-jobs`; lưu tạm `jobId` gần nhất vào `sessionStorage` theo `companyId` để theo dõi lại nếu F5.
  - Nghe sự kiện `AI_EXTRACTION_COMPLETED` / `AI_EXTRACTION_FAILED` qua STOMP kết hợp fallback polling có điều kiện dừng; khi hoàn tất cho phép đổ dữ liệu gợi ý vào `CertificateForm` để người dùng rà soát và tự bấm lưu.
- **Ranh giới commit:** Không tự động lưu/duyệt chứng nhận từ kết quả AI và không gọi Anthropic trực tiếp từ trình duyệt.
