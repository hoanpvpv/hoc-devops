// Sơ đồ, tình huống sự cố và câu hỏi dự án. Bài học nằm trong lessons.json.
const NODES = { // id: [x, y, nhãn, bài học]
  gh:[290,48,'GitHub Actions','cicd'], ecr:[520,48,'ECR','ecs'], user:[82,200,'Người dùng','tcpip'],
  cf:[290,130,'Cloudflare','cloudflare'], alb:[290,212,'ALB + ACM','ecs'], ecs:[520,212,'ECS Fargate','ecs'], rds:[750,212,'RDS PostgreSQL','database'],
  vip:[290,350,'VIP','ha'], lb1:[520,315,'Nginx LB1','nginx'], lb2:[520,387,'Nginx LB2','ha'], app:[750,350,'App 1, App 2','docker'],
  ne:[985,387,'Node Exporter','monitoring'], prom:[985,305,'Prometheus','monitoring'], am:[985,223,'Alertmanager','alert'], hook:[985,141,'Webhook','alert'], llm:[770,100,'LLM / Ollama','alert'], tg:[985,48,'Telegram','incident']
};
const EDGES = ['gh-ecr','gh-cf','ecr-ecs','user-cf','user-alb','alb-ecs','ecs-rds','user-vip','vip-lb1','vip-lb2','lb1-app','lb2-app','app-ne','ne-prom','prom-am','am-hook','hook-llm','hook-tg'];
const SCENES = [
 ['Khách mở thực đơn', [
  ['user cf','user-cf','Khách chạm vào biểu tượng ứng dụng. Giao diện nằm sẵn ở sạp đầu ngõ, tức Cloudflare, nên hiện ra ngay mà chưa cần làm phiền tới AWS.'],
  ['user alb','user-alb','Giờ cần thực đơn thật, giao diện gọi API qua HTTPS cổng 443. ALB đón ở cửa và mở lớp khóa TLS bằng chứng chỉ ACM.'],
  ['alb ecs','alb-ecs','ALB nhìn danh sách những bếp đang khỏe (target group), chọn một bếp, rồi chuyển phiếu vào cổng 8080.'],
  ['ecs rds','ecs-rds','Bếp mở sổ cái: Spring Boot hỏi PostgreSQL ở cổng 5432. Cửa phòng này chỉ mở cho người đeo thẻ của ứng dụng.']]],
 ['Đổi thực đơn lúc đang đông khách', [
  ['gh','','Bạn push vào main. Pipeline xem phần nào vừa đổi, backend, web hay cả hai, rồi nếm thử bằng test.'],
  ['gh ecr','gh-ecr','Test xanh: đóng hộp thành Docker image, dán nhãn bằng mã commit, cất vào kho ECR.'],
  ['ecr ecs','ecr-ecs','Đăng ký bản mô tả công việc mới và báo cho ECS. Đầu bếp mới đứng vững rồi người cũ mới được về.'],
  ['gh cf','gh-cf','API mới chạy ổn, lúc này mới thay tờ thực đơn ở Cloudflare bằng Wrangler.']]],
 ['Người gác cửa ngất giữa trưa', [
  ['user vip lb1 app','user-vip vip-lb1 lb1-app','Bình thường: LB1 cầm tấm biển (IP ảo) và mỗi giây lại hô "tôi còn đây" bằng bản tin VRRP.'],
  ['vip','','LB1 mất điện. LB2 lắng tai và không còn nghe thấy gì nữa.','lb1'],
  ['lb2','vip-lb2','Im lặng khoảng 3 giây, LB2 cầm lấy biển và báo cho cả mạng bằng gratuitous ARP.','lb1'],
  ['user vip lb2 app','user-vip vip-lb2 lb2-app','Khách vẫn gọi đúng địa chỉ cũ và không hề biết vừa có chuyện.','lb1']]],
 ['Chuông reo lúc nửa đêm', [
  ['app ne','app-ne','Một máy im bặt. Người y tá Prometheus tới gõ cửa mà không ai trả lời.','app'],
  ['prom','ne-prom','Gõ suốt 30 giây vẫn im, up == 0. Cảnh báo chuyển sang firing.'],
  ['prom am hook','prom-am am-hook','Alertmanager gom những tin giống nhau thành một rồi gọi webhook.'],
  ['hook llm','hook-llm','Webhook che mật khẩu trong log rồi nhờ LLM tóm tắt. LLM có ngủ quên thì bỏ qua bước này, chuông vẫn reo.'],
  ['tg','hook-tg','Người trực nhận tin kèm gợi ý và log gốc, dụi mắt, rồi mở runbook.']]]
];
const INCIDENTS = [ // hành động: [lệnh, kết quả, có ích?]
 {id:'pool', t:'API trả 500 ngay sau deploy', s:'10:02, Minh vừa đưa bản mới lên và đi rót cà phê. 10:04, cứ ba khách thì một người gặp lỗi: tỷ lệ 5xx nhảy từ 0% lên 35%. CPU của task mới có 20%, trông rất thảnh thơi.', acts:[
  ['aws ecs describe-services … events','10:01 has started 4 tasks\n10:02 registered 4 targets\nrunningCount=8 desiredCount=4 (bản cũ đang rút dần)',1],
  ['aws logs tail /aws/ecs/api --since 10m','WARN HikariPool-1 - Connection is not available, request timed out after 30000ms\nERROR FATAL: remaining connection slots are reserved',1],
  ["select count(*) from pg_stat_activity",'  count | max_connections\n    97  |  100',1],
  ['dig api.example.com','ANSWER: 203.0.113.20  TTL 60  (bình thường)',0],
  ['Khởi động lại RDS','Toàn bộ người dùng mất kết nối 3 phút. Khi database lên lại, 8 task cùng kết nối và lỗi quay về.',-1]],
  opts:['Database cạn kết nối vì bản cũ và mới cùng giữ pool','DNS trỏ sai','Chứng chỉ TLS hết hạn','Task thiếu CPU'],
  why:'Lúc deploy, đầu bếp cũ chưa về mà đầu bếp mới đã tới: 8 task × pool 12 = 96 kết nối, sát trần 100 ghế. Cầm máu: rollback hoặc giảm số task. Phòng ngừa: giới hạn pool theo công thức (max_connections − dự phòng) ÷ số task tối đa lúc deploy, và cảnh báo ở 80%.'},
 {id:'disk', t:'Website nội bộ báo 500, máy vẫn ping được', s:'Máy Ubuntu chạy Nginx và một ứng dụng nhỏ. Hôm qua mọi thứ còn tốt, không ai deploy, không ai động vào. Vậy mà sáng nay nó giở chứng.', acts:[
  ['systemctl status app','Active: active (running) since 21 days ago',1],
  ['journalctl -u app -n 5','OSError: [Errno 28] No space left on device: /var/lib/app/tmp/up_8812',1],
  ['df -h /','/dev/sda2   40G   25G   13G  66% /',1],
  ['df -i /','/dev/sda2  2621440 inode   đã dùng 2621440   còn 0   100% /',1],
  ['free -h','available 3.1Gi (bình thường)',0],
  ['rm -rf /var/lib/app','Ứng dụng mất toàn bộ dữ liệu người dùng tải lên. Sự cố nhỏ thành sự cố lớn.',-1]],
  opts:['Hết dung lượng đĩa','Hết inode vì quá nhiều file nhỏ','Thiếu RAM','Nginx cấu hình sai'],
  why:'Kho còn chỗ, chỉ là hết sạch nhãn dán: dung lượng còn 13 GB nhưng inode bằng 0. Tìm thư mục nhiều file: sudo du --inodes -x / | sort -n | tail. Dọn file tạm cũ có chọn lọc, rồi thêm systemd-tmpfiles và cảnh báo node_filesystem_files_free.'},
 {id:'split', t:'Truy cập lúc được lúc không qua VIP', s:'Tối qua có người siết firewall trên hai load balancer cho an toàn. Sáng nay khách báo lúc vào được, lúc không, chẳng theo quy luật nào.', acts:[
  ['lb1$ ip a show ens33 | grep .100','inet 192.168.56.100/24 scope global secondary ens33',1],
  ['lb2$ ip a show ens33 | grep .100','inet 192.168.56.100/24 scope global secondary ens33',1],
  ['lb2$ tcpdump -ni ens33 vrrp','192.168.56.12 > 224.0.0.18: VRRPv2, prio 100\n(không thấy bản tin nào từ 192.168.56.11)',1],
  ['lb1$ nginx -t','syntax is ok, test is successful',0],
  ['Tăng RAM cho cả hai máy','Tốn 20 phút, chập chờn vẫn còn.',-1]],
  opts:['Nginx quá tải','Split-brain do firewall chặn VRRP','Backend chết','VIP trùng với DHCP'],
  why:'Hai người cùng cầm biển vì không ai nghe thấy ai: cả hai máy đều giữ VIP. Cho phép VRRP (giao thức IP số 112, tới 224.0.0.18) trên cả hai máy. Tắt Keepalived trên LB2 để giảm thiểu ngay. Phòng ngừa: đưa luật vào Ansible và cảnh báo khi có hai MASTER.'},
 {id:'ecr', t:'Service mới trên ECS mãi không chạy', s:'Bạn chuyển task vào private subnet cho an toàn, đúng như sách dạy. Từ đó không task nào lên nổi.', acts:[
  ['aws ecs describe-tasks … stoppedReason','CannotPullContainerError: … dial tcp 52.x.x.x:443: i/o timeout',1],
  ['aws ecr describe-images …','imageTags: ["9f31c2e"], pushedAt hôm nay (image có tồn tại)',1],
  ['aws ec2 describe-route-tables …','10.0.0.0/16 -> local\n(không còn tuyến nào khác)',1],
  ['aws logs tail …','(trống, vì container chưa từng khởi động)',0],
  ['Gắn quyền AdministratorAccess cho role','Lỗi vẫn y nguyên, và giờ task có toàn quyền tài khoản AWS.',-1]],
  opts:['Thiếu quyền IAM kéo image','Tag image sai','Private subnet không có đường ra tới ECR','App lỗi khi khởi động'],
  why:'Phòng kín không có cửa ra thì sao đi lấy hàng được. Timeout là vấn đề đường đi; nếu thiếu chìa thì nó báo AccessDenied hoặc 403. Thêm NAT Gateway, hoặc VPC endpoint cho ecr.api, ecr.dkr, logs và gateway endpoint cho S3.'}
];
const PROJECT_Q = [
 ['FamilyMeal','Dịch vụ của bạn deploy kiểu gì, task nằm ở subnet nào? Hãy chứng minh.','Đừng đọc lại CV, hãy đưa bằng chứng: lệnh bạn đã dùng để xem subnet, route table và chiến lược deploy, rồi kết quả của nó. Phân biệt rolling, canary, blue/green bằng một câu cho mỗi kiểu. Nói vì sao chọn, ví dụ ECS Express Mode mặc định canary còn service thường thì tự chọn. Nếu thực tế khác tài liệu, nói thẳng ra; người phỏng vấn thường thích điều đó hơn một câu trả lời trơn tru.'],
 ['FamilyMeal','Nếu lượng người dùng tăng 10 lần, chỗ nào hỏng trước?','Thường là database: hết ghế (kết nối) và truy vấn chậm, trước khi thiếu CPU ở task. Thứ tự làm: đo đã, rồi thêm index, giới hạn pool, cache, autoscaling cho ECS, read replica. Giao diện tĩnh ở edge gần như không hề hấn gì.'],
 ['FamilyMeal','Hệ thống này tốn bao nhiêu tiền mỗi tháng, giảm chi phí thế nào?','Mở Cost Explorer trước ngày phỏng vấn và nêu con số thật. Phần tính theo giờ gồm ALB, Fargate, RDS, NAT Gateway, IPv4 công cộng. Cách giảm: chọn đúng cỡ task, tắt môi trường thử ngoài giờ, VPC endpoint thay NAT khi hợp lý, đặt Budgets.'],
 ['HA và Ansible','Vì sao tự dựng Keepalived khi AWS đã có ALB?','Vì muốn biết ALB đang làm hộ mình việc gì. Tự dựng thì phải hiểu VRRP, ARP, health check, failover, và môi trường on-premise vẫn dùng cách này. Trên AWS thì em chọn ALB. Kèm con số gián đoạn bạn tự đo được trong lab.'],
 ['HA và Ansible','Anh kiểm thử failover thế nào? Kết quả ra sao?','Kể như một thí nghiệm: gọi vào VIP mỗi 0,2 giây, rồi tạo hai kiểu hỏng, dừng riêng Nginx và tắt cả máy. Nêu số giây gián đoạn của từng trường hợp, giải thích vì sao khác nhau, và nói thêm là đã kiểm tra cả lúc máy chính quay lại.'],
 ['Giám sát và AI','LLM đưa ra kết luận sai lúc sự cố thì sao?','Thì người trực vẫn còn log gốc để đối chiếu. AI chỉ đưa giả thuyết kèm dòng log làm bằng chứng, và không có quyền chạy lệnh nào, nên sai cũng không phá được gì. LLM lỗi thì cảnh báo vẫn tới. Bí mật được che trước khi gửi.'],
 ['Giám sát và AI','Làm sao để người trực không bị ngập cảnh báo?','Mỗi chuông phải trả lời được câu: nhận nó lúc 3 giờ sáng thì làm gì? Báo theo triệu chứng, dùng for, group_by, inhibit. Định kỳ rà lại những cảnh báo không ai xử lý, rồi xóa hoặc hạ mức.'],
 ['Bản thân','Phần nào trong CV bạn làm sâu nhất, phần nào mới chỉ thử qua?','Trả lời thật. Chọn một phần bạn giải thích được tới tầng cơ chế, và nói rõ phần nào mới ở mức lab, ví dụ Kubernetes. Kèm một kế hoạch học tiếp cụ thể. Người biết ranh giới hiểu biết của mình đáng tin hơn người cái gì cũng thạo.'],
 ['Bản thân','Vì sao chọn hạ tầng và DevOps thay vì lập trình?','Kể một chuyện thật: lần tự đưa FamilyMeal lên production, hay một lỗi vận hành khiến bạn thức tới khuya mà vẫn thấy vui. Một câu chuyện nhỏ và thật thuyết phục hơn mười câu chung chung.']
];
