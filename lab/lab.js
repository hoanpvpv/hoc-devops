// Trang lab: danh sách, đề bài, terminal và chấm bài.
// Lab "máy thật" chạy Debian 12 trong trình duyệt bằng v86; lab "mô phỏng" chạy bằng may.js. Mọi file đều nằm cùng trang này.
const Lab = (() => {
let H = null, THAT = [], GIA = [], ALL = [], may = null, luot = 0;
const $ = s => document.querySelector(s), nghi = ms => new Promise(r => setTimeout(r, ms));
const KHO = ['Làm quen', 'Dễ', 'Vừa', 'Khó'], TRANG = 'https://hoanpvpv.github.io/hoc-devops/', COI_MAY = /^(claude\.ai|.*\.claude\.ai|.*claudeusercontent\.com)$/;
const chayDuoc = () => !COI_MAY.test(location.hostname) && location.protocol !== 'about:' && location.origin !== 'null';
const that = l => l.may !== 'gia', xong = l => !!H.get('tl:' + l.id);

// Trang đầu chỉ cần danh sách (ds.json). Đề bài tới khi mở một lab, còn máy mô phỏng chỉ tải khi lab đó dùng tới.
async function init(h) { H = h; THAT = await fetch('lab/ds.json?v=13').then(r => r.json()).catch(() => []); }
const xep = () => { const tt = H.L().map(l => l.id); ALL = THAT.sort((a, b) => tt.indexOf(a.bai) - tt.indexOf(b.bai) || a.kho - b.kho); };
const gop = a => a.forEach(x => Object.assign(ALL.find(l => l.id === x.id) || {}, x)), lan = {}, mot1 = (k, f) => lan[k] ??= f().catch(e => { delete lan[k]; throw e; });
const deThat = () => mot1('that', () => fetch('lab/that.json?v=13').then(r => { if (!r.ok) throw new Error('that.json'); return r.json(); }).then(gop));
const deGia = () => mot1('gia', () => js('lab/may.js?v=13').then(() => js('lab/gia-lap.js?v=13')).then(() => gop(LABS)));
const chiTiet = () => deThat();
const cua = id => ALL.filter(l => l.bai === id);
const dem = () => [ALL.filter(xong).length, ALL.length];

const dong = l => `<li><a href="#lab/${l.id}"><i class="den ${xong(l) ? 'lit' : ''}"></i><b>${H.esc(l.ten)}</b><small>${KHO[l.kho]}, khoảng ${l.phut} phút, ${that(l) ? 'máy Linux thật' : 'mô phỏng'}</small><span class="t">${xong(l) ? 'Đã giải' : ''}</span></a></li>`;
const hop = id => { const a = cua(id); return a.length ? `<section class="labbox"><h2>Lab làm ngay trên trang</h2><p>Bạn không cần cài gì. Trang mở sẵn một máy, bạn gõ lệnh ngay trong terminal rồi bấm kiểm tra. Lab làm quen chỉ dẫn từng bước, còn các lab khác là một sự cố để bạn tự tìm.</p><ul class="les">${a.map(dong).join('')}</ul></section>` : ''; };

function list() {
  const L = H.L(), [d, n] = dem(), nt = ALL.filter(that).length;
  H.V.innerHTML = `<div class="w art"><h1>Lab thực hành trên trình duyệt</h1><p class="lead">Mỗi lab là một sự cố đang chờ bạn xử lý. Bạn gõ lệnh trong terminal, sửa cho tới khi hệ thống hoạt động lại, rồi để trang tự kiểm tra kết quả.</p>
  <p>${nt} lab dùng một máy Debian 12 thật, chạy ngay trong tab trình duyệt của bạn. Nginx, PostgreSQL, Docker, Keepalived hay Prometheus trong đó đều là chương trình thật, nên bạn có thể làm hỏng thoải mái rồi bấm làm lại. ${n - nt} lab về AWS, Kubernetes, Cisco và Windows là mô phỏng, vì những hệ thống đó không chạy được trong trình duyệt, và máy mô phỏng chỉ hiểu những lệnh thường dùng.</p>
  <p class="mute">Bạn đã giải ${d}/${n} lab. Lab máy thật nên làm trên máy tính, vì điện thoại có thể không đủ bộ nhớ.</p>
  ${H.L().length ? `<h2>Mới bắt đầu thì làm những lab này trước</h2><p>Các lab làm quen chỉ dẫn từng lệnh và không có lỗi nào phải tìm.</p><ul class="les">${ALL.filter(l => l.kho === 0).map(dong).join('')}</ul>` : ''}
  ${H.STAGES.map((s, i) => { const b = L.filter(l => l.stage === i + 1 && cua(l.id).length); return b.length ? `<h2>${H.esc(s[0])}</h2>${b.map(l => `<h3 class="tenbai"><a href="#${l.id}">${H.esc(l.name)}</a></h3><ul class="les">${cua(l.id).map(dong).join('')}</ul>`).join('')}` : ''; }).join('')}</div>`;
}

const lenh = v => typeof v === 'function' ? v.toString().replace(/^w => /, '') : v;
function trang(id) {
  const l = ALL.find(x => x.id === id); if (!l) return list();
  if (!l.viec) { H.V.innerHTML = `<header class="lh labh"><div class="w"><p><a href="#lab">Lab</a></p><h1>${H.esc(l.ten)}</h1></div></header><div class="w"><div id="than"></div></div>`; return H.doi(that(l) ? deThat() : deGia(), $('#than')); }
  const bai = H.L().find(x => x.id === l.bai), sau = ALL[ALL.indexOf(l) + 1], duoc = !that(l) || chayDuoc(); let g = 0;
  H.V.innerHTML = `<header class="lh labh"><div class="w"><p><a href="#lab">Lab</a>, bài <a href="#${bai.id}/lam">${H.esc(bai.name)}</a></p><h1>${H.esc(l.ten)}</h1><p>${KHO[l.kho]}, khoảng ${l.phut} phút. ${that(l) ? `Chạy trên ${MAY[l.may].ten}, là máy thật trong trình duyệt.` : 'Đây là lab mô phỏng, chỉ hiểu những lệnh thường dùng.'}</p></div></header>
  <div class="w lab2"><div class="de"><div class="dau">${H.md(l.chuyen, l.id)}</div>
  <h2>Việc cần làm</h2><ol class="viec">${l.viec.map(v => `<li><i></i><span>${H.inl(v[0])}</span></li>`).join('')}</ol><p id="kq" aria-live="polite"></p>
  <div class="row"><button class="go" id="cham" disabled>Kiểm tra bài</button><button id="goi">Gợi ý</button><button id="lai" hidden>Làm lại từ đầu</button></div>
  <div id="ds-goi" aria-live="polite"></div>
  <details id="cach"><summary>Bài được kiểm tra bằng cách nào</summary><div><p>Khi bạn bấm Kiểm tra bài, trang chạy các lệnh dưới đây ${that(l) ? 'trong chính máy đó' : 'trên máy mô phỏng'}. Việc nào có lệnh kết thúc thành công thì được tính là xong.</p>${l.viec.map(v => `<p>${H.inl(v[0])}</p>${H.pre(lenh(v[1]))}`).join('')}</div></details>
  <details id="giai"><summary>Xem lời giải</summary><div><p>Bạn nên thử hết các gợi ý trước. Nếu vẫn phải xem lời giải, hãy bấm làm lại từ đầu và tự gõ một lượt mà không nhìn.</p>${/ssh -n /.test(l.giai) ? '<p>Tùy chọn <code>-n</code> của <code>ssh</code> giữ cho nó không đọc bàn phím. Nếu thiếu, khi bạn dán cả khối lệnh, <code>ssh</code> sẽ lấy mất những dòng nằm sau nó.</p>' : ''}${H.pre(l.giai)}</div></details>
  <section id="hoc" ${xong(l) ? '' : 'hidden'}><h2>Điều rút ra</h2>${H.md(l.hoc, l.id)}<div class="row">${sau ? `<a class="btn go" href="#lab/${sau.id}">Lab tiếp theo</a>` : ''}<a class="btn" href="#${bai.id}">Về bài ${H.esc(bai.name)}</a></div></section></div>
  <div class="man"><div class="tm-top"><b id="tenmay">${that(l) ? 'Máy chưa mở' : 'Máy mô phỏng'}</b><span id="tt" aria-live="polite"></span></div><div id="tmx"><div id="mo"><p>${duoc ? (that(l) ? '' : 'Máy mô phỏng mở ngay, không phải tải gì thêm.') : 'Lab này cần tải một máy Linux, và claude.ai không cho trang làm việc đó. Bạn mở nó ở bản web chính, tiến độ ở đó được lưu riêng.'}</p>${duoc ? '<button class="go" id="bat">Mở máy và bắt đầu</button>' : `<a class="btn go" href="${TRANG}#lab/${l.id}" target="_blank" rel="noopener">Mở lab ở bản web chính</a>`}<div class="bar" id="tai" hidden><i></i></div></div><div id="term"></div></div>
  <div class="phim" hidden>${[['Tab', '\t'], ['Esc', '\x1b'], ['Ctrl', ''], ['↑', '\x1b[A'], ['↓', '\x1b[B'], ['←', '\x1b[D'], ['→', '\x1b[C'], ['|', '|'], ['/', '/'], ['-', '-'], ['~', '~']].map(([t, k]) => `<button data-p="${H.esc(k)}">${t}</button>`).join('')}</div>
  <div id="sua" hidden></div></div></div>`;
  const viec = [...document.querySelectorAll('.viec li')], tt = $('#tt'), kq = $('#kq');
  if (that(l) && duoc) kichThuoc(l.may).then(mb => { const p = $('#mo p'); if (p && mb) p.textContent = `Lần đầu trang tải khoảng ${mb} MB, lần sau mở ngay từ bộ nhớ của trình duyệt.`; });
  if (that(l) && duoc && nhe()) keMay().then(k => { if (l !== ALL.find(x => location.hash === '#lab/' + x.id)) return; laySan(['may/' + k.fs, 'may/v86.wasm', 'may/libv86.js', 'lab/xterm.js', 'lab/addon-fit.js', 'may/seabios.bin', 'may/vgabios.bin']); tepTruoc().catch(() => {}); }).catch(() => {});
  $('#goi').onclick = () => { if (g >= l.goi.length) return; const d = document.createElement('div'); d.className = 'goi'; d.innerHTML = `<b>Gợi ý ${g + 1}/${l.goi.length}</b><p>${H.inl(l.goi[g++])}</p>`; $('#ds-goi').append(d); if (g === l.goi.length) $('#goi').disabled = true; else $('#goi').textContent = 'Gợi ý tiếp'; };
  const bat = async () => {
    const n = ++luot; tat(); $('#mo').hidden = false; if ($('#bat')) $('#bat').hidden = true; $('#lai').hidden = true; $('#cham').disabled = true; $('#term').innerHTML = ''; $('#sua').hidden = true; viec.forEach(x => x.className = ''); kq.textContent = '';
    const bao = (t, p) => { if (n !== luot) return; $('#mo p').textContent = t; const b = $('#tai'); b.hidden = p === undefined; if (p !== undefined) b.firstChild.style.width = p + '%'; };
    try {
      bao('Đang mở máy…'); await nap(that(l)); if (n !== luot) return;
      const m = that(l) ? await mayThat(l, bao, () => n === luot) : mayGia(l); if (n !== luot) { m?.stop(); return; }
      may = m; $('#mo').hidden = true; $('.phim').hidden = !matchMedia('(pointer:coarse)').matches; $('#cham').disabled = $('#lai').hidden = false; $('#tenmay').textContent = m.ten; tt.textContent = ''; m.focus(); m.vua?.();
    } catch (e) { if (n !== luot) return; console.error(e); bao(e.nguoi || 'Chưa mở được máy. Bạn kiểm tra kết nối mạng rồi thử lại, hoặc dùng Chrome, Edge hay Firefox bản mới trên máy tính.'); $('#bat').hidden = false; $('#bat').textContent = 'Thử lại'; }
  };
  if ($('#bat')) $('#bat').onclick = bat;
  $('#lai').onclick = () => { if ($('#lai').dataset.chac) { delete $('#lai').dataset.chac; $('#lai').textContent = 'Làm lại từ đầu'; bat(); } else { $('#lai').dataset.chac = 1; $('#lai').textContent = 'Bấm lần nữa để xóa hết và làm lại'; setTimeout(() => { const b = $('#lai'); if (b?.dataset.chac) { delete b.dataset.chac; b.textContent = 'Làm lại từ đầu'; } }, 4000); } };
  $('#cham').onclick = async () => {
    const b = $('#cham'), m = may; b.disabled = true; const t0 = Date.now(), dong = that(l) ? setInterval(() => { const s = kq.querySelector('span'); if (s) s.textContent = `${Math.round((Date.now() - t0) / 1000)} giây`; else clearInterval(dong); }, 1000) : 0; if (that(l)) kq.innerHTML = 'Đang kiểm tra trong máy, việc nào xong thì hiện kết quả ngay. <span aria-hidden="true"></span>'; else kq.textContent = ''; viec.forEach(x => x.className = 'cho');
    const xongViec = (i, ok) => { const x = viec[i]; x.className = ok ? 'dat' : 'chua'; x.firstChild.setAttribute('role', 'img'); x.firstChild.setAttribute('aria-label', ok ? 'Đạt' : 'Chưa đạt'); if (viec[i + 1]) viec[i + 1].className = 'cho dang'; };
    viec[0].className = 'cho dang';
    try { const r = await m.cham((i, ok) => m === may && xongViec(i, ok)); if (m !== may) return; const d = r.filter(Boolean).length;
      if (d === r.length) { kq.innerHTML = '<b>Bạn đã giải xong lab này.</b> Hãy đọc phần Điều rút ra ở bên dưới.'; H.set('tl:' + l.id, 1); $('#hoc').hidden = false; }
      else kq.textContent = `Đã đạt ${d}/${r.length} việc. Những việc còn lại được đánh dấu màu đỏ ở trên.`;
    } catch (e) { if (m !== may) return; viec.forEach(x => x.className = ''); kq.textContent = 'Máy chưa trả lời. Có thể một lệnh nặng đang chạy, bạn đợi ít giây rồi kiểm tra lại, hoặc bấm làm lại từ đầu.'; }
    b.disabled = false; m.focus();
  };
  let ctrl = false; $('.phim').onpointerdown = e => { const b = e.target.closest('button'); if (!b || !may) return; e.preventDefault(); if (b.dataset.p === '') { ctrl = !ctrl; b.setAttribute('aria-pressed', ctrl); may.ctrl = ctrl && (() => { ctrl = false; b.setAttribute('aria-pressed', false); may.ctrl = null; }); } else may.go(b.dataset.p); may.focus(); };
}

/* ---------- Tải thư viện và máy ---------- */
const js = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('không tải được ' + src)); }; document.head.append(s); });
const css = href => { if (!document.querySelector(`link[href="${href}"]`)) { const s = document.createElement('link'); s.rel = 'stylesheet'; s.href = href; document.head.append(s); } };
async function nap(v) { css('lab/xterm.css'); await js('lab/xterm.js'); await js('lab/addon-fit.js'); if (v) await js('may/libv86.js'); }
let ke = null; const keMay = () => ke ??= fetch('may/may.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error('may.json'); return r.json(); }).catch(e => { ke = null; throw e; });
const kichThuoc = async m => { try { return Math.round((await keMay()).may[m].mb); } catch { return 0; } };
// Máy ảo đọc đĩa từng file một, mỗi file là một lượt đi về. Danh sách ghi sẵn lúc kiểm thử cho phép tải trước cùng lúc vào bộ nhớ đệm của trình duyệt.
const tepTruoc = () => mot1('tep', () => fetch('lab/tep.json?v=13').then(r => r.json()));
const nhe = () => !navigator.connection?.saveData;
const laySan = a => Promise.all(a.map(u => fetch(u, {priority: 'low'}).then(r => r.arrayBuffer()).catch(() => {})));
async function taiSan(l, khuc) { try { const t = await tepTruoc(), [a, b] = (t.lab[l.id] || [[], []]); await laySan((khuc ? b : a).map(i => `may/f/${t.f[i]}.bin.zst`)); } catch {} }
async function taiMay(m, bao) {
  const k = await keMay(), {phan, ma} = k.may[m], tong = phan.reduce((s, x) => s + x[1], 0); let co = 0; const kho = await (self.caches?.open('hoc-devops-may').catch(() => null)) || null;
  if (kho) { const giu = new Set(Object.values(k.may).flatMap(x => x.phan.map(p => new URL('may/' + p[0], location.href).href))); for (const r of await kho.keys()) if (!giu.has(r.url)) kho.delete(r); }
  const mot = async ([f]) => { const u = new URL('may/' + f, location.href).href, c = await kho?.match(u); if (c) { const b = await c.blob(); co += b.size; bao(`Đang tải máy, ${Math.round(co / 1e6)}/${Math.round(tong / 1e6)} MB`, co / tong * 100); return b; }
    const r = await fetch(u); if (!r.ok) throw new Error(f); const rd = r.body.getReader(), q = []; for (;;) { const {done, value} = await rd.read(); if (done) break; q.push(value); co += value.length; bao(`Đang tải máy, ${Math.round(co / 1e6)}/${Math.round(tong / 1e6)} MB`, co / tong * 100); }
    const b = new Blob(q); kho?.put(u, new Response(b)).catch(() => {}); return b; };
  const b = new Blob(await Promise.all(phan.map(mot))); return b;
}

function term() {
  const t = new Terminal({fontFamily: 'ui-monospace,"Cascadia Code",Menlo,Consolas,monospace', fontSize: innerWidth < 700 ? 13 : 14, lineHeight: 1.2, cursorBlink: true, scrollback: 5000, theme: {background: '#0f2a30', foreground: '#e6f1f2', cursor: '#ffd84d', selectionBackground: '#3d6a74', black: '#0f2a30', red: '#ff8272', green: '#8fdc8f', yellow: '#ffd84d', blue: '#7fc4ff', magenta: '#e0a8ff', cyan: '#7fe3e3', white: '#e6f1f2', brightBlack: '#8aa7ac'}});
  const f = new FitAddon.FitAddon(); t.loadAddon(f); t.open($('#term')); f.fit(); return [t, f];
}
const deo = (m, t, f, doi) => { let h; const ro = new ResizeObserver(() => { clearTimeout(h); h = setTimeout(() => { if (!$('#term')) return; f.fit(); doi?.(t.rows, t.cols); }, 150); }); ro.observe($('#term')); m.bo = () => { ro.disconnect(); clearTimeout(h); t.dispose(); }; };

async function mayThat(l, bao, con) {
  if (typeof WebAssembly === 'undefined') throw Object.assign(new Error('wasm'), {nguoi: 'Trình duyệt này không chạy được WebAssembly, bạn hãy dùng Chrome, Edge hoặc Firefox bản mới.'});
  taiSan(l, 0); const b = await taiMay(l.may, bao); if (!con()) return; bao('Đang đánh thức máy…'); const url = URL.createObjectURL(b), k = await keMay();
  const e = new V86({wasm_path: 'may/v86.wasm', bios: {url: 'may/seabios.bin'}, vga_bios: {url: 'may/vgabios.bin'}, memory_size: MAY[l.may].ram * 2 ** 20, vga_memory_size: 2 * 2 ** 20, uart1: true, screen_dummy: true, disable_speaker: true, disable_keyboard: true, disable_mouse: true, autostart: false, filesystem: {basefs: {url: 'may/' + k.fs}, baseurl: 'may/f/'}, initial_state: {url: url + '#.zst'}});
  const cho = new Map(); let buf = '', id = 0, ra = [], hen = 0, hien = false, ma3 = false, tung = null, t, f; const td = new TextDecoder(), te = new TextEncoder();
  const m = {ten: {goc: 'web1', cum: 'may-ban', docker: 'dock1', giamsat: 'mon1', mysql: 'db1'}[l.may] + ', Debian 12', stop() { m.bo?.(); try { e.stop(); e.destroy?.(); } catch {} cho.forEach(x => x[1](new Error('dừng'))); URL.revokeObjectURL(url); }};
  e.add_listener('serial1-output-byte', x => { if (ma3) { ma3 = false; tung?.(x); } else if (x === 3) ma3 = true; else if (x === 1) buf = ''; else if (x === 2) { const [i, r, s] = buf.split(' '); cho.get(i)?.[0]({code: +r, out: td.decode(Uint8Array.from(atob(s || ''), c => c.charCodeAt(0)))}); cho.delete(i); } else buf += String.fromCharCode(x); });
  const sh = (c, ms = 90000) => new Promise((ok, no) => { const i = 'w' + ++id, h = setTimeout(() => { cho.delete(i); no(new Error('quá giờ')); }, ms); cho.set(i, [r => { clearTimeout(h); ok(r); }, x => { clearTimeout(h); no(x); }]); const d = te.encode(c); let s = ''; for (const x of d) s += String.fromCharCode(x); e.serial_send_bytes(1, te.encode(`${i} ${btoa(s)}\n`)); });
  m.sh = sh; m.go = d => { if (m.ctrl && d.length === 1) { d = String.fromCharCode(d.toUpperCase().charCodeAt(0) & 31); m.ctrl(); } e.serial_send_bytes(0, te.encode(d)); };
  await Promise.race([new Promise(r => e.add_listener('emulator-ready', r)), nghi(60000).then(() => { throw new Error('máy không khởi động'); })]); if (!con()) { m.stop(); return; }
  // v86 bỏ file khỏi bộ nhớ ngay khi chương trình đóng nó, nên mỗi lần gõ docker lại tải và giải nén 15 MB. Giữ các file vừa đóng trong một mức trần, và gộp những lượt tải trùng nhau.
  const ks = e.fs9p?.storage, nho = ks?.storage?.filedata; if (nho && ks.load_from_server) {
    const tai = ks.load_from_server.bind(ks), bo = ks.uncache.bind(ks), dang = new Map(), cu = new Map(), tran = (matchMedia('(pointer:coarse)').matches ? 80 : 300) * 1e6; let tong = 0;
    ks.load_from_server = (f, n) => { if (!dang.has(f)) dang.set(f, tai(f, n).finally(() => dang.delete(f))); return dang.get(f); };
    ks.uncache = f => { const n = nho.get(f)?.length; if (!n) return; if (cu.has(f)) { tong -= cu.get(f); cu.delete(f); } cu.set(f, n); tong += n; for (const [g, k] of cu) { if (tong <= tran) break; cu.delete(g); tong -= k; bo(g); } };
  } e.run();
  let dem = 0; try {
    await sh(`date -s @${Math.floor(Date.now() / 1000)}`, 60000); if (!con()) { m.stop(); return; } const t0 = Date.now(), noi = () => con() && bao(`Đang dựng tình huống trong máy, thường mất 5 tới 40 giây… ${Math.round((Date.now() - t0) / 1000)} giây`); noi(); dem = setInterval(noi, 1000);
    await sh(DAU + l.dung, 290000); clearInterval(dem); taiSan(l, 1); if (!con()) { m.stop(); return; }
    $('#mo').hidden = true; [t, f] = term(); const doi = (r, c) => sh(`stty -F /dev/ttyS0 rows ${r} cols ${c}`).catch(() => {}); await doi(t.rows, t.cols); deo(m, t, f, doi);
    e.add_listener('serial0-output-byte', x => { ra.push(x); if (!hen) hen = setTimeout(() => { hen = 0; const a = Uint8Array.from(ra); ra = []; if (hien) t.write(a); }, 8); });
    t.onData(d => m.go(d)); t.onBinary?.(d => m.go(d)); await sh('history -c; rm -f /root/.bash_history'); hien = true; m.go('\x0c'); m.focus = () => t.focus({preventScroll: true}); m.t = t;
    m.cham = async bao => { let i = 0; tung = k => bao?.(i++, k === 49); try { const r = await sh(cham(l), 290000); return r.out.trim().split('\n').slice(-l.viec.length).map(x => x === '1'); } finally { tung = null; } };
    return m;
  } catch (x) { clearInterval(dem); m.stop(); throw x; }
}

/* ---------- Máy mô phỏng: tự lo việc sửa dòng lệnh ---------- */
function mayGia(l) {
  $('#mo').hidden = true; const w = May.world(l), [t, f] = term(), ls = []; let s = '', p = 0, li = 0, dem = '', them = false;
  const m = {ten: 'Máy mô phỏng', w, t, stop() { m.bo?.(); }, focus: () => t.focus({preventScroll: true}), go: d => { if (m.ctrl && d.length === 1) { d = String.fromCharCode(d.toUpperCase().charCodeAt(0) & 31); m.ctrl(); } nhan(d); }, cham: async bao => l.viec.map((v, i) => { let k = false; try { k = !!v[1](w); } catch {} bao?.(i, k); return k; })};
  const nhac = () => them ? '> ' : w.sh.prompt(), xoa = /\x1b\[[0-9;]*m/g;
  const ve = () => { const a = nhac(), n = a.replace(xoa, '').length; const c = t.cols, tr = Math.floor((n + ve.p) / c); t.write((tr ? `\x1b[${tr}A` : '') + '\r\x1b[J' + a + s + ((n + s.length) % c === 0 && s.length ? '\r\n' : '')); const cu = Math.floor((n + s.length) / c), to = Math.floor((n + p) / c); if (cu > to) t.write(`\x1b[${cu - to}A`); t.write('\r' + ((n + p) % c ? `\x1b[${(n + p) % c}C` : '')); ve.p = p; }; ve.p = 0;
  const moi = () => { s = ''; p = 0; ve.p = 0; ve(); };
  const chay = () => { p = s.length; ve(); t.write('\r\n'); const d = s; if (d.trim() && !w.sh.mode?.kin) ls.push(d); li = ls.length; dem = dem ? dem + '\n' + d : d;
    const r = w.sh.exec(dem); if (r.more) { them = true; moi(); return; } them = false; dem = ''; if (r.clear) t.reset();
    for (const [k, x] of r.o) t.write((k === 'e' ? '\x1b[91m' : '') + x.replace(/\r?\n/g, '\r\n') + (k === 'e' ? '\x1b[0m' : '')); if (r.edit) return sua(r.edit); const cuoi = r.o.map(x => x[1]).join(''); if (cuoi && !cuoi.endsWith('\n')) t.write('\r\n'); t.write('', moi); };
  const sua = e => { const o = $('#sua'); o.hidden = false; o.innerHTML = `<label for="ta-sua">Đang sửa <code>${H.esc(e.p)}</code></label><textarea id="ta-sua" spellcheck="false" autocapitalize="off" wrap="off"></textarea><div class="row"><button class="go" data-l>Lưu và đóng</button><button data-b>Bỏ thay đổi</button></div>`; const a = o.querySelector('textarea'); a.value = e.m.fs.read(e.p) || ''; a.focus();
    const dong = ghi => { if (ghi) w.save(e, a.value); o.hidden = true; moi(); t.focus(); }; o.querySelector('[data-l]').onclick = () => dong(true); o.querySelector('[data-b]').onclick = () => dong(false); };
  const chen = x => { s = s.slice(0, p) + x + s.slice(p); p += x.length; };
  function nhan(d) {
    if (/^\x1b/.test(d)) { const k = d.slice(1); if (k === '[A' || k === '[B') { if (k === '[A' ? li > 0 : li < ls.length) { li += k === '[A' ? -1 : 1; s = ls[li] || ''; p = s.length; } } else if (k === '[C') p = Math.min(p + 1, s.length); else if (k === '[D') p = Math.max(p - 1, 0); else if (k === '[H' || k === 'OH') p = 0; else if (k === '[F' || k === 'OF') p = s.length; else if (k === '[3~') s = s.slice(0, p) + s.slice(p + 1); else if (k.startsWith('[200~')) return nhan(k.slice(5).replace(/\x1b\[201~$/, '')); return ve(); }
    for (const c of d.replace(/\r\n/g, '\r')) {
      if (!$('#sua')?.hidden) return;
      if (c === '\r' || c === '\n') chay(); else if (c === '\x7f' || c === '\b') { if (p) { s = s.slice(0, p - 1) + s.slice(p); p--; } }
      else if (c === '\x03') { p = s.length; ve(); t.write('^C\r\n'); them = false; dem = ''; w.sh.mode = null; moi(); } else if (c === '\x0c') { t.write('\x1b[2J\x1b[H'); ve.p = 0; } else if (c === '\x01') p = 0; else if (c === '\x05') p = s.length; else if (c === '\x15') { s = s.slice(p); p = 0; } else if (c === '\x0b') s = s.slice(0, p); else if (c === '\x17') { const a = s.slice(0, p).replace(/\S+\s*$/, ''); s = a + s.slice(p); p = a.length; }
      else if (c === '\x04') { if (!s && w.sh.mode) { w.sh.mode = null; t.write('\r\n'); moi(); } }
      else if (c === '\t') { if (w.sh.mode) continue; const tr = s.slice(0, p), r = w.sh.complete(tr); if (r.s !== tr) { s = r.s + s.slice(p); p = r.s.length; } else if (r.c?.length) { t.write('\r\n' + r.c.join('  ') + '\r\n'); ve.p = 0; } }
      else if (c >= ' ') chen(c);
    }
    if ($('#sua')?.hidden) t.write('', ve);
  }
  t.onData(d => m.go(d)); deo(m, t, f); if (l.chao) t.write(l.chao.replace(/\n/g, '\r\n') + '\r\n'); moi(); return m;
}
function tat() { if (may) { const m = may; may = null; m.stop(); } }
return {init, xep, chiTiet, page: id => id ? trang(id) : list(), box: hop, dem, stop: () => { luot++; tat(); }, get may() { return may; }, get all() { return ALL; }};
})();
