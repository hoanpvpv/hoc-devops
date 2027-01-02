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
[ -e /run/lab-nhanh ] || { : > /run/lab-nhanh
# psql của Debian là một script Perl bọc ngoài, mất thêm hơn một giây mỗi lần gọi, nên trỏ thẳng tới chương trình thật
for x in psql createdb dropdb createuser pg_dump pg_restore; do b=/usr/lib/postgresql/15/bin/$x; [ -x $b ] && ln -sf $b /usr/bin/$x; done
[ -d /run/may ] && cat > /usr/local/bin/tren <<'TREN'
#!/bin/bash
# tren <máy> <lệnh>: chạy lệnh trong một máy của cụm mà không cần ssh (bộ chấm dùng lệnh này)
m=$1; shift; f=/run/may/$m.pid
{ read -r p < $f && read -r c < /proc/$p/comm && [ "$c" = systemd ]; } 2>/dev/null || { p=$(systemctl show -p MainPID --value "may@$m") && [ "\${p:-0}" -gt 1 ] && p=$(pgrep -P "$p" -x systemd | head -1) && [ -n "$p" ] || { echo "máy $m chưa chạy" >&2; exit 97; }; echo $p > $f; }
exec nsenter -t "$p" -m -u -i -n -p -C -r -w -- /bin/bash -c "$*"
TREN
} 2>/dev/null
ma() { curl -sk -o /dev/null -m "\${T:-5}" -w '%{http_code}' "$@"; }
ma3() { ip netns exec khach curl -s -o /dev/null -m "\${T:-4}" -w '%{http_code}' --interface "$@"; }
`;
// Cả bài chấm trong một lượt gửi, vì mỗi lượt tốn thêm 0,2 tới 1 giây. Xong việc nào máy báo ngay việc đó: byte 3 rồi tới 0 hoặc 1.
const cham = l => DAU + l.viec.map(v => `if ( ${v[1]}\n) >/dev/null 2>&1; then k=1; else k=0; fi; echo $k; printf '\\003%s' $k > /dev/ttyS1`).join('\n');
if (typeof module !== 'undefined') module.exports = {MAY, DAU, cham};
