# Quy trình Git & Commit lên GitHub

## 1. Chiến lược nhánh gọn nhẹ (1 nhánh cho mỗi Sprint)

Mô hình áp dụng thống nhất với `supply-trace-backend`: **không tạo nhánh riêng cho từng task nhỏ**, chỉ dùng `main` và **1 nhánh cho mỗi sprint** để tránh phình số lượng nhánh mà vẫn giữ lịch sử commit rõ ràng theo từng chức năng.

| Nhánh | Mục đích |
|---|---|
| `main` | Nhánh ổn định, luôn build sạch (`npm run build`). Chốt mốc nền `FE0` trực tiếp trên `main`. |
| `feat/fe-sprint-1` → `feat/fe-sprint-6` | Mỗi sprint tạo **1 nhánh duy nhất** từ `main`; commit tuần tự từng task trong sprint lên nhánh này, xong sprint thì merge `--no-ff` (hoặc mở 1 Pull Request) vào `main`. |
| Nhánh phụ *(chỉ tạo khi cần)* | Chỉ tách thêm nhánh tạm (ví dụ `fix/...`) nếu có từ 2 người làm song song trong cùng sprint hoặc cần thử nghiệm thay đổi rủi ro. |

```powershell
# Bắt đầu một sprint mới (ví dụ Sprint 1)
git switch main
git pull
git switch -c feat/fe-sprint-1
```

## 2. Nguyên tắc chia commit theo chức năng

Trên nhánh `feat/fe-sprint-X`, mỗi task trong `docs/sprint1.md` → `docs/sprint6.md` tương ứng **1 commit hoàn chỉnh theo chiều dọc** (UI + API + types + hook + export/route) để dễ review và `git revert` độc lập từng chức năng trên GitHub.

- Không gom toàn bộ một sprint vào một commit duy nhất.
- Không tách cơ học kiểu "commit hết UI", "commit hết API" khiến ứng dụng không chạy được ở giữa chừng.
- Mỗi commit phải build thành công (`npm run build`), không để route hoặc barrel `index.tsx` import file chưa tồn tại. Giữ nguyên export placeholder của các màn hình chưa triển khai cho đến đúng task thay thế màn đó.
- Nếu một task lớn phát sinh nhiều thay đổi, có thể chia thành 2 commit con có nghĩa liên tiếp trên cùng nhánh sprint, miễn mỗi commit đều build sạch.
- **Không sửa các file đặc tả `.md`** trong commit tính năng. Ngoại lệ duy nhất là cập nhật [api-contracts.md](api-contracts.md) khi BE bổ sung API mới hoặc đổi DTO.

## 3. Quy ước Commit Message (Conventional Commits)

Định dạng: `<type>(<scope>): <mô tả ngắn hành vi cụ thể>`

- `feat`: thêm màn hình hoặc luồng nghiệp vụ mới (`feat(auth): kết nối đăng nhập và tải ngữ cảnh tài khoản`).
- `fix`: sửa lỗi hành vi, vòng đời phiên, đồng bộ cache/realtime (`fix(auth): hoàn thiện khôi phục và làm mới phiên`).
- `chore`: thiết lập nền dự án, cấu hình build/env (`chore(frontend): khởi tạo nền Supply Trace Frontend và tài liệu`).
- `docs`: chỉ dùng khi cập nhật [api-contracts.md](api-contracts.md) theo thay đổi BE (`docs(api): cập nhật contract sau khi BE bổ sung endpoint`).

Tránh các message mơ hồ như `update code`, `fix bug`, `wip`.

## 4. Kiểm tra, Commit và Đẩy lên GitHub sau mỗi task

```powershell
git status --short
git add -- <danh-sach-file-cua-task>
git diff --cached --stat
git diff --cached --check

npm run build
git commit -m "<commit-message-theo-task>"
git push -u origin feat/fe-sprint-1
```

- Hạn chế dùng `git add .` khi working tree đang có nhiều thay đổi lẫn nhau; dùng `git add -p -- <file>` nếu cần tách hunk.
- Đảm bảo staged diff **không chứa** `.env`, token/mật khẩu thật, `node_modules/`, `dist/`, hoặc file tạm.

## 5. Đóng Sprint và Merge vào `main`

Khi hoàn tất toàn bộ task trong sprint và kiểm tra build sạch:

```powershell
git switch main
git merge --no-ff feat/fe-sprint-1 -m "merge(fe-sprint1): tích hợp auth, công ty và workspace"
git push origin main
```

Hoặc mở **1 Pull Request** trên GitHub từ `feat/fe-sprint-1` vào `main` bằng chế độ **Create a merge commit** (giữ nguyên lịch sử từng commit chức năng, không squash cả sprint thành 1 commit). Sau khi merge xong mới tạo `feat/fe-sprint-2` từ `main`.
