# Ghi chép sổ số liệu thống kê hình sự – VKSND khu vực 3 – Quảng Trị

Công cụ web hỗ trợ chuyển ảnh **sổ số liệu tháng** viết tay của Kiểm sát viên thành **bản ghi chép chuẩn** theo *Quy ước ghi số liệu thống kê hình sự VKSND KV3*. Công cụ cũng quy đổi sẵn số liệu sang các dòng của Biểu 02, 03, 04, 10, 13, 13.2, 14 (QĐ 358).

## Cách dùng
1. Vào tab **Cài đặt**, nhập Gemini API key (tạo miễn phí tại https://aistudio.google.com/apikey).
2. Ở tab **Ghi chép**, tải ảnh các trang sổ của một tháng, rồi bấm **Đọc sổ bằng AI**.
3. Soát lại từng dòng: đổi nhóm, tên, điều luật, số vụ/bị can, hình phạt nếu AI đọc sai. Các bảng kiểm tra và quy đổi tự tính lại.
4. Ở bước 5, bấm **Sao chép** hoặc **Tải .txt** rồi gửi cho Claude để điền thống kê trên data.vksndtc.gov.vn.
5. Bấm **Tải .json** để lưu, lần sau mở lại bằng nút **Mở bản JSON đã lưu**.

## Đặc điểm
- Trang tĩnh (HTML/JS), chạy trên GitHub Pages, không có máy chủ riêng, không lưu dữ liệu.
- API key chỉ lưu trong trình duyệt của máy đang dùng. Ảnh chỉ gửi tới Gemini API của Google.
- Kiểm tra theo công thức của phần mềm thống kê:
  - Điều tra: 77 = 57+58+59+60−61+62+71+73−75
  - Truy tố: 280 = 260+…−278
  - Xét xử: 17 = 1+2+3+4+9−15
- Xử lý riêng các trường hợp trả hồ sơ điều tra bổ sung: dòng 59/66, 93/96, 262/267, 272/273, 278/279, 293/297, 352/367 (Biểu 02) và dòng 88/111, 15/16 (Biểu 03).

## Lưu ý
Ảnh sổ có họ tên bị can. Chỉ dùng khóa API của đơn vị và tuân thủ quy định về bảo vệ bí mật nhà nước, dữ liệu cá nhân của Ngành. Số liệu do AI đọc phải được Kiểm sát viên đối chiếu trước khi nhập phần mềm thống kê.

## Cấu trúc
- `index.html`, `style.css`: giao diện
- `app.js`: xử lý, tính toán, quy đổi dòng biểu
- `prompt.js`: hướng dẫn cho AI và schema JSON
- `demo.js`: dữ liệu mẫu tháng 11/2026
- `jszip.min.js`: thư viện JSZip 3.10.1 (MIT) để mở file .zip ảnh
