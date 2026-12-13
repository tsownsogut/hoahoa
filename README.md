# Magical Flower

## 1. Cài đặt
Cài Node.js bản LTS (22 trở lên) từ https://nodejs.org, rồi trong thư mục dự án:

    npm install

## 2. Chạy local
    npm run dev
Mở địa chỉ `Local`. Để thử trên điện thoại cùng Wi-Fi, mở địa chỉ `Network`.

## 3. Kiểm tra
- [ ] Mới mở: hoa khép nhẹ, vườn yên tĩnh, có chữ "Tớ yêu cậuu 💗"; không có hiệu ứng nào tự chạy
- [ ] Trạng thái: idle → awakening → blooming → magical → message → completed
- [ ] Kéo để xoay, lăn chuột / chụm hai ngón để zoom (không kích hoạt lời nhắn)
- [ ] Chạm hoa: vòng sáng, cánh bung, câu dẫn, rồi lời nhắn
- [ ] Nút Âm thanh, Xem lại, Góc nhìn đầu
- [ ] Màn hình dọc và ngang; thử trên cả Android và iPhone

Âm thanh chỉ bắt đầu sau lần chạm đầu tiên (trình duyệt chặn tự phát). iPhone để chế độ im lặng có thể không nghe được.

## 4. Build
    npm run build
    npm run preview
Kết quả nằm trong `dist/`.

## 5. Đưa lên GitHub
Tạo repository trống trên GitHub, rồi:

    git init
    git add .
    git commit -m "magical flower"
    git branch -M main
    git remote add origin https://github.com/TEN-CUA-BAN/magical-flower.git
    git push -u origin main

## 6–8. Deploy bằng Vercel
1. Đăng nhập https://vercel.com bằng GitHub, chọn **Add New > Project** và import repository.
2. Framework: **Vite** (Build `npm run build`, Output `dist`), bấm **Deploy**.
3. Đổi link: đặt **Project Name** lúc import, hoặc vào Settings > Domains đổi thành `ten-ban-muon.vercel.app` (nếu chưa ai dùng).

Không muốn dùng GitHub: chạy `npx vercel --prod`, hoặc kéo thả thư mục `dist` vào https://app.netlify.com/drop

## 9. Kiểm tra link
Mở link bằng cửa sổ ẩn danh, điện thoại và một trình duyệt khác; gửi thử cho chính mình qua Zalo/Messenger. Nếu bị hỏi đăng nhập, dùng link production (không dùng link preview).

## Tùy chỉnh
- Lời nhắn: `src/config.js`
- Hình dáng, màu hoa: `src/flower.js`
- Độ sáng lan tỏa: `src/scene.js` (UnrealBloomPass) và `src/main.js` (`bloom.strength`)

Thư viện được đóng gói cùng web; riêng font Cormorant Garamond tải từ Google Fonts (có font dự phòng Palatino/Georgia).
