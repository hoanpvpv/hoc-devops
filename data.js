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
  ['user cf','user-cf','Khách mở ứng dụng. Phần giao diện được lưu sẵn trên Cloudflare ở gần khách, nên nó hiện ra trước mà chưa cần tới máy chủ trên AWS.'],
  ['user alb','user-alb','Để có danh sách món, giao diện gọi API qua HTTPS cổng 443. ALB nhận yêu cầu này và giải mã TLS bằng chứng chỉ do ACM cấp.'],
  ['alb ecs','alb-ecs','ALB xem trong target group có những task nào đang khỏe, chọn một task rồi chuyển yêu cầu vào cổng 8080.'],
  ['ecs rds','ecs-rds','Ứng dụng Spring Boot truy vấn PostgreSQL ở cổng 5432. Security Group của database chỉ nhận kết nối từ nhóm của ứng dụng.']]],
 ['Cập nhật phiên bản khi đang có khách', [
  ['gh','','Bạn đẩy code vào nhánh main. Pipeline xem phần nào vừa thay đổi, backend, web hay cả hai, rồi chạy test cho phần đó.'],
  ['gh ecr','gh-ecr','Khi test đạt, pipeline đóng gói ứng dụng thành image, đặt nhãn bằng mã commit rồi đẩy lên ECR.'],
  ['ecr ecs','ecr-ecs','Pipeline đăng ký task definition mới và cập nhật ECS service. ECS chạy task mới, đợi nó khỏe rồi mới tắt task cũ.'],
  ['gh cf','gh-cf','Sau khi API mới chạy ổn, pipeline dùng Wrangler để đưa giao diện mới lên Cloudflare.']]],
 ['Load balancer chính bị mất điện', [
  ['user vip lb1 app','user-vip vip-lb1 lb1-app','Lúc bình thường, LB1 giữ địa chỉ ảo (VIP) và mỗi giây gửi một bản tin VRRP để cho biết nó còn hoạt động.'],
  ['vip','','LB1 mất điện, nên LB2 không còn nhận được bản tin nào.','lb1'],
  ['lb2','vip-lb2','Sau khoảng 3 giây, LB2 nhận lấy VIP và gửi gratuitous ARP để các thiết bị trong mạng biết địa chỉ này đã chuyển sang máy mới.','lb1'],
  ['user vip lb2 app','user-vip vip-lb2 lb2-app','Khách vẫn gọi tới đúng địa chỉ cũ, và yêu cầu bây giờ đi qua LB2.','lb1']]],
 ['Một máy ngừng trả lời lúc nửa đêm', [
  ['app ne','app-ne','Một máy ứng dụng ngừng hoạt động. Prometheus tới lấy số liệu như mọi lần nhưng không nhận được câu trả lời.','app'],
  ['prom','ne-prom','Giá trị up của máy đó bằng 0 trong suốt 30 giây, nên cảnh báo chuyển sang trạng thái firing.'],
  ['prom am hook','prom-am am-hook','Alertmanager gom các cảnh báo giống nhau thành một tin rồi gửi tới webhook.'],
  ['hook llm','hook-llm','Webhook che mật khẩu trong log rồi nhờ LLM tóm tắt. Nếu LLM không trả lời kịp, webhook bỏ qua bước này và vẫn gửi cảnh báo.'],
  ['tg','hook-tg','Người trực nhận tin trên Telegram, có cả phần tóm tắt và log gốc, rồi mở runbook ra làm theo.']]]
];
const INCIDENTS = [ // hành động: [lệnh, kết quả, có ích?]
 {id:'pool', t:'API trả 500 ngay sau deploy', s:'Minh đưa bản mới lên lúc 10:02. Tới 10:04, tỷ lệ lỗi 5xx tăng từ 0% lên 35%, tức là cứ ba khách thì có một người gặp lỗi. Trong khi đó CPU của các task mới chỉ ở mức 20%.', acts:[
  ['aws ecs describe-services … events','10:01 has started 4 tasks\n10:02 registered 4 targets\nrunningCount=8 desiredCount=4 (bản cũ đang rút dần)',1],
  ['aws logs tail /aws/ecs/api --since 10m','WARN HikariPool-1 - Connection is not available, request timed out after 30000ms\nERROR FATAL: remaining connection slots are reserved',1],
  ["select count(*) from pg_stat_activity",'  count | max_connections\n    97  |  100',1],
  ['dig api.example.com','ANSWER: 203.0.113.20  TTL 60  (bình thường)',0],
  ['Khởi động lại RDS','Toàn bộ người dùng mất kết nối 3 phút. Khi database lên lại, 8 task cùng kết nối và lỗi quay về.',-1]],
  opts:['Database cạn kết nối vì bản cũ và mới cùng giữ pool','DNS trỏ sai','Chứng chỉ TLS hết hạn','Task thiếu CPU'],
  why:'Trong lúc deploy, 4 task cũ và 4 task mới cùng chạy, mỗi task giữ 12 kết nối, nên tổng cộng là 96 và gần chạm giới hạn 100 của database. Để khôi phục nhanh, bạn quay về bản trước hoặc giảm số task. Để lỗi không lặp lại, hãy đặt kích thước pool theo công thức (max_connections − phần dự phòng) ÷ số task nhiều nhất lúc deploy, và thêm cảnh báo khi số kết nối vượt 80%.'},
 {id:'disk', t:'Website nội bộ báo 500, máy vẫn ping được', s:'Máy Ubuntu chạy Nginx và một ứng dụng nhỏ. Hôm qua mọi thứ còn hoạt động tốt và từ đó tới giờ không có ai deploy hay sửa cấu hình, nhưng sáng nay người dùng báo trang nào cũng lỗi 500.', acts:[
  ['systemctl status app','Active: active (running) since 21 days ago',1],
  ['journalctl -u app -n 5','OSError: [Errno 28] No space left on device: /var/lib/app/tmp/up_8812',1],
  ['df -h /','/dev/sda2   40G   25G   13G  66% /',1],
  ['df -i /','/dev/sda2  2621440 inode   đã dùng 2621440   còn 0   100% /',1],
  ['free -h','available 3.1Gi (bình thường)',0],
  ['rm -rf /var/lib/app','Ứng dụng mất toàn bộ dữ liệu người dùng tải lên. Sự cố nhỏ thành sự cố lớn.',-1]],
  opts:['Hết dung lượng đĩa','Hết inode vì quá nhiều file nhỏ','Thiếu RAM','Nginx cấu hình sai'],
  why:'Ổ đĩa còn 13 GB nhưng số inode còn lại bằng 0. Mỗi file cần một inode, nên khi có quá nhiều file nhỏ, hệ thống không tạo thêm được file nào dù vẫn còn dung lượng. Bạn tìm thư mục chứa nhiều file nhất bằng lệnh sudo du --inodes -x / | sort -n | tail, xem kỹ rồi xóa những file tạm đã cũ. Sau đó dùng systemd-tmpfiles để dọn định kỳ và đặt cảnh báo trên node_filesystem_files_free.'},
 {id:'split', t:'Truy cập lúc được lúc không qua VIP', s:'Tối qua có người thêm luật firewall trên cả hai load balancer để tăng bảo mật. Từ sáng nay, khách báo rằng lúc thì truy cập được, lúc thì không, và chưa ai tìm ra quy luật.', acts:[
  ['lb1$ ip a show ens33 | grep .100','inet 192.168.56.100/24 scope global secondary ens33',1],
  ['lb2$ ip a show ens33 | grep .100','inet 192.168.56.100/24 scope global secondary ens33',1],
  ['lb2$ tcpdump -ni ens33 vrrp','192.168.56.12 > 224.0.0.18: VRRPv2, prio 100\n(không thấy bản tin nào từ 192.168.56.11)',1],
  ['lb1$ nginx -t','syntax is ok, test is successful',0],
  ['Tăng RAM cho cả hai máy','Tốn 20 phút, chập chờn vẫn còn.',-1]],
  opts:['Nginx quá tải','Split-brain do firewall chặn VRRP','Backend chết','VIP trùng với DHCP'],
  why:'Firewall mới chặn bản tin VRRP, nên LB2 tưởng LB1 đã hỏng và cũng nhận VIP, thành ra hai máy cùng giữ một địa chỉ. Để khách truy cập ổn định trở lại ngay, bạn tắt Keepalived trên LB2. Sau đó mở giao thức IP số 112 tới địa chỉ 224.0.0.18 trên cả hai máy rồi bật lại. Về lâu dài, hãy đưa luật này vào Ansible và đặt cảnh báo khi có hai máy cùng ở trạng thái MASTER.'},
 {id:'ecr', t:'Service mới trên ECS mãi không chạy', s:'Bạn chuyển các task vào private subnet để tăng bảo mật. Kể từ lúc đó, không có task nào khởi động được.', acts:[
  ['aws ecs describe-tasks … stoppedReason','CannotPullContainerError: … dial tcp 52.x.x.x:443: i/o timeout',1],
  ['aws ecr describe-images …','imageTags: ["9f31c2e"], pushedAt hôm nay (image có tồn tại)',1],
  ['aws ec2 describe-route-tables …','10.0.0.0/16 -> local\n(không còn tuyến nào khác)',1],
  ['aws logs tail …','(trống, vì container chưa từng khởi động)',0],
  ['Gắn quyền AdministratorAccess cho role','Lỗi vẫn y nguyên, và giờ task có toàn quyền tài khoản AWS.',-1]],
  opts:['Thiếu quyền IAM kéo image','Tag image sai','Private subnet không có đường ra tới ECR','App lỗi khi khởi động'],
  why:'Bảng định tuyến của private subnet chỉ có tuyến nội bộ, nên task không tới được ECR và kết nối bị timeout. Nếu nguyên nhân là thiếu quyền thì lỗi đã là AccessDenied hoặc 403. Bạn có thể thêm tuyến qua NAT Gateway, hoặc tạo VPC endpoint cho ecr.api, ecr.dkr và logs cùng với gateway endpoint cho S3.'}
];
const PROJECT_Q = [
 ['FamilyMeal','Dịch vụ của bạn deploy kiểu gì, task nằm ở subnet nào? Hãy chứng minh.','Hãy trả lời bằng những gì bạn đã kiểm tra trên hệ thống: lệnh nào cho thấy task nằm ở subnet nào, bảng định tuyến của subnet đó ra sao, và service đang dùng chiến lược deploy gì. Sau đó giải thích ngắn gọn rolling, canary và blue/green khác nhau thế nào, và vì sao dự án dùng cách hiện tại, ví dụ ECS Express Mode mặc định là canary còn service thông thường thì tự chọn. Nếu bạn phát hiện thực tế khác với điều ghi trong CV, cứ nói ra và kể bạn đã phát hiện bằng cách nào.'],
 ['FamilyMeal','Nếu lượng người dùng tăng 10 lần, chỗ nào hỏng trước?','Nhiều khả năng là database, vì nó sẽ hết kết nối hoặc truy vấn chậm trước khi các task thiếu CPU. Trước tiên cần đo để biết giới hạn thật nằm ở đâu, sau đó thêm index cho truy vấn chậm, tính lại kích thước pool, thêm cache, bật autoscaling cho ECS, và cuối cùng mới tính tới read replica. Phần giao diện tĩnh nằm trên Cloudflare nên gần như không bị ảnh hưởng.'],
 ['FamilyMeal','Hệ thống này tốn bao nhiêu tiền mỗi tháng, giảm chi phí thế nào?','Bạn nên mở Cost Explorer trước ngày phỏng vấn để nêu được con số thật. Những phần tính tiền theo giờ gồm ALB, Fargate, RDS, NAT Gateway và địa chỉ IPv4 công cộng. Để giảm chi phí, bạn có thể chọn lại cỡ task cho vừa với mức sử dụng, tắt môi trường thử ngoài giờ làm việc, dùng VPC endpoint thay cho NAT ở những chỗ hợp lý, và đặt AWS Budgets để được báo sớm.'],
 ['HA và Ansible','Vì sao tự dựng Keepalived khi AWS đã có ALB?','Em tự dựng để hiểu những việc mà ALB đang làm thay mình, như kiểm tra sức khỏe, chuyển đổi khi một máy hỏng, và cách VRRP với ARP phối hợp. Cách này cũng vẫn được dùng ở những nơi chạy máy chủ riêng, còn khi triển khai trên AWS thì em chọn ALB. Khi trả lời, bạn hãy kèm thời gian gián đoạn mà bạn tự đo được trong lab.'],
 ['HA và Ansible','Anh kiểm thử failover thế nào? Kết quả ra sao?','Bạn kể lại như một thí nghiệm: cho một vòng lặp gọi vào VIP mỗi 0,2 giây, rồi lần lượt tạo hai kiểu hỏng là dừng riêng Nginx và tắt cả máy. Sau đó nêu số giây gián đoạn của từng trường hợp và giải thích vì sao chúng khác nhau. Cuối cùng, nói thêm rằng bạn cũng đã kiểm tra điều gì xảy ra khi máy chính hoạt động trở lại.'],
 ['Giám sát và AI','LLM đưa ra kết luận sai lúc sự cố thì sao?','Tin nhắn luôn kèm log gốc nên người trực đối chiếu được ngay. LLM chỉ đưa ra giả thuyết cùng dòng log làm căn cứ, và nó không có quyền chạy lệnh nào, vì vậy một kết luận sai không gây thêm thiệt hại cho hệ thống. Nếu LLM bị lỗi hoặc trả lời chậm, cảnh báo vẫn được gửi đi, và mật khẩu trong log đã được che từ trước.'],
 ['Giám sát và AI','Làm sao để người trực không bị ngập cảnh báo?','Với mỗi cảnh báo, em tự hỏi người nhận lúc 3 giờ sáng sẽ phải làm gì, và nếu không có việc gì thì chuyển nó thành một biểu đồ trên dashboard. Em ưu tiên báo theo triệu chứng mà khách gặp phải, dùng for để bỏ qua những lúc tăng thoáng qua, group_by để gom tin và inhibit để bỏ cảnh báo phụ. Định kỳ em rà lại những cảnh báo không ai xử lý để xóa hoặc hạ mức.'],
 ['Bản thân','Phần nào trong CV bạn làm sâu nhất, phần nào mới chỉ thử qua?','Bạn hãy trả lời đúng với thực tế. Chọn một phần mà bạn giải thích được cả cách nó hoạt động bên trong, rồi nói rõ phần nào bạn mới làm ở mức lab, ví dụ Kubernetes, kèm theo kế hoạch học tiếp. Người phỏng vấn thường sẽ hỏi sâu thêm, nên nói trước giới hạn của mình sẽ giúp bạn không bị hỏi vào chỗ chưa biết.'],
 ['Bản thân','Vì sao chọn hạ tầng và DevOps thay vì lập trình?','Bạn nên kể một chuyện có thật, ví dụ lần đầu tự đưa FamilyMeal lên production, hoặc một lỗi vận hành khiến bạn thức tới khuya để tìm cho ra. Kể xem lúc đó bạn đã làm gì và điều gì khiến bạn muốn làm tiếp công việc này, vì chi tiết cụ thể giúp người nghe hiểu bạn hơn là những lý do chung chung.'],
 ['Tiếng Anh','Could you introduce yourself?','My name is [your name]. I am a final-year IT student at [your university], and I focus on infrastructure and operations. I have built three hands-on projects. The first one is FamilyMeal, a web app running on ECS Fargate behind an ALB, with a CI/CD pipeline in GitHub Actions. The second is a high-availability load balancer cluster with Nginx and Keepalived, configured by Ansible. The third is a monitoring stack that sends alerts to Telegram with a short log summary. I am looking for a full-time internship where I can work on real systems. (Bạn tập nói phần này trong khoảng 45 giây, và chỉ giữ những ý mà bạn giải thích thêm được khi bị hỏi tiếp.)'],
 ['Tiếng Anh','Walk me through an incident you handled.','Kể theo bốn bước và dùng thì quá khứ. Ví dụ: “After a deployment, about 30% of API requests started returning 500 errors. I noticed it from an alert after three minutes. The timing matched the deployment, so I rolled back to the previous revision first, and the errors stopped. Then I looked for the root cause: during the rolling update we had twice as many tasks, so we ran out of database connections. As a follow-up, I reduced the pool size and added an alert on connection usage.” Hãy thay bằng sự cố có thật của bạn.'],
 ['Tiếng Anh','What is the difference between high availability and disaster recovery?','High availability keeps the service running when one component fails, usually automatically and within seconds. Disaster recovery is the plan to bring the service back after losing a whole site or losing data, and we measure it with RPO and RTO. In my lab, the Keepalived cluster is high availability. A database backup that I restore on another machine is part of disaster recovery.'],
 ['Tiếng Anh','What do you do when you do not know the answer?','Bạn nên nói thật và cho thấy cách mình tìm ra câu trả lời: “I have not worked with that yet. Based on what I know about similar tools, I would expect it to work like this. To confirm, I would check the official documentation and test it in a small lab.” Nếu chưa nghe rõ câu hỏi, bạn nói “Could you rephrase the question, please?” thay vì đoán.'],
];
