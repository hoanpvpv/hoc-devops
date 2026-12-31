# Học DevOps theo CV
Khóa học tiếng Việt gồm 22 bài, mỗi bài bắt đầu từ một tình huống cụ thể, có clip hội thoại, lab, trắc nghiệm và câu hỏi phỏng vấn. Ngoài ra còn có thẻ nhớ ôn giãn cách, bài kiểm tra cuối mỗi chặng và phần tập xử lý sự cố.

Xem tại https://hoanpvpv.github.io/hoc-devops/

## Lab chạy trong trình duyệt
- 35 lab mở một máy Debian 12 thật bằng [v86](https://github.com/copy/v86), có sẵn Nginx, PostgreSQL, Docker, Keepalived, FRR, Ansible, Prometheus và Alertmanager. Máy chạy hoàn toàn trong tab, không có máy chủ nào phía sau.
- 6 lab về AWS, Kubernetes, Cisco và Windows là mô phỏng, viết trong `lab/may.js` và `lab/gia-lap.js`.
- `may/` chứa ảnh máy đã đóng gói: `may.json` là danh mục, các file `.bin` là trạng thái RAM chia thành phần 24 MB, `f/` là các file trên đĩa và chỉ được tải khi máy cần đọc.

## Chạy thử và mang đi nơi khác
Trang tĩnh, không cần build, không gọi dịch vụ ngoài. Chép nguyên thư mục này lên bất kỳ chỗ nào phục vụ được file tĩnh là chạy. Trên máy mình: `python3 -m http.server 8791`.

## Phần mềm của bên thứ ba
- v86 (BSD-2-Clause), kèm SeaBIOS (LGPL-3.0); xterm.js (MIT, xem `lab/xterm-LICENSE.txt`); font Be Vietnam Pro (OFL-1.1, xem `phong/OFL.txt`).
- Ảnh máy được dựng từ các gói Debian 12 nguyên bản, danh sách kèm phiên bản nằm ở `may/goi-debian.txt`. Mỗi gói giữ giấy phép riêng, có trong `/usr/share/doc/<tên gói>/copyright` của Debian, và mã nguồn lấy được tại https://snapshot.debian.org/.
- Giọng đọc tạo bằng [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) v3 Turbo (Apache-2.0).
