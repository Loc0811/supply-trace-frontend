# FE Sprint 3 — Đơn cung cấp, Đấu thầu & Chuẩn bị Lô

## 1. Mục tiêu

Hoàn thiện luồng đặt đơn cung cấp của Workspace (trực tiếp và đấu thầu kín nhiều vòng), chọn/thu hồi nhà cung cấp và chuẩn bị lô hàng đạt trạng thái `READY` sẵn sàng đưa lên chuyến vận chuyển.

- **Phụ thuộc:** FE Sprint 2; BE Sprint 3 (`procurement`, `batch`).
- **Nhánh thực hiện:** `feat/fe-sprint-3` (commit tuần tự từng task trực tiếp trên nhánh này, xong sprint merge `--no-ff` vào `main`).
- **Tài liệu tham chiếu:** [Contract API — Mục 4.4](api-contracts.md#44-procurement--batches-fe-sprint-3).

## 2. Thứ tự task và commit (trên nhánh `feat/fe-sprint-3`)

| Task | Chức năng | Phụ thuộc | Commit đề xuất |
|---|---|---|---|
| [FE3-01](#fe3-01) | Danh sách & Chi tiết đơn cung cấp | FE2-11 | `feat(procurement): xem danh sách và chi tiết đơn cung cấp` |
| [FE3-02](#fe3-02) | Tạo, sửa nháp, phát hành, chuyển chế độ & hủy đơn | FE3-01 | `feat(procurement): tạo phát hành chuyển chế độ và hủy đơn cung cấp` |
| [FE3-03](#fe3-03) | Mời cung cấp trực tiếp (`DIRECT`) | FE3-02 | `feat(procurement): mời và phản hồi cung cấp trực tiếp` |
| [FE3-04](#fe3-04) | Phiên đấu thầu cung cấp kín (`BIDDING`) | FE3-02 | `feat(procurement): nộp rút giá thầu kín và quản lý phiên thầu` |
| [FE3-05](#fe3-05) | Chọn nhà cung cấp trúng thầu (`award`) | FE3-03, FE3-04 | `feat(procurement): chọn nhà cung cấp và liên kết lô được tạo` |
| [FE3-06](#fe3-06) | Thu hồi & mở chọn lại nhà cung cấp | FE3-05 | `feat(procurement): thu hồi lựa chọn nhà cung cấp` |
| [FE3-07](#fe3-07) | Danh sách & Chuẩn bị lô hàng (Chu kỳ + Chứng nhận) | FE3-05, FE2-08, FE2-10 | `feat(batch): cập nhật chuẩn bị lô gắn chu kỳ và chứng nhận` |
| [FE3-08](#fe3-08) | Chốt lô sẵn sàng (`READY`) & Góc nhìn lô Workspace | FE3-07 | `feat(batch): chốt lô sẵn sàng giao và xem lô theo workspace` |

## 3. Chi tiết từng task

<a id="fe3-01"></a>

### FE3-01 — Danh sách & Chi tiết đơn cung cấp

- **Phụ thuộc:** FE2-11.
- **API sử dụng:** `GET /api/v1/workspaces/{workspaceId}/supply-orders`, `GET .../supply-orders/{orderId}`.
- **Phạm vi file:** `features/procurement/types.ts`, `features/procurement/api/orders.api.ts`, `features/procurement/components/OrderDetails.tsx`, `features/procurement/pages/SupplyOrdersPage.tsx`, `features/procurement/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị trạng thái đơn, chế độ chọn (`DIRECT | BIDDING`), trách nhiệm vận chuyển (`SUPPLIER_ARRANGED | BUYER_PICKUP`), số lượng đặt, hạn thầu/giao và `productSnapshot`.
- **Ranh giới commit:** Chưa làm tạo/sửa hoặc luồng đấu thầu.

<a id="fe3-02"></a>

### FE3-02 — Tạo, sửa nháp, phát hành, chuyển chế độ & hủy đơn

- **Phụ thuộc:** FE3-01.
- **API sử dụng:** `POST /api/v1/workspaces/{workspaceId}/supply-orders` (**`@Idempotent`**), `PATCH .../supply-orders/{orderId}`, `POST .../publish`, `POST .../switch-to-bidding`, `POST .../cancel`.
- **Phạm vi file:** `features/procurement/api/orders.api.ts`, `features/procurement/components/SupplyOrderForm.tsx`, `features/procurement/pages/SupplyOrdersPage.tsx`, `features/procurement/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Chọn sản phẩm Workspace, số lượng đặt (`> 0`), `selectionMethod`, `shippingResponsibility`, hạn chót; gắn `Idempotency-Key` khi tạo.
  - Cho phép sửa khi đang `DRAFT`, phát hành (`publish`), chuyển đơn trực tiếp sang mở thầu (`switch-to-bidding`) và hủy đơn (`cancel`).
- **Ranh giới commit:** Chưa làm lời mời, giá thầu hoặc award.

<a id="fe3-03"></a>

### FE3-03 — Mời cung cấp trực tiếp (`DIRECT`)

- **Phụ thuộc:** FE3-02.
- **API sử dụng:** `GET/POST .../supply-orders/{orderId}/invitations` (**`POST` có `@Idempotent`**), `POST .../invitations/{invitationId}/cancel`, `POST .../invitations/{invitationId}/accept` (**`@Idempotent`**), `POST .../invitations/{invitationId}/reject`.
- **Phạm vi file:** `features/procurement/api/invitations.api.ts`, `features/procurement/components/SupplyInvitationPanel.tsx`, `features/procurement/pages/SupplyOrdersPage.tsx`, `features/procurement/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Bên mua mời công ty có `ProductMapping` đã duyệt kèm giá chào và hạn phản hồi; hỗ trợ hủy lời mời.
  - Nhà cung cấp nhận/từ chối lời mời (khi chấp nhận trả về `AwardView` có sẵn `batchId`).
- **Ranh giới commit:** Chưa làm phần nộp giá thầu `BIDDING`.

<a id="fe3-04"></a>

### FE3-04 — Phiên đấu thầu cung cấp kín (`BIDDING`)

- **Phụ thuộc:** FE3-02.
- **API sử dụng:** `GET/POST .../supply-orders/{orderId}/bids`, `POST .../bids/withdraw`, `POST .../close-bidding`, `POST .../reopen-bidding`.
- **Phạm vi file:** `features/procurement/api/bids.api.ts`, `features/procurement/components/SupplyBidForm.tsx`, `features/procurement/components/SupplyBidList.tsx`, `features/procurement/pages/SupplyOrdersPage.tsx`, `features/procurement/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Nhà cung cấp nộp mới hoặc cập nhật revision giá thầu kín, rút thầu và xem lịch sử các revision của chính công ty mình.
  - Bên mua đóng thầu sớm (`close-bidding`) hoặc mở lại thầu kèm hạn mới (`reopen-bidding`).
- **Ranh giới commit:** Không tự suy luận người thắng trên FE; tôn trọng projection ẩn giá đối thủ từ BE.

<a id="fe3-05"></a>

### FE3-05 — Chọn nhà cung cấp trúng thầu (`award`)

- **Phụ thuộc:** FE3-03, FE3-04.
- **API sử dụng:** `POST .../supply-orders/{orderId}/award` (**`@Idempotent`**, path số ít), `GET .../supply-orders/{orderId}/awards`.
- **Phạm vi file:** `features/procurement/api/awards.api.ts`, `features/procurement/components/SupplyAwardPanel.tsx`, `features/procurement/pages/SupplyOrdersPage.tsx`, `features/procurement/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Gửi `award` với `bidId` và `Idempotency-Key`; sau khi thành công tải lại đơn, danh sách award và hiển thị liên kết tới `batchId` do BE sinh nguyên tử.
- **Ranh giới commit:** Không gọi tạo lô thủ công vì BE tự sinh lô khi trao thầu.

<a id="fe3-06"></a>

### FE3-06 — Thu hồi & mở chọn lại nhà cung cấp

- **Phụ thuộc:** FE3-05.
- **API sử dụng:** `POST .../supply-orders/{orderId}/awards/{awardId}/revoke` (**`@Idempotent`**).
- **Phạm vi file:** `features/procurement/api/awards.api.ts`, `features/procurement/components/SupplyAwardPanel.tsx`, `features/procurement/pages/SupplyOrdersPage.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Nhập `reason`, chọn `reopenMode` (`OPEN_DIRECT | OPEN_FOR_BIDDING | BIDDING_CLOSED`) và hạn mới khi cần; giữ lịch sử bản ghi `REVOKED` và làm mới trạng thái đơn/lô.
- **Ranh giới commit:** Không gộp màn chuẩn bị lô hàng.

<a id="fe3-07"></a>

### FE3-07 — Danh sách & Chuẩn bị lô hàng (Chu kỳ + Chứng nhận)

- **Phụ thuộc:** FE3-05, FE2-08, FE2-10.
- **API sử dụng:** `GET /api/v1/companies/{companyId}/batches`, `GET .../batches/{batchId}`, `PATCH .../batches/{batchId}/preparation`, `PUT .../batches/{batchId}/certificates`.
- **Phạm vi file:** `features/batches/types.ts`, `features/batches/api/batches.api.ts`, `features/batches/components/BatchPreparationForm.tsx`, `features/batches/pages/SupplierBatchesPage.tsx`, `features/batches/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị các lô do BE tạo từ award; cập nhật `productionCycleId` + `preparedQuantity` qua `PATCH /preparation` và gắn danh sách `certificateRevisionIds` qua **`PUT /certificates`**.
- **Ranh giới commit:** Không tạo nút "Tạo lô mới" tùy ý và không làm chia/gộp lô.

<a id="fe3-08"></a>

### FE3-08 — Chốt lô sẵn sàng (`READY`) & Góc nhìn lô Workspace

- **Phụ thuộc:** FE3-07.
- **API sử dụng:** `POST /api/v1/companies/{companyId}/batches/{batchId}/ready`, `GET /api/v1/workspaces/{workspaceId}/batches`, `GET /api/v1/workspaces/{workspaceId}/batches/{batchId}`.
- **Phạm vi file:** `features/batches/api/batches.api.ts`, `features/batches/components/BatchReadiness.tsx`, `features/batches/pages/SupplierBatchesPage.tsx`, `features/batches/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị đối chiếu `preparedQuantity` so với `requestedQuantity` (quy tắc `5.1`: bắt buộc đúng số lượng đặt) và chốt `ready` với xác nhận rõ ràng.
  - Bổ sung hook đọc lô theo `workspaceId` phục vụ màn nhận hàng (FE4) và công bố QR (FE5).
- **Ranh giới commit:** Chưa tạo chuyến vận chuyển hoặc chốt nhận hàng.
