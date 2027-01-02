// Phần dùng chung giữa trang web và bộ kiểm thử: danh sách máy ảo và cách chấm bài.
const MAY = {
  goc: {ram: 256, ten: 'một máy Debian 12'},
  cum: {ram: 320, ten: 'cụm lb1, lb2, app1, app2 và một máy bàn'},
  docker: {ram: 640, ten: 'một máy Debian 12 có Docker'},
  giamsat: {ram: 512, ten: 'một máy có Prometheus và Alertmanager'},
  mysql: {ram: 320, ten: 'một máy Debian 12 có MariaDB'},
};
const DAU = `export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin LANG=C.UTF-8 SYSTEMD_PAGER= PAGER=cat HOME=/root; cd /root
[ -e /etc/sudoers.d/lab ] || { echo 'Defaults !use_pty' > /etc/sudoers.d/lab; echo '\\pset pager off' >> /etc/postgresql-common/psqlrc; printf '[core]\\n\\tpager = less -FRX\\n' >> /etc/gitconfig; } 2>/dev/null  # để dán nhiều dòng lệnh mà không bị sudo, psql hay git nuốt mất
ma() { curl -sk -o /dev/null -m "\${T:-5}" -w '%{http_code}' "$@"; }
ma3() { ip netns exec khach curl -s -o /dev/null -m "\${T:-4}" -w '%{http_code}' --interface "$@"; }
`;
// Cả bài chấm trong một lượt gửi, vì mỗi lượt tốn thêm 0,2 tới 1 giây. Xong việc nào máy báo ngay việc đó: byte 3 rồi tới 0 hoặc 1.
const cham = l => DAU + l.viec.map(v => `if ( ${v[1]}\n) >/dev/null 2>&1; then k=1; else k=0; fi; echo $k; printf '\\003%s' $k > /dev/ttyS1`).join('\n');
if (typeof module !== 'undefined') module.exports = {MAY, DAU, cham};
