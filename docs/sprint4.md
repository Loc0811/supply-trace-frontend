# FE Sprint 4 — Vận tải, Live GPS Map & Nhận hàng POD

## 1. Mục tiêu

Hoàn thiện trọn vẹn luồng logistics từ quản lý đội xe, gom lô đa Workspace (1 điểm lấy → nhiều điểm giao), chọn vận chuyển đủ 3 chế độ (`INTERNAL` / `DIRECT` / `BIDDING`), phân công tài xế, vận hành chuyến, theo dõi GPS realtime trên bản đồ Leaflet đúng phạm vi quyền, cho đến chốt nhận hàng kèm ảnh POD và sổ nhập kho bất biến.

- **Phụ thuộc:** FE Sprint 3; BE Sprint 4 (`transport`, `receiving`) và STOMP `/ws` (BE Sprint 5) cho Live GPS.
- **Nhánh thực hiện:** `feat/fe-sprint-4` (commit tuần tự từng task trực tiếp trên nhánh này, xong sprint merge `--no-ff` vào `main`).
- **Tài liệu tham chiếu:** [Contract API — Mục 4.5 & 5](api-contracts.md#45-transport--receiving-fe-sprint-4).

## 2. Thứ tự task và commit (trên nhánh `feat/fe-sprint-4`)

| Task | Chức năng | Phụ thuộc | Commit đề xuất |
|---|---|---|---|
| [FE4-01](#fe4-01) | Quản lý đội xe vận tải | FE3-08 | `feat(transport): quản lý đội xe theo công ty` |
| [FE4-02](#fe4-02) | Xem chuyến & sự kiện theo phạm vi | FE4-01 | `feat(transport): xem chuyến theo vai trò vận hành và workspace` |
| [FE4-03](#fe4-03) | Tạo chuyến, thêm điểm giao & gom/gỡ lô | FE4-02, FE3-08 | `feat(transport): tạo chuyến thêm điểm giao và gom lô hàng` |
| [FE4-04](#fe4-04) | Khóa manifest & Hủy chuyến | FE4-03 | `feat(transport): khóa manifest và hủy chuyến` |
| [FE4-05](#fe4-05) | Chọn vận chuyển nội bộ (`INTERNAL`) | FE4-04 | `feat(transport): chọn tự vận chuyển bằng đội xe nội bộ` |
| [FE4-06](#fe4-06) | Mời & phản hồi nhà xe trực tiếp (`DIRECT`) | FE4-04 | `feat(transport): mời và phản hồi vận chuyển trực tiếp` |
| [FE4-07](#fe4-07) | Sàn đấu thầu vận tải (`BIDDING`) | FE4-04 | `feat(transport): hiển thị sàn vận tải và nộp giá thầu` |
| [FE4-08](#fe4-08) | Chọn & Thu hồi nhà xe trúng thầu | FE4-05, FE4-06, FE4-07 | `feat(transport): chọn và thu hồi nhà xe trúng thầu` |
| [FE4-09](#fe4-09) | Phân công & Đổi xe/tài xế | FE4-08 | `feat(transport): phân công và thay đổi xe tài xế` |
| [FE4-10](#fe4-10) | Thao tác tài xế (`start`, `arrive`, gửi GPS) | FE4-09 | `feat(transport): thao tác khởi hành báo đến điểm và gửi GPS` |
| [FE4-11](#fe4-11) | Bản đồ vị trí & hành trình REST (Leaflet) | FE4-10 | `feat(transport): hiển thị bản đồ vị trí và mốc tỉnh thành` |
| [FE4-12](#fe4-12) | Theo dõi GPS realtime theo Scoped Topics | FE4-11 | `feat(transport): cập nhật vị trí realtime qua STOMP đúng phạm vi` |
| [FE4-13](#fe4-13) | Chốt nhận hàng kèm ảnh POD | FE4-10, FE2-09 | `feat(receiving): xác nhận nhận hàng và đính kèm ảnh POD` |
| [FE4-14](#fe4-14) | Danh sách phiếu nhận & Sổ nhập kho | FE4-13 | `feat(receiving): xem phiếu nhận ảnh POD và sổ nhập kho` |

## 3. Chi tiết từng task

<a id="fe4-01"></a>

### FE4-01 — Quản lý đội xe vận tải

- **Phụ thuộc:** FE3-08.
- **API sử dụng:** `GET/POST /api/v1/companies/{companyId}/vehicles`, `PATCH .../vehicles/{vehicleId}`.
- **Phạm vi file:** `features/transport/types.ts`, `features/transport/api/vehicles.api.ts`, `features/transport/components/VehicleForm.tsx`, `features/transport/pages/VehiclesPage.tsx`, `features/transport/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Tạo/sửa phương tiện (`plateNumber`, `capacityKg`, `status: ACTIVE | INACTIVE | MAINTENANCE`), hiển thị biển số chuẩn hóa từ BE và xử lý lỗi trùng biển số (`409`).
- **Ranh giới commit:** Chưa làm màn chuyến xe.

<a id="fe4-02"></a>

### FE4-02 — Xem chuyến & sự kiện theo phạm vi

- **Phụ thuộc:** FE4-01.
- **API sử dụng:** `GET /api/v1/trips`, `GET /api/v1/trips/{tripId}`, `GET /api/v1/trips/{tripId}/events` (vận hành) và `GET /api/v1/workspaces/{workspaceId}/trips`, `GET /api/v1/workspaces/{workspaceId}/trips/{tripId}`, `GET .../events` (Workspace nhận hàng).
- **Phạm vi file:** `features/transport/api/trips.api.ts`, `features/transport/components/TripDetails.tsx`, `features/transport/pages/TripsPage.tsx`, `features/transport/types.ts`, `features/transport/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Phân tách rõ 2 ngữ cảnh gọi API (`ops` vs `workspace-scoped`), không gọi endpoint ops từ ngữ cảnh receiver; query key phải chứa `scope` và `workspaceId`.
- **Ranh giới commit:** Chưa làm tạo chuyến, điều phối hoặc bản đồ.

<a id="fe4-03"></a>

### FE4-03 — Tạo chuyến, thêm điểm giao & gom/gỡ lô

- **Phụ thuộc:** FE4-02, FE3-08.
- **API sử dụng:** `POST /api/v1/trips` (**`@Idempotent`**), `POST /api/v1/trips/{tripId}/stops`, `POST /api/v1/trips/{tripId}/batches`, `DELETE /api/v1/trips/{tripId}/batches/{tripBatchId}`.
- **Phạm vi file:** `features/transport/api/trips.api.ts`, `features/transport/components/TripForm.tsx`, `features/transport/components/TripManifestEditor.tsx`, `features/transport/pages/TripsPage.tsx`, `features/transport/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Tạo chuyến với `pickupSupplierCompanyId`, `pickupLocationId`, `selectionMethod` (`INTERNAL | DIRECT | BIDDING`) và `Idempotency-Key`.
  - Hỗ trợ thêm điểm giao (`stops`), gán lô `READY` kèm `transportWeightKg` và gỡ lô (`DELETE .../batches/{tripBatchId}`) khi chuyến đang `DRAFT`.
- **Ranh giới commit:** Chưa làm khóa manifest hoặc chọn nhà xe.

<a id="fe4-04"></a>

### FE4-04 — Khóa manifest & Hủy chuyến

- **Phụ thuộc:** FE4-03.
- **API sử dụng:** `POST /api/v1/trips/{tripId}/lock-manifest`, `POST /api/v1/trips/{tripId}/cancel`.
- **Phạm vi file:** `features/transport/api/trips.api.ts`, `features/transport/components/TripStateActions.tsx`, `features/transport/components/TripManifestEditor.tsx`, `features/transport/pages/TripsPage.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Xác nhận khóa manifest (chuyển UI chỉnh sửa sang read-only ngay sau khi BE xác nhận) và hỗ trợ hủy chuyến kèm `ConfirmModal`.
- **Ranh giới commit:** Chưa làm luồng chọn nhà xe.

<a id="fe4-05"></a>

### FE4-05 — Chọn vận chuyển nội bộ (`INTERNAL`)

- **Phụ thuộc:** FE4-04.
- **API sử dụng:** `POST /api/v1/trips/{tripId}/dispatch-internal`.
- **Phạm vi file:** `features/transport/api/selection.api.ts`, `features/transport/components/InternalTransportPanel.tsx`, `features/transport/pages/TripsPage.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Kích hoạt tự vận chuyển cho chuyến `MANIFEST_LOCKED` có `selectionMethod = INTERNAL`, hiển thị `carrierCompanyId` và xử lý `422` khi thiếu bundle `TRANSPORT`.
- **Ranh giới commit:** Chỉ xử lý chế độ `INTERNAL`.

<a id="fe4-06"></a>

### FE4-06 — Mời & phản hồi nhà xe trực tiếp (`DIRECT`)

- **Phụ thuộc:** FE4-04.
- **API sử dụng:** `GET/POST /api/v1/trips/{tripId}/invitations` (**`POST` có `@Idempotent`**), `POST .../invitations/{id}/cancel`, `POST .../invitations/{id}/accept` (**`@Idempotent`**), `POST .../invitations/{id}/reject`, `GET /api/v1/transport-market/invitations`.
- **Phạm vi file:** `features/transport/api/selection.api.ts`, `features/transport/components/TransportInvitationPanel.tsx`, `features/transport/pages/TripsPage.tsx`, `features/transport/pages/TransportMarketPage.tsx`, `features/transport/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Dùng đúng path `/transport-market/invitations`; bên tổ chức mời/hủy lời mời, nhà xe chấp nhận/từ chối lời mời trực tiếp.
- **Ranh giới commit:** Chưa làm sàn đấu thầu mở.

<a id="fe4-07"></a>

### FE4-07 — Sàn đấu thầu vận tải (`BIDDING`)

- **Phụ thuộc:** FE4-04.
- **API sử dụng:** `GET /api/v1/transport-market/trips`, `POST /api/v1/trips/{tripId}/open-bidding`, `POST .../close-bidding`, `GET/POST /api/v1/trips/{tripId}/bids`, `POST .../bids/withdraw`.
- **Phạm vi file:** `features/transport/api/market.api.ts`, `features/transport/components/TransportBidForm.tsx`, `features/transport/pages/TransportMarketPage.tsx`, `features/transport/pages/TripsPage.tsx`, `features/transport/types.ts`, `features/transport/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Dùng đúng path `/transport-market/trips`; hiển thị thông tin tỉnh lấy, các tỉnh giao, số điểm giao, tổng khối lượng, hạn thầu (`MarketView`).
  - Nhà xe nộp/cập nhật/rút giá cước (`tripPrice`); bên tổ chức mở/đóng phiên thầu.
- **Ranh giới commit:** Chưa làm chọn/thu hồi nhà xe.

<a id="fe4-08"></a>

### FE4-08 — Chọn & Thu hồi nhà xe trúng thầu

- **Phụ thuộc:** FE4-05, FE4-06, FE4-07.
- **API sử dụng:** `POST /api/v1/trips/{tripId}/award` (**`@Idempotent`**, path số ít), `POST /api/v1/trips/{tripId}/awards/{awardId}/revoke` (**`@Idempotent`**), `GET /api/v1/trips/{tripId}/awards`.
- **Phạm vi file:** `features/transport/api/selection.api.ts`, `features/transport/components/TransportAwardPanel.tsx`, `features/transport/pages/TripsPage.tsx`, `features/transport/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Trao thầu theo `bidId` hoặc thu hồi kèm `reason`, `reopenMode` (`OPEN_DIRECT | OPEN_FOR_BIDDING | BIDDING_CLOSED`) và hạn mới; giữ hiển thị lịch sử award `REVOKED`.
- **Ranh giới commit:** Chưa làm phân công xe/tài xế.

<a id="fe4-09"></a>

### FE4-09 — Phân công & Đổi xe/tài xế

- **Phụ thuộc:** FE4-08.
- **API sử dụng:** `GET/POST /api/v1/trips/{tripId}/assignments`.
- **Phạm vi file:** `features/transport/api/assignments.api.ts`, `features/transport/components/TripAssignmentForm.tsx`, `features/transport/components/AssignmentHistory.tsx`, `features/transport/pages/TripsPage.tsx`, `features/transport/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Nhà xe chọn `vehicleId` (từ đội xe `ACTIVE`) và `driverMembershipId` (từ danh sách thành viên công ty nhà xe — tài xế không cần join workspace), xem lịch sử phân công (`assignedAt`, `endedAt`) và hỗ trợ thay xe/tài xế giữa chuyến.
- **Ranh giới commit:** Chưa làm thao tác thực thi của tài xế.

<a id="fe4-10"></a>

### FE4-10 — Thao tác tài xế (`start`, `arrive`, gửi GPS)

- **Phụ thuộc:** FE4-09.
- **API sử dụng:** `POST /api/v1/trips/{tripId}/start`, `POST /api/v1/trips/{tripId}/stops/{stopId}/arrive`, `POST /api/v1/trips/{tripId}/gps`.
- **Phạm vi file:** `features/transport/api/execution.api.ts`, `features/transport/components/DriverTripActions.tsx`, `features/transport/pages/TripsPage.tsx`, `features/transport/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Hỗ trợ tài xế được phân công bấm **Bắt đầu chuyến** (kèm tọa độ hiện tại nếu có), **Báo đến điểm giao** cho từng stop và gửi mẫu GPS hiện tại (`sampleId` UUID, `latitude`, `longitude`, `accuracyMeters`, `occurredAt`) khi cần thao tác trực tiếp trên web.
- **Ranh giới commit:** Không tự chốt hoàn tất giao hàng bằng GPS.

<a id="fe4-11"></a>

### FE4-11 — Bản đồ vị trí & hành trình REST (Leaflet)

- **Phụ thuộc:** FE4-10.
- **API sử dụng:** `GET /api/v1/trips/{tripId}/latest-position` hoặc `GET /api/v1/workspaces/{workspaceId}/trips/{tripId}/latest-position`, và `/events` tương ứng theo phạm vi.
- **Phạm vi file:** `features/transport/api/positions.api.ts`, `features/transport/components/TripMap.tsx`, `features/transport/components/TripTimeline.tsx`, `features/transport/pages/TripsPage.tsx`, `features/transport/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Vẽ bản đồ Leaflet hiển thị điểm lấy, các điểm giao trong phạm vi quyền, marker vị trí mới nhất và timeline sự kiện/mốc tỉnh thành.
  - Xử lý rõ các trạng thái `404` (chưa có GPS), `403` (stop đã hoàn tất / hết quyền theo dõi).
- **Ranh giới commit:** Chỉ tải qua REST; kết nối STOMP live tách sang `FE4-12`.

<a id="fe4-12"></a>

### FE4-12 — Theo dõi GPS realtime theo Scoped Topics

- **Phụ thuộc:** FE4-11.
- **API sử dụng:** STOMP `/topic/trips/{tripId}/ops` hoặc `/topic/trips/{tripId}/workspace/{workspaceId}` + REST resync từ `FE4-11`.
- **Phạm vi file:** `features/transport/api/useTripTracking.ts`, `features/transport/components/TripMap.tsx`, `features/transport/components/TripTimeline.tsx`, `core/realtime/stompClient.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Cập nhật mượt marker xe khi nhận `TRIP_LOCATION_UPDATED` và nối thêm mốc khi nhận `TRIP_PROVINCE_ENTERED`, `TRIP_STOP_ARRIVED`, `TRIP_COMPLETED`.
  - Đăng ký `stompManager.onReconnect` để resync qua REST; cleanup subscription khi đổi chuyến/rời màn.
  - Khi nhận **`STOP_TRACKING_ENDED`** trên kênh workspace: ngắt theo dõi live, ẩn trạng thái đang di chuyển và hiển thị thông báo chặng giao đã hoàn tất.
- **Ranh giới commit:** Không để receiver subscribe vào kênh `/ops`.

<a id="fe4-13"></a>

### FE4-13 — Chốt nhận hàng kèm ảnh POD

- **Phụ thuộc:** FE4-10, FE2-09.
- **API sử dụng:** `uploadCompanyFile`, `POST /api/v1/workspaces/{workspaceId}/batches/{batchId}/receipt` (**`@Idempotent`**).
- **Phạm vi file:** `features/receiving/types.ts`, `features/receiving/api/receiving.api.ts`, `features/receiving/components/ReceiptForm.tsx`, `features/receiving/pages/ReceivingPage.tsx`, `features/receiving/index.tsx`.
- **Yêu cầu & Nghiệm thu:**
  - Cho phép nhập `receivedQuantity` trong khoảng `0 ≤ receivedQuantity ≤ expectedQuantity` (hiển thị rõ cảnh báo khi nhận thiếu hoặc từ chối toàn bộ `0kg` → `REJECTED_ON_DELIVERY`), đính kèm tối đa 10 ảnh POD đã `verify`, ghi chú và gửi kèm `Idempotency-Key`.
- **Ranh giới commit:** Phiếu nhận đã chốt là bất biến — không làm nút sửa/xóa/reversal ở V1.

<a id="fe4-14"></a>

### FE4-14 — Danh sách phiếu nhận & Sổ nhập kho

- **Phụ thuộc:** FE4-13.
- **API sử dụng:** `GET /api/v1/workspaces/{workspaceId}/receipts`, `GET .../receipts/{receiptId}`, `GET /api/v1/workspaces/{workspaceId}/inventory/entries`, `GET .../inventory/summary`, `GET /api/v1/companies/{companyId}/files/{fileId}/download-url`.
- **Phạm vi file:** `features/receiving/api/receiving.api.ts`, `features/receiving/components/ReceiptDetails.tsx`, `features/receiving/components/InventoryLedger.tsx`, `features/receiving/pages/ReceivingPage.tsx`, `features/receiving/types.ts`.
- **Yêu cầu & Nghiệm thu:**
  - Hiển thị danh sách & chi tiết phiếu nhận (lượng kỳ vọng, thực nhận, chênh lệch `shortageQuantity`, xem ảnh POD qua `download-url`).
  - Hiển thị bảng tổng hợp tồn kho (`/inventory/summary`, cột `snake_case`) và sổ nhập kho bất biến (`/inventory/entries`, chỉ có bản ghi cho các phiếu `receivedQuantity > 0`).
- **Ranh giới commit:** Không thêm luồng xuất kho/bán hàng (ngoài phạm vi V1).
