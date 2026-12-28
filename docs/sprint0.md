# FE Sprint 0 — Chốt nền Git & Đối chiếu cấu hình local

## 1. Mục tiêu

Khởi tạo mốc Git sạch trên nền scaffold hiện có để đẩy lên GitHub và xác nhận kết nối local với `supply-trace-backend` trước khi bắt đầu triển khai các phân hệ nghiệp vụ.

- **Phụ thuộc:** Scaffold `supply-trace-frontend` đã dựng sẵn (`core/`, `shared/`, `app/`, 13 khung `features/`).
- **Nhánh thực hiện:** Trực tiếp trên `main` (chốt mốc khởi tạo trước khi tách `feat/fe-sprint-1`).
- **Tài liệu tham chiếu:** [Kiến trúc FE](fe-architecture.md), [Quy trình Git](git-workflow.md), [Contract API](api-contracts.md).

## 2. Thứ tự task và commit (trên nhánh `main`)

| Task | Chức năng | Phụ thuộc | Commit đề xuất |
|---|---|---|---|
| [FE0-01](#fe0-01) | Khởi tạo repository Git & chốt nền scaffold + docs | Không | `chore(frontend): khởi tạo nền Supply Trace Frontend và tài liệu` |
| [FE0-02](#fe0-02) | Xác nhận cấu hình proxy, `.env` và kết nối local với BE | FE0-01 | `chore(frontend): cấu hình kết nối môi trường phát triển` |

## 3. Chi tiết từng task

<a id="fe0-01"></a>

### FE0-01 — Khởi tạo repository Git & chốt nền scaffold + docs

- **Phụ thuộc:** Không.
- **Phạm vi file:** Toàn bộ file nguồn scaffold (`package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.env.example`, `.gitignore`, `src/`, `README.md`, `docs/`).
- **Yêu cầu & Nghiệm thu:**
  - Khởi tạo Git (nếu chưa có), kiểm tra `git status` không dính `node_modules/`, `dist/`, `.env` thật.
  - Chạy `npm run build` thành công (`tsc --noEmit && vite build`).
  - Commit sạch mốc khởi tạo và đẩy nhánh `main` lên GitHub.
- **Ranh giới commit:** Không viết tính năng nghiệp vụ trong commit nền.

<a id="fe0-02"></a>

### FE0-02 — Xác nhận cấu hình proxy, `.env` và kết nối local với BE

- **Phụ thuộc:** FE0-01.
- **Phạm vi file:** `.env` (local, Git ignore), `vite.config.ts` (chỉ chỉnh nếu cần đổi cổng/proxy).
- **Yêu cầu & Nghiệm thu:**
  - Tạo `.env` từ `.env.example`, khởi chạy `npm run dev` tại `http://localhost:5173`.
  - Xác nhận Vite proxy chuyển đúng `/api` và `/ws` tới `supply-trace-backend` (`http://localhost:8080`).
  - Xác nhận `.env` phía BE đã mở `APP_CORS_ALLOWED_ORIGINS` và `APP_WS_ALLOWED_ORIGINS` khi chạy tách origin/LAN.
- **Ranh giới commit:** Nếu không có thay đổi cấu hình nguồn (`vite.config.ts`/`.env.example`), không cần tạo commit rỗng.
