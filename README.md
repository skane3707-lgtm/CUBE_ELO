# CUBE ELO — Nền tảng Xếp hạng Elo Rubik 3×3

Ứng dụng web và sẵn sàng đóng gói Android (Capacitor) cho hệ thống xếp hạng Elo đối đầu trực tiếp **3×3 Rubik's Cube** theo thể thức **BO3 tùy chỉnh** (không phải thể thức thi đấu WCA chính thức).

## Công nghệ sử dụng

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide React
- **Backend / Database / Auth:** Supabase (PostgreSQL, Row Level Security, Security Definer RPCs)
- **Kiểm thử tự động:** Vitest
- **Đóng gói Android:** Capacitor (`appId: com.cubeelo.ranking`, `appName: CUBE ELO`)

## Quy tắc Elo & BO3

- **Elo khởi điểm:** `1000` • **Hệ số K:** `32`
- Công thức chuẩn:
  - `E_A = 1 / (1 + 10 ^ ((R_B - R_A) / 400))`
  - `E_B = 1 - E_A`
  - `delta_A = 32 * (S_A - E_A)`, `delta_B = -delta_A`
- Cho phép Elo âm, giữ độ chính xác thập phân đầy đủ trong cơ sở dữ liệu, chỉ làm tròn khi hiển thị.
- **BO3 tùy chỉnh:** Tối đa 3 hiệp; ai thắng 2 hiệp trước thắng trận ngay; hiệp hòa không cộng điểm thắng; sau 3 hiệp không ai đạt 2 thắng thì trận hòa (`0.5` điểm mỗi người).
- Elo được tính **một lần cho cả trận BO3**, dựa trên Elo ngay trước trận đấu.

## Thiết lập Supabase

1. Tạo một project mới trên [Supabase](https://supabase.com/).
2. Mở **SQL Editor** và chạy lần lượt các file migration:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rpc_functions.sql`
3. Tắt đăng ký công khai và tạo tài khoản Admin theo hướng dẫn trong `supabase/seed_admin_note.sql`:
   - Vào **Authentication → Providers → Email** → tắt **Enable Sign Ups**.
   - Tạo user Admin trong **Authentication → Users** (bật **Auto Confirm User**).
   - Thêm UUID của user vào bảng `public.profiles` với `role = 'ADMIN'`.
4. Tạo file `.env` từ `.env.example`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

> **Lưu ý bảo mật:** Tuyệt đối **KHÔNG** đặt `service_role` key vào `.env` hoặc mã nguồn frontend.

## Chạy dự án & Kiểm thử

```bash
npm install
npm run dev        # Chạy môi trường phát triển
npm run test       # Chạy bộ test tự động (Vitest)
npm run typecheck  # Kiểm tra kiểu TypeScript
npm run build      # Build bản production (dist/)
```

## Đóng gói Android APK với Capacitor

Dự án đã cấu hình sẵn `capacitor.config.ts` với:
- `appId`: `com.cubeelo.ranking`
- `appName`: `CUBE ELO`
- `webDir`: `dist`

Khi máy tính đã cài đặt Android Studio và Android SDK:

```bash
npm run build
npx cap add android     # Chỉ chạy lần đầu
npm run cap:sync        # Build web & đồng bộ vào dự án Android
npm run cap:open:android # Mở Android Studio để xuất APK / AAB
```
