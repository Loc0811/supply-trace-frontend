# Tài liệu Triển khai — Supply Trace Frontend

Bộ tài liệu này định nghĩa trọn vẹn kiến trúc, hợp đồng API, quy trình commit lên GitHub và thứ tự triển khai từng chức năng cho `supply-trace-frontend`.

## Chính sách khóa tài liệu

- **Tài liệu cố định (không chỉnh sửa trong quá trình code):** `README.md`, `docs/README.md`, `docs/fe-architecture.md`, `docs/git-workflow.md`, và `docs/sprint0.md` đến `docs/sprint6.md`.
- **Tài liệu duy nhất được cập nhật dần:** [docs/api-contracts.md](api-contracts.md) — chỉ bổ sung hoặc điều chỉnh khi phía Backend thêm endpoint mới, lấp khoảng trống ở Mục 4 hoặc hoàn thiện BE Sprint 6.

## Thứ tự đọc trước khi bắt đầu code

1. [Kiến trúc FE](fe-architecture.md) — Cấu trúc thư mục `core/` / `shared/` / `features/`, quy ước code, xử lý lỗi, upload, STOMP và nguyên tắc giao diện Figma.
2. [Quy trình Git & Commit](git-workflow.md) — Cách đặt tên branch, chia commit nhỏ gọn theo từng chức năng và đẩy lên GitHub.
3. [Contract API đầy đủ](api-contracts.md) — Toàn bộ 28 Controller hiện có của BE, 14 endpoint `@Idempotent`, 10 endpoint trả `snake_case`, payload STOMP và danh sách khoảng trống chờ BE bổ sung.
4. Làm tuần tự từ **Sprint 0** đến **Sprint 6** theo bảng bên dưới.

## Lộ trình Sprint (7 mốc, 65 task)

| Sprint | Nhánh | Trọng tâm | Phụ thuộc | Số task | Chi tiết |
|---|---|---|---|---|---|
| **FE0** | `main` | Chốt nền Git & đối chiếu cấu hình local | Scaffold sẵn có | 2 | [sprint0.md](sprint0.md) |
| **FE1** | `feat/fe-sprint-1` | Auth, App Shell, Công ty, Phân quyền động & Workspace | FE0; BE Sprint 1 | 20 | [sprint1.md](sprint1.md) |
| **FE2** | `feat/fe-sprint-2` | Danh mục, Product Mapping, Sản xuất động, Chứng nhận & AI PDF | FE1; BE Sprint 2 (+ STOMP BE5) | 11 | [sprint2.md](sprint2.md) |
| **FE3** | `feat/fe-sprint-3` | Đơn cung cấp, Đấu thầu kín & Chuẩn bị lô READY | FE2; BE Sprint 3 | 8 | [sprint3.md](sprint3.md) |
| **FE4** | `feat/fe-sprint-4` | Đội xe, Gom chuyến, Đấu thầu vận tải, Live GPS Map & Nhận hàng POD | FE3; BE Sprint 4 (+ STOMP BE5) | 14 | [sprint4.md](sprint4.md) |
| **FE5** | `feat/fe-sprint-5` | Công bố QR công khai (`6.1A`/`6.2`), Quét QR & Hộp thông báo Realtime | FE4; BE Sprint 5 | 5 | [sprint5.md](sprint5.md) |
| **FE6** | `feat/fe-sprint-6` | Chức năng chờ BE Sprint 6 (Reset MK, Verify Email, Chuyển chủ, Admin/DLT) | FE1–FE5; BE Sprint 6 | 5 | [sprint6.md](sprint6.md) |

## Nguồn đối chiếu trên máy local

- Mã nguồn Backend: `../supply-trace-backend/src/main/java/com/supplytrace/` (nguồn sự thật cao nhất về endpoint và DTO).
- OpenAPI runtime khi BE chạy: `http://localhost:8080/v3/api-docs` và Swagger UI `http://localhost:8080/swagger-ui/index.html`.
- Thiết kế giao diện: Figma **Supply Trace V2** (khi một màn hình ở FE2–FE6 chưa có frame Figma, áp dụng thống nhất design token và bộ component đã chốt ở FE1).
