// Sơ đồ, tình huống sự cố và câu hỏi dự án. Bài học nằm trong lessons.json.
const NODES = { // id: [x, y, nhãn, bài học]
  gh:[290,48,'GitHub Actions','cicd'], ecr:[520,48,'ECR','ecs'], user:[82,200,'Người dùng','tcpip'],
  cf:[290,130,'Cloudflare','cloudflare'], alb:[290,212,'ALB + ACM','ecs'], ecs:[520,212,'ECS Fargate','ecs'], rds:[750,212,'RDS PostgreSQL','database'],
  vip:[290,350,'VIP','ha'], lb1:[520,315,'Nginx LB1','nginx'], lb2:[520,387,'Nginx LB2','ha'], app:[750,350,'App 1, App 2','docker'],
  ne:[985,387,'Node Exporter','monitoring'], prom:[985,305,'Prometheus','monitoring'], am:[985,223,'Alertmanager','alert'], hook:[985,141,'Webhook','alert'], llm:[770,100,'LLM / Ollama','alert'], tg:[985,48,'Telegram','incident']
};
const EDGES = ['gh-ecr','gh-cf','ecr-ecs','user-cf','user-alb','alb-ecs','ecs-rds','user-vip','vip-lb1','vip-lb2','lb1-app','lb2-app','app-ne','ne-prom','prom-am','am-hook','hook-llm','hook-tg'];
const SCENES = [
 ['Một request', [
  ['user cf','user-cf','Mở web: DNS trả về Cloudflare. File giao diện được phục vụ ngay từ edge, không chạm tới AWS.'],
  ['user alb','user-alb','Giao diện gọi API qua HTTPS cổng 443. ALB giải mã TLS bằng chứng chỉ ACM.'],
  ['alb ecs','alb-ecs','ALB chọn một task khỏe mạnh trong target group và chuyển HTTP tới cổng 8080.'],
  ['ecs rds','ecs-rds','Spring Boot truy vấn PostgreSQL cổng 5432. Security group chỉ cho phép task của app đi vào.']]],
 ['Deploy bản mới', [
  ['gh','','Push vào main. Pipeline so sánh file thay đổi để biết cần deploy backend, web hay cả hai, rồi chạy test.'],
  ['gh ecr','gh-ecr','Test xanh: build Docker image, gắn tag theo commit SHA và đẩy lên ECR.'],
  ['ecr ecs','ecr-ecs','Đăng ký task definition mới, cập nhật ECS. Bản mới phải khỏe thì bản cũ mới tắt.'],
  ['gh cf','gh-cf','API mới đã chạy, lúc này mới đưa giao diện lên Cloudflare bằng Wrangler.']]],
 ['Load balancer chết', [
  ['user vip lb1 app','user-vip vip-lb1 lb1-app','Bình thường: LB1 là MASTER, giữ IP ảo và phát bản tin VRRP mỗi giây.'],
  ['vip','','LB1 mất điện. LB2 không còn nghe thấy bản tin.','lb1'],
  ['lb2','vip-lb2','Sau khoảng 3 giây, LB2 lên MASTER, nhận VIP và gửi gratuitous ARP.','lb1'],
  ['user vip lb2 app','user-vip vip-lb2 lb2-app','Người dùng vẫn gọi đúng IP cũ, không cần đổi gì.','lb1']]],
 ['Cảnh báo lúc nửa đêm', [
  ['app ne','app-ne','Một máy ngừng phản hồi. Prometheus không lấy được số liệu.','app'],
  ['prom','ne-prom','Biểu thức up == 0 đúng liên tục 30 giây nên cảnh báo chuyển sang firing.'],
  ['prom am hook','prom-am am-hook','Alertmanager gom các cảnh báo giống nhau rồi gọi webhook.'],
  ['hook llm','hook-llm','Webhook che mật khẩu trong log, nhờ LLM tóm tắt. LLM lỗi thì bỏ qua bước này.'],
  ['tg','hook-tg','Người trực nhận cảnh báo, gợi ý và log gốc, rồi mở runbook.']]]
];
const INCIDENTS = [ // hành động: [lệnh, kết quả, có ích?]
 {id:'pool', t:'API trả 500 ngay sau deploy', s:'10:02, bản mới vừa lên production. 10:04, tỷ lệ lỗi 5xx tăng từ 0% lên 35%. CPU của task chỉ 20%.', acts:[
  ['aws ecs describe-services … events','10:01 has started 4 tasks\n10:02 registered 4 targets\nrunningCount=8 desiredCount=4 (bản cũ đang rút dần)',1],
  ['aws logs tail /aws/ecs/api --since 10m','WARN HikariPool-1 - Connection is not available, request timed out after 30000ms\nERROR FATAL: remaining connection slots are reserved',1],
  ["select count(*) from pg_stat_activity",'  count | max_connections\n    97  |  100',1],
  ['dig api.example.com','ANSWER: 203.0.113.20  TTL 60  (bình thường)',0],
  ['Khởi động lại RDS','Toàn bộ người dùng mất kết nối 3 phút. Khi database lên lại, 8 task cùng kết nối và lỗi quay về.',-1]],
  opts:['Database cạn kết nối vì bản cũ và mới cùng giữ pool','DNS trỏ sai','Chứng chỉ TLS hết hạn','Task thiếu CPU'],
  why:'8 task × pool 12 = 96 kết nối, sát trần 100. Giảm thiểu: rollback hoặc giảm số task. Phòng ngừa: giới hạn pool theo công thức (max_connections − dự phòng) ÷ số task tối đa lúc deploy, và cảnh báo ở 80%.'},
 {id:'disk', t:'Website nội bộ báo 500, máy vẫn ping được', s:'Máy Ubuntu chạy Nginx và một ứng dụng nhỏ. Hôm qua mọi thứ còn tốt, không ai deploy.', acts:[
  ['systemctl status app','Active: active (running) since 21 days ago',1],
  ['journalctl -u app -n 5','OSError: [Errno 28] No space left on device: /var/lib/app/tmp/up_8812',1],
  ['df -h /','/dev/sda2   40G   25G   13G  66% /',1],
  ['df -i /','/dev/sda2  2621440 inode   đã dùng 2621440   còn 0   100% /',1],
  ['free -h','available 3.1Gi (bình thường)',0],
  ['rm -rf /var/lib/app','Ứng dụng mất toàn bộ dữ liệu người dùng tải lên. Sự cố nhỏ thành sự cố lớn.',-1]],
  opts:['Hết dung lượng đĩa','Hết inode vì quá nhiều file nhỏ','Thiếu RAM','Nginx cấu hình sai'],
  why:'Dung lượng còn 13 GB nhưng inode bằng 0. Tìm thư mục nhiều file: sudo du --inodes -x / | sort -n | tail. Dọn file tạm cũ có chọn lọc, rồi thêm systemd-tmpfiles và cảnh báo node_filesystem_files_free.'},
 {id:'split', t:'Truy cập lúc được lúc không qua VIP', s:'Tối qua có người siết firewall trên hai load balancer. Sáng nay người dùng báo kết nối chập chờn.', acts:[
  ['lb1$ ip a show ens33 | grep .100','inet 192.168.56.100/24 scope global secondary ens33',1],
  ['lb2$ ip a show ens33 | grep .100','inet 192.168.56.100/24 scope global secondary ens33',1],
  ['lb2$ tcpdump -ni ens33 vrrp','192.168.56.12 > 224.0.0.18: VRRPv2, prio 100\n(không thấy bản tin nào từ 192.168.56.11)',1],
  ['lb1$ nginx -t','syntax is ok, test is successful',0],
  ['Tăng RAM cho cả hai máy','Tốn 20 phút, chập chờn vẫn còn.',-1]],
  opts:['Nginx quá tải','Split-brain do firewall chặn VRRP','Backend chết','VIP trùng với DHCP'],
  why:'Cả hai máy cùng giữ VIP vì không nghe thấy nhau. Cho phép VRRP (giao thức IP số 112, tới 224.0.0.18) trên cả hai máy. Tắt Keepalived trên LB2 để giảm thiểu ngay. Phòng ngừa: đưa luật vào Ansible và cảnh báo khi có hai MASTER.'},
 {id:'ecr', t:'Service mới trên ECS mãi không chạy', s:'Bạn chuyển task sang private subnet cho an toàn. Từ đó không task nào lên được.', acts:[
  ['aws ecs describe-tasks … stoppedReason','CannotPullContainerError: … dial tcp 52.x.x.x:443: i/o timeout',1],
  ['aws ecr describe-images …','imageTags: ["9f31c2e"], pushedAt hôm nay (image có tồn tại)',1],
  ['aws ec2 describe-route-tables …','10.0.0.0/16 -> local\n(không còn tuyến nào khác)',1],
  ['aws logs tail …','(trống, vì container chưa từng khởi động)',0],
  ['Gắn quyền AdministratorAccess cho role','Lỗi vẫn y nguyên, và giờ task có toàn quyền tài khoản AWS.',-1]],
  opts:['Thiếu quyền IAM kéo image','Tag image sai','Private subnet không có đường ra tới ECR','App lỗi khi khởi động'],
  why:'Timeout là vấn đề mạng; thiếu quyền sẽ báo AccessDenied hoặc 403. Thêm NAT Gateway, hoặc VPC endpoint cho ecr.api, ecr.dkr, logs và gateway endpoint cho S3.'}
];
const PROJECT_Q = [
 ['FamilyMeal','Dịch vụ của bạn deploy kiểu gì, task nằm ở subnet nào? Hãy chứng minh.','Nêu lệnh đã dùng để kiểm tra subnet, route table và chiến lược deploy, rồi đọc kết quả. Phân biệt rolling, canary, blue/green. Nói được vì sao chọn cách đó, ví dụ ECS Express Mode luôn canary còn service thường chọn được. Nếu thực tế khác tài liệu thì nói thẳng.'],
 ['FamilyMeal','Nếu lượng người dùng tăng 10 lần, chỗ nào hỏng trước?','Thường là database: số kết nối và truy vấn chậm, trước khi thiếu CPU ở task. Các bước: đo, thêm index, giới hạn pool, cache, autoscaling cho ECS, read replica. Frontend tĩnh ở edge gần như không bị ảnh hưởng.'],
 ['FamilyMeal','Hệ thống này tốn bao nhiêu tiền mỗi tháng, giảm chi phí thế nào?','Mở Cost Explorer và nêu con số thật. Phần tính theo giờ gồm ALB, Fargate, RDS, NAT Gateway, IPv4 công cộng. Cách giảm: chọn đúng cỡ task, tắt môi trường thử ngoài giờ, VPC endpoint thay NAT khi hợp lý, đặt Budgets.'],
 ['HA và Ansible','Vì sao tự dựng Keepalived khi AWS đã có ALB?','Mục tiêu là hiểu cơ chế bên dưới: VRRP, ARP, health check, failover. Môi trường on-premise vẫn dùng. Trên AWS thì chọn ALB. Nêu con số gián đoạn tự đo được trong lab.'],
 ['HA và Ansible','Anh kiểm thử failover thế nào? Kết quả ra sao?','Gọi liên tục mỗi 0,2 giây vào VIP, tạo hai kiểu hỏng: dừng Nginx và tắt cả máy. Ghi thời gian gián đoạn từng trường hợp, giải thích sự khác nhau, và kiểm tra cả lúc máy chính quay lại.'],
 ['Giám sát và AI','LLM đưa ra kết luận sai lúc sự cố thì sao?','AI chỉ đưa giả thuyết kèm dòng log làm bằng chứng, luôn gửi kèm log gốc. Nó không có quyền chạy lệnh. LLM lỗi thì cảnh báo vẫn tới. Bí mật được che trước khi gửi.'],
 ['Giám sát và AI','Làm sao để người trực không bị ngập cảnh báo?','Chỉ báo việc cần hành động, báo theo triệu chứng, dùng for, group_by, inhibit. Rà lại cảnh báo không ai xử lý và xóa hoặc hạ mức.'],
 ['Bản thân','Phần nào trong CV bạn làm sâu nhất, phần nào mới chỉ thử qua?','Trả lời thật. Chọn một phần giải thích được tới tầng cơ chế, và nói rõ phần mới ở mức lab, ví dụ Kubernetes. Nêu kế hoạch học tiếp cụ thể.'],
 ['Bản thân','Vì sao chọn hạ tầng và DevOps thay vì lập trình?','Gắn với trải nghiệm thật: lần tự đưa FamilyMeal lên production, một lỗi vận hành khiến bạn muốn tìm hiểu sâu. Tránh câu chung chung.']
];
