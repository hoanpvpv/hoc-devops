// Máy ảo tí hon cho lab trên web: shell, hệ thống file, dịch vụ, mạng. Không đụng tới DOM nên chạy được cả trong Node để kiểm thử.
const May = (() => {
class Thoat { constructor(c) { this.c = c; } }   // exit trong script
class Thieu extends Error {}                     // dòng lệnh chưa gõ hết
const E = (e, c = 1) => ({e, c});
const RES = new Set(['then', 'elif', 'else', 'fi', 'do', 'done', '}']);

/* ---------- Đọc cú pháp ---------- */
function close(s, i, open, end) { // vị trí ngay sau dấu đóng khớp với s[i] = open
  let d = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { i++; continue; }
    if (c === "'") { i = s.indexOf("'", i + 1); if (i < 0) throw new Thieu(); continue; }
    if (c === open) d++; else if (c === end && !--d) return i + 1;
  }
  throw new Thieu();
}
function lex(s) {
  const T = [], hd = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\n') { i++; T.push({op: '\n'});
      for (const h of hd.splice(0)) { const b = []; for (;;) { if (i >= s.length) throw new Thieu(); let e = s.indexOf('\n', i); if (e < 0) e = s.length; const l = s.slice(i, e); i = e + 1; if (l.trim() === h.end) break; b.push(l); if (e === s.length) throw new Thieu(); } h.body = b.length ? b.join('\n') + '\n' : ''; }
      continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '\\' && s[i + 1] === '\n') { i += 2; continue; }
    if (c === '\\' && i === s.length - 1) throw new Thieu();
    if (c === '#') { while (i < s.length && s[i] !== '\n') i++; continue; }
    const m = /^(2>&1|1?>&2|&>>|&>|2>>|2>|>>|>|<<-?|<|&&|\|\||\||;|&|\(|\))/.exec(s.slice(i, i + 4));
    if (m) { i += m[0].length; const t = {op: m[0]};
      if (m[0].startsWith('<<')) { while (s[i] === ' ') i++; const w = /^\S+/.exec(s.slice(i)); if (!w) throw new Thieu(); i += w[0].length; t.op = '<<'; t.end = w[0].replace(/['"]/g, ''); t.lit = /['"]/.test(w[0]); hd.push(t); }
      T.push(t); continue; }
    const st = i;
    while (i < s.length && !/[\s|&;<>()]/.test(s[i])) {
      if (s[i] === '\\') { if (i === s.length - 1) throw new Thieu(); i += 2; }
      else if (s[i] === "'") { i = s.indexOf("'", i + 1) + 1; if (!i) throw new Thieu(); }
      else if (s[i] === '"') { i++; while (s[i] !== '"') { if (i >= s.length) throw new Thieu(); if (s[i] === '\\') i++; else if (s[i] === '$' && s[i + 1] === '(') { i = close(s, i + 1, '(', ')'); continue; } i++; } i++; }
      else if (s[i] === '`') { i = s.indexOf('`', i + 1) + 1; if (!i) throw new Thieu(); }
      else if (s[i] === '$' && s[i + 1] === '(') i = close(s, i + 1, '(', ')');
      else if (s[i] === '$' && s[i + 1] === '{') i = close(s, i + 1, '{', '}');
      else i++;
    }
    T.push({w: s.slice(st, i)});
  }
  if (hd.length) throw new Thieu();
  return T;
}
function parse(src) {
  const T = lex(src); let p = 0;
  const nl = () => { while (T[p] && (T[p].op === '\n' || T[p].op === ';')) p++; };
  const bad = () => { if (!T[p]) throw new Thieu(); throw new Error(`syntax error near unexpected token \`${T[p].op === '\n' ? 'newline' : T[p].op || T[p].w}'`); };
  const need = w => { nl(); if (T[p]?.w !== w) bad(); p++; };
  const list = () => { const a = []; nl(); while (T[p] && T[p].op !== ')' && !RES.has(T[p].w)) { a.push(andor()); if (T[p] && !['\n', ';', '&'].includes(T[p].op) && T[p].op !== ')') bad(); while (T[p] && ['\n', ';', '&'].includes(T[p].op)) p++; } return {k: 'list', a}; };
  const andor = () => { const a = [pipe()], o = []; while (['&&', '||'].includes(T[p]?.op)) { o.push(T[p++].op); while (T[p]?.op === '\n') p++; if (!T[p]) throw new Thieu(); a.push(pipe()); } return o.length ? {k: 'andor', a, o} : a[0]; };
  const pipe = () => { let not = false; if (T[p]?.w === '!') { not = true; p++; } const a = [cmd()]; while (T[p]?.op === '|') { p++; while (T[p]?.op === '\n') p++; if (!T[p]) throw new Thieu(); a.push(cmd()); } const n = a.length > 1 ? {k: 'pipe', a} : a[0]; return not ? {k: 'not', n} : n; };
  const cmd = () => {
    const t = T[p]; if (!t) throw new Thieu(); let n;
    if (t.w === 'for') { p++; const v = T[p++]?.w, ws = []; if (T[p]?.w === 'in') { p++; while (T[p] && T[p].w !== undefined) ws.push(T[p++].w); } need('do'); const b = list(); need('done'); n = {k: 'for', v, ws, b}; }
    else if (t.w === 'while' || t.w === 'until') { p++; const c = list(); need('do'); const b = list(); need('done'); n = {k: 'while', c, b, u: t.w === 'until'}; }
    else if (t.w === 'if') { p++; const br = []; let c = list(); need('then'); br.push([c, list()]); let el; while (T[p]?.w === 'elif') { p++; c = list(); need('then'); br.push([c, list()]); } if (T[p]?.w === 'else') { p++; el = list(); } need('fi'); n = {k: 'if', br, el}; }
    else if (t.w === '{') { p++; const b = list(); need('}'); n = {k: 'grp', b}; }
    else if (t.op === '(') { p++; const b = list(); if (T[p]?.op !== ')') bad(); p++; n = {k: 'grp', b, sub: 1}; }
    else if (t.w && T[p + 1]?.op === '(' && T[p + 2]?.op === ')') { p += 3; nl(); need('{'); const b = list(); need('}'); return {k: 'fn', name: t.w, b}; }
    else n = {k: 'cmd', w: []};
    n.r = [];
    for (;;) { const x = T[p]; if (!x) break;
      if (x.w !== undefined && n.k === 'cmd') { n.w.push(x.w); p++; }
      else if (x.op === '<<') { n.r.push(x); p++; }
      else if (['2>&1', '>&2', '1>&2'].includes(x.op)) { n.r.push(x); p++; }
      else if (x.op && /[<>]/.test(x.op)) { p++; if (T[p]?.w === undefined) bad(); n.r.push({op: x.op, f: T[p++].w}); }
      else break; }
    if (n.k === 'cmd' && !n.w.length && !n.r.length) bad();
    return n; };
  const r = list(); if (T[p]) bad(); return r;
}
function calc(s) { // số học cho $(( ))
  const t = s.match(/\d+|[-+*/%()]/g) || []; let i = 0;
  const f = () => { const x = t[i++]; if (x === '(') { const v = e(); i++; return v; } if (x === '-') return -f(); return +x || 0; };
  const m = () => { let v = f(); while (/^[*/%]$/.test(t[i])) { const o = t[i++], b = f(); v = o === '*' ? v * b : o === '/' ? Math.trunc(v / b) : v % b; } return v; };
  const e = () => { let v = m(); while (/^[-+]$/.test(t[i])) v = t[i++] === '+' ? v + m() : v - m(); return v; };
  return e();
}

/* ---------- Hệ thống file ---------- */
const norm = p => { const o = []; for (const x of p.split('/')) { if (x === '..') o.pop(); else if (x && x !== '.') o.push(x); } return '/' + o.join('/'); };
const dir = p => norm(p + '/..'), base = p => p.split('/').pop() || '/';
class Fs {
  constructor(init = {}) { this.m = new Map([['/', {d: 1, m: '755', o: 'root'}]]); for (const d of ['/root', '/tmp', '/etc', '/var/log', '/home']) this.mk(d); if (this.m.get('/tmp')) this.m.get('/tmp').m = '1777'; for (const k in init) { const v = init[k]; v && v.d ? Object.assign(this.mk(k), v) : this.put(k, typeof v === 'string' ? v : v.c ?? '', typeof v === 'string' ? {} : v); } }
  get(p) { return this.m.get(p); }
  mk(p) { p = norm(p); if (p !== '/' && !this.m.has(p)) { this.mk(dir(p)); this.m.set(p, {d: 1, m: '755', o: 'root'}); } return this.m.get(p); }
  put(p, c, x = {}) { p = norm(p); this.mk(dir(p)); const n = this.m.get(p) || {m: '644', o: 'root'}; if (n.d) throw E(`${p}: Is a directory`); n.c = c; delete n.sz; Object.assign(n, x); n.c = c; this.m.set(p, n); return n; }
  ls(p) { const b = p === '/' ? '/' : p + '/'; const r = []; for (const k of this.m.keys()) if (k !== '/' && k.startsWith(b) && !k.slice(b.length).includes('/')) r.push(k.slice(b.length)); return r.sort(); }
  under(p) { const b = p === '/' ? '/' : p + '/'; return [...this.m.keys()].filter(k => k === p || k.startsWith(b)).sort(); }
  rm(p) { for (const k of this.under(p)) this.m.delete(k); }
  read(p) { const n = this.m.get(norm(p)); return n && !n.d ? n.c : undefined; }
}
const size = n => n.d ? 4096 : n.sz ?? new TextEncoder().encode(n.c).length;
const hum = b => { const u = ['', 'K', 'M', 'G', 'T']; let i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return (i && b < 10 ? b.toFixed(1) : Math.ceil(b)) + u[i]; };
const rwx = m => m.slice(-3).split('').map(d => (d & 4 ? 'r' : '-') + (d & 2 ? 'w' : '-') + (d & 1 ? 'x' : '-')).join('');
const pad = (s, n) => String(s).padEnd(n), lpad = (s, n) => String(s).padStart(n);
const table = (r, g = 3) => { const w = []; r.forEach(x => x.forEach((c, i) => { w[i] = Math.max(w[i] || 0, String(c).length); })); return r.map(x => x.map((c, i) => i === x.length - 1 ? c : pad(c, w[i] + g)).join('')).join('\n'); };
const lines = s => { const a = s.split('\n'); if (a[a.length - 1] === '') a.pop(); return a; };

/* ---------- Đọc tham số: v là các cờ có giá trị ---------- */
function opt(a, v = '', lv = []) {
  const o = {_: []};
  for (let i = 0; i < a.length; i++) { const x = a[i];
    if (x === '--') { o._.push(...a.slice(i + 1)); break; }
    if (x.startsWith('--')) { const [k, val] = [x.slice(2).split('=')[0], x.includes('=') ? x.slice(x.indexOf('=') + 1) : undefined]; o[k] = val !== undefined ? val : lv.includes(k) ? a[++i] : true; }
    else if (/^-[^\d]/.test(x) || (/^-\d+$/.test(x) && v.includes('#'))) { if (/^-\d+$/.test(x)) { o['#'] = +x.slice(1); continue; }
      for (let j = 1; j < x.length; j++) { const c = x[j]; if (v.includes(c)) { const val = x.slice(j + 1) || a[++i]; o[c] = o[c] !== undefined && o[c] !== true ? [].concat(o[c], val) : val; break; } o[c] = true; } }
    else o._.push(x); }
  return o;
}

/* ---------- Máy ---------- */
class M {
  constructor(name, o = {}) { Object.assign(this, {name, ips: ['10.0.0.10/24'], svc: {}, log: [], env: {}, cwd: '/root', user: 'root', ram: [1964, 700, 980], cpu: 2, load: '0.08, 0.05, 0.01', procs: [], held: [], up: true, mnt: [{dev: '/dev/sda2', on: '/', size: 20 * 2 ** 30, used: 6 * 2 ** 30, ino: 1310720, iu: 98304}]}, o); this.fs = new Fs(o.fs); if (!this.fs.get('/etc/hostname')) this.fs.put('/etc/hostname', name + '\n'); if (!this.fs.get('/etc/hosts')) this.fs.put('/etc/hosts', '127.0.0.1 localhost\n'); if (!this.fs.get('/etc/os-release')) this.fs.put('/etc/os-release', 'PRETTY_NAME="Ubuntu 24.04.1 LTS"\nID=ubuntu\nVERSION_ID="24.04"\n');
    let pid = 800; for (const k in this.svc) { const s = this.svc[k]; s.st ||= 'active'; s.en ??= true; s.desc ||= k; s.ports ||= []; s.pid = pid += 37; } this.pid = 2200; }
  host() { return (this.fs.read('/etc/hostname') || this.name).trim() || this.name; }
  ports(k) { const s = this.svc[k]; return typeof s.ports === 'function' ? s.ports(this) : s.ports; }
  note(u, s, w) { for (const l of lines(s)) this.log.push({u, s: l, t: w ? w.stamp() : 'Dec 31 08:15:02', p: this.svc[u]?.pid || 1}); }
  listen() { const r = []; for (const k in this.svc) if (this.svc[k].st === 'active') for (const x of this.ports(k)) r.push({a: x, k, p: this.svc[k].proc || k, pid: this.svc[k].pid}); return r; }
  start(k, w) { const s = this.svc[k]; s.pid = this.pid += 7; let er = s.pre?.(this, w);
    if (!er) for (const x of this.ports(k)) { const [, pt] = x.match(/:(\d+)$/), c = this.listen().find(y => y.k !== k && y.a.endsWith(':' + pt)); if (c) { er = s.busy ? s.busy(x) : `bind() to ${x} failed (98: Address already in use)`; break; } }
    if (er) { this.note(k, er, w); this.log.push({u: k, s: `${k}.service: Failed with result 'exit-code'.`, t: w.stamp(), p: 1, by: 'systemd'}); s.st = 'failed'; s.since = w.stamp(); return false; }
    s.st = 'active'; s.since = w.stamp(); this.log.push({u: k, s: `Started ${k}.service - ${s.desc}.`, t: w.stamp(), p: 1, by: 'systemd'}); this.held = this.held.filter(h => h.by !== k); s.on?.(this, w); return true; }
  stop(k, w) { const s = this.svc[k]; if (s.st === 'active') this.log.push({u: k, s: `Stopped ${k}.service - ${s.desc}.`, t: w.stamp(), p: 1, by: 'systemd'}); s.st = 'inactive'; s.since = w.stamp(); this.held = this.held.filter(h => h.by !== k); s.off?.(this, w); }
  df(x) { const f = this.fs.under(x.on).filter(p => p !== x.on && !this.mnt.some(y => y !== x && y.on.length > x.on.length && (p + '/').startsWith(y.on + '/'))); return {b: x.used + f.reduce((s, p) => s + size(this.fs.get(p)), 0) + this.held.filter(h => h.on === x.on).reduce((s, h) => s + h.sz, 0), i: x.iu + f.length}; }
  mount(p) { return this.mnt.filter(x => x.on === '/' || (p + '/').startsWith(x.on + '/')).sort((a, b) => b.on.length - a.on.length)[0]; }
}

/* ---------- Mạng ---------- */
const ipn = s => s.split('.').reduce((a, b) => a * 256 + +b, 0);
const isIp = s => /^\d+(\.\d+){3}$/.test(s) && s.split('.').every(x => +x < 256);
const inNet = (ip, c) => { const [n, p = 32] = c.split('/'), z = 2 ** (32 - p); return Math.floor(ipn(ip) / z) === Math.floor(ipn(n) / z); };
function resolve(w, m, h) {
  if (isIp(h)) return h; if (h === 'localhost') return '127.0.0.1';
  for (const l of lines(m.fs.read('/etc/hosts') || '')) { const f = l.replace(/#.*/, '').trim().split(/\s+/); if (f.slice(1).includes(h)) return f[0]; }
  if (w.names) { const r = w.names(h, m); if (r !== undefined) return r; }
  const d = w.dns[h]; if (d) return typeof d === 'string' ? d : d.ip;
  const x = w.ms[h]; return x && !w.nodns ? x.ips[0].split('/')[0] : null;
}
function connect(w, m, h, port) { // -> {ip, er: 'dns' | 'refused' | 'timeout' | 'route', m, s}
  const ip = resolve(w, m, h); if (!ip) return {er: 'dns'};
  const self = ip.startsWith('127.') || m.ips.some(x => x.split('/')[0] === ip), to = self ? m : Object.values(w.ms).find(x => x.up && x.ips.some(y => y.split('/')[0] === ip));
  if (!self) { const r = w.route?.(m, ip, port); if (r) return {ip, er: r}; }
  if (!to) return {ip, er: 'timeout'};
  if (!self && to.fw) { const f = to.fw(port, m); if (f === 'DROP') return {ip, er: 'timeout'}; if (f === 'REJECT') return {ip, er: 'refused'}; }
  const s = to.listen().find(x => { const [, a, p] = x.a.match(/^(.*):(\d+)$/); return +p === +port && (a === '0.0.0.0' || a === '*' || a === '[::]' || a === ip || (self && a.startsWith('127.'))); });
  return s ? {ip, m: to, s: to.svc[s.k], k: s.k} : {ip, er: 'refused', m: to};
}

/* ---------- Shell ---------- */
class Sh {
  constructor(w, m) { Object.assign(this, {w, m, v: {HOME: '/root', PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin', USER: 'root'}, f: {}, fn: {}, a: [], code: 0, cond: 0, st: []}); }
  abs(p) { if (p === '~' || p?.startsWith('~/')) p = '/root' + p.slice(1); return norm(p.startsWith('/') ? p : this.m.cwd + '/' + p); }
  prompt() { if (this.mode) return this.mode.p(this); return `root@${this.m.host()}:${this.m.cwd === '/root' ? '~' : this.m.cwd.replace(/^\/root\//, '~/')}# `; }
  get(n) { if (n === '?') return String(this.code); if (n === '#') return String(this.a.length); if (n === '@' || n === '*') return this.a.join(' '); if (n === '$') return '4242'; if (/^\d$/.test(n)) return n === '0' ? 'bash' : this.a[n - 1]; if (n === 'RANDOM') return String(Math.random() * 32768 | 0); if (n === 'PWD') return this.m.cwd; return this.v[n] ?? this.m.env[n]; }
  sub(src) { let o = ''; const f = this.f; this.f = {...f, e: f.e}; const c = this.run(parse(src), {in: '', out: s => { o += s; }, err: this.err}); this.f = f; this.subc = c; return o.replace(/\n+$/, ''); }
  dollar(s, i) { // đọc biến tại s[i] = '$' -> [giá trị, vị trí sau]
    if (s.startsWith('$((', i)) { const e = close(s, i + 1, '(', ')'); return [String(calc(s.slice(i + 3, e - 2).replace(/\$?([A-Za-z_]\w*)/g, (_, n) => this.get(n) || 0))), e]; }
    if (s[i + 1] === '(') { const e = close(s, i + 1, '(', ')'); return [this.sub(s.slice(i + 2, e - 1)), e]; }
    let n, e, x = ''; if (s[i + 1] === '{') { e = close(s, i + 1, '{', '}'); const m = /^(#?)(\w+|[?@#*])(.*)$/s.exec(s.slice(i + 2, e - 1)); if (!m) return ['', e]; n = m[2]; x = m[3]; if (m[1]) return [String((this.get(n) || '').length), e]; } else { const m = /^(\w+|[?@#*$])/.exec(s.slice(i + 1)); if (!m) return ['$', i + 1]; n = /^\d/.test(m[0]) ? m[0][0] : m[0]; e = i + 1 + n.length; }
    let val = this.get(n);
    const d = /^:?([-=?])(.*)$/s.exec(x); if (d && !val) { if (d[1] === '?') { this.err(`bash: ${n}: ${d[2] || 'parameter null or not set'}\n`); throw new Thoat(1); } val = this.word(d[2]); if (d[1] === '=') this.v[n] = val; }
    else if (/^%%?/.test(x)) { const g = x.replace(/^%%?/, ''); const r = new RegExp((x.startsWith('%%') ? '' : '(?<=^.*)') + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, x.startsWith('%%') ? '.*' : '[^]*?') + '$'); val = (val || '').replace(r, ''); }
    if (val === undefined && this.f.u && !/[?@#*]/.test(n)) { this.err(`bash: ${n}: unbound variable\n`); throw new Thoat(1); }
    return [val ?? '', e];
  }
  word(s) { return this.fields(s, false)[0] ?? ''; }
  fields(raw, split = true) {
    if (split && !/['"$]/.test(raw)) { const b = /^(.*?)\{(?:(\d+)\.\.(\d+)|([^{}]*,[^{}]*))\}(.*)$/.exec(raw); if (b) { const l = b[4] !== undefined ? b[4].split(',') : Array.from({length: Math.abs(b[3] - b[2]) + 1}, (_, i) => +b[2] + (+b[3] >= +b[2] ? i : -i)); return l.flatMap(x => this.fields(b[1] + x + b[5])); } }
    const out = []; let cur = '', has = false, gl = false, i = 0;
    const push = () => { if (cur || has) { const g = gl && this.glob(cur); g && g.length ? out.push(...g) : out.push(cur); } cur = ''; has = gl = false; };
    if (raw === '~' || raw.startsWith('~/')) { cur = '/root'; i = 1; }
    while (i < raw.length) { const c = raw[i];
      if (c === '\\') { cur += raw[i + 1] ?? ''; i += 2; }
      else if (c === "'") { const e = raw.indexOf("'", i + 1); cur += raw.slice(i + 1, e); has = true; i = e + 1; }
      else if (c === '"') { i++; has = true; while (raw[i] !== '"') { if (raw[i] === '\\' && /["\\$`\n]/.test(raw[i + 1])) { cur += raw[i + 1] === '\n' ? '' : raw[i + 1]; i += 2; } else if (raw[i] === '$') { const [v, e] = this.dollar(raw, i); cur += v; i = e; } else cur += raw[i++]; } i++; }
      else if (c === '`') { const e = raw.indexOf('`', i + 1); cur += this.sub(raw.slice(i + 1, e)); i = e + 1; }
      else if (c === '$') { const [v, e] = this.dollar(raw, i); i = e; if (!split) cur += v; else { const p = v.split(/\s+/); if (v && !p[0]) { push(); p.shift(); } p.forEach((x, k) => { if (k) push(); cur += x; }); } }
      else { if (c === '*' || c === '?') gl = true; cur += c; i++; } }
    push(); return out.length || split ? out : [''];
  }
  glob(p) { const a = p.startsWith('/') ? '' : this.m.cwd === '/' ? '/' : this.m.cwd + '/', full = a + p, re = new RegExp('^' + full.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]') + '$'); return [...this.m.fs.m.keys()].filter(k => re.test(k) && (!base(k).startsWith('.') || base(p).startsWith('.'))).sort().map(k => a ? k.slice(a.length) : k); }
  run(n, io) {
    if (++this.w.steps > 20000) { this.err('bash: vòng lặp chạy quá lâu nên đã bị dừng (Ctrl+C)\n'); throw new Thoat(130); }
    const R = x => this.run(x, io);
    switch (n.k) {
      case 'list': { let c = 0; for (const x of n.a) { c = this.code = R(x); if (c && this.f.e && !this.cond && x.k !== 'andor' && x.k !== 'not' && x.k !== 'if') throw new Thoat(c); } return c; }
      case 'andor': { this.cond++; let c = this.code = R(n.a[0]), last = 0; n.o.forEach((o, i) => { if ((o === '&&') === !c) { if (i === n.o.length - 1) this.cond--; try { c = this.code = R(n.a[i + 1]); } finally { if (i === n.o.length - 1) this.cond++; } last = i + 1; } }); this.cond--; if (c && last === n.o.length && this.f.e && !this.cond) throw new Thoat(c); return c; }
      case 'not': { this.cond++; const c = R(n.n); this.cond--; return c ? 0 : 1; }
      case 'pipe': { let i = io.in; const cs = n.a.map((x, k) => { let o = ''; const lastOne = k === n.a.length - 1; let c; const cd = this.cond; if (!lastOne) this.cond++; try { c = this.run(x, {in: i, out: lastOne ? io.out : s => { o += s; }, err: io.err}); } finally { this.cond = cd; } i = o; return c; }); return this.f.p ? cs.filter(Boolean).pop() || 0 : cs[cs.length - 1]; }
      case 'fn': this.fn[n.name] = n.b; return 0;
    }
    // các lệnh còn lại có thể có chuyển hướng
    let {out, err} = io, inp = io.in; const files = [];
    const to = (f, add) => { const p = this.abs(this.word(f)); if (p === '/dev/null') return () => {}; if (p === '/dev/stderr') return io.err; const d = this.m.fs.get(dir(p)), old = this.m.fs.get(p); if (!d) throw E(`bash: ${this.word(f)}: No such file or directory`); if (old?.d) throw E(`bash: ${this.word(f)}: Is a directory`); if (this.w.full?.(this.m, p)) throw E(`bash: ${this.word(f)}: No space left on device`); if (!add || !old) this.m.fs.put(p, ''); const node = this.m.fs.get(p); return s => { node.c += s; if (node.sz !== undefined) node.sz += s.length; }; };
    try { for (const r of n.r) {
      if (r.op === '<<') inp = r.lit ? r.body : r.body.replace(/\$(\(\(?|\{|\w)/g, '\u0001$1').split('\u0001').map((x, i) => { if (!i) return x; const [v, e] = this.dollar('$' + x, 0); return v + ('$' + x).slice(e); }).join('');
      else if (r.op === '<') { const p = this.abs(this.word(r.f)), t = this.m.fs.read(p); if (t === undefined) throw E(`bash: ${this.word(r.f)}: No such file or directory`); inp = t; }
      else if (r.op === '2>&1') err = out; else if (/>&2$/.test(r.op)) out = err;
      else if (r.op === '>' || r.op === '>>') out = to(r.f, r.op === '>>'); else if (r.op === '2>' || r.op === '2>>') err = to(r.f, r.op === '2>>'); else if (r.op.startsWith('&>')) out = err = to(r.f, r.op === '&>>'); } }
    catch (x) { if (x.e === undefined) throw x; io.err(x.e + '\n'); return x.c; }
    const o2 = {in: inp, out, err}, R2 = x => this.run(x, o2), old = this.err; this.err = err;
    try {
      if (n.k === 'grp') return R2(n.b);
      if (n.k === 'for') { let c = 0; for (const x of n.ws.flatMap(z => this.fields(z))) { this.v[n.v] = x; try { c = R2(n.b); } catch (b) { if (b === 'break') break; if (b !== 'continue') throw b; } } return c; }
      if (n.k === 'while') { let c = 0, g = 0; for (;;) { this.cond++; const t = R2(n.c); this.cond--; if (!t === n.u) break; if (++g > 40) { err('(vòng lặp vô hạn, lab dừng sau 40 lần; ngoài thực tế bạn bấm Ctrl+C)\n'); break; } try { c = R2(n.b); } catch (b) { if (b === 'break') break; if (b !== 'continue') throw b; } } return c; }
      if (n.k === 'if') { for (const [c, b] of n.br) { this.cond++; const t = R2(c); this.cond--; if (!t) return R2(b); } return n.el ? R2(n.el) : 0; }
      // lệnh thường
      let k = 0; const set = {}; this.subc = 0;
      while (k < n.w.length && /^[A-Za-z_]\w*=/.test(n.w[k])) { const j = n.w[k].indexOf('='); set[n.w[k].slice(0, j)] = this.word(n.w[k].slice(j + 1)); k++; }
      const a = n.w.slice(k).flatMap(x => this.fields(x));
      if (!a.length) { Object.assign(this.v, set); return this.subc; }
      const keep = {...this.v}; Object.assign(this.v, set); const c = this.call(a, o2); if (Object.keys(set).length) for (const x in set) { if (x in keep) this.v[x] = keep[x]; else delete this.v[x]; } return c;
    } finally { this.err = old; }
  }
  call(a, io) {
    const [n, ...r] = a, w = this.w, chain = [w.cmds[n], this.m.cmds?.[n], CMD[n]].filter(Boolean);
    if (this.fn[n]) { const o = this.a; this.a = r; try { return this.run(this.fn[n], io); } finally { this.a = o; } }
    const fire = f => { const c = {n, in: io.in, out: s => io.out(s), err: s => io.err(s), sh: this, m: this.m, w, io, next: () => { const g = chain.shift(); return g ? fire(g) : this.ext(a, io); } }; let x; try { x = f(r, c); } catch (e) { if (e?.e === undefined) throw e; x = e; } return x; };
    let x = chain.length ? fire(chain.shift()) : this.ext(a, io);
    if (x === undefined || x === null) return 0; if (typeof x === 'number') return x;
    if (typeof x === 'string') { if (x) io.out(x.endsWith('\n') ? x : x + '\n'); return 0; }
    if (x.o) io.out(x.o.endsWith('\n') ? x.o : x.o + '\n'); if (x.e) io.err(x.e + '\n'); return x.c ?? 0;
  }
  ext(a, io) { const [n, ...r] = a; let p = null;
    if (n.includes('/')) p = this.abs(n); else for (const d of ['/usr/local/bin', '/usr/local/sbin', '/usr/bin']) if (this.m.fs.read(d + '/' + n) !== undefined) { p = d + '/' + n; break; }
    const f = p && this.m.fs.get(p); if (!f) return E(n.includes('/') ? `bash: ${n}: No such file or directory` : `bash: ${n}: command not found`, 127); if (f.d) return E(`bash: ${n}: Is a directory`, 126);
    if (!/[1357]/.test(f.m.slice(-3))) return E(`bash: ${n}: Permission denied`, 126);
    return this.script(f.c, r, io); }
  script(src, args = [], io, o = {}) { const s = new Sh(this.w, this.m); s.a = args; s.err = io.err; Object.assign(s.v, o.v || this.v); s.f = {...o.f}; s.fn = {}; let c = 0; const cwd = this.m.cwd;
    try { c = s.run(parse(src), io); } catch (x) { if (x instanceof Thoat) c = x.c; else if (x instanceof Thieu) { io.err('bash: syntax error: unexpected end of file\n'); c = 2; } else if (x instanceof Error && /^syntax/.test(x.message)) { io.err('bash: ' + x.message + '\n'); c = 2; } else throw x; }
    if (s.trap) { s.code = c; s.f = {}; const t = s.trap; s.trap = null; try { s.run(parse(t), io); } catch (x) { if (!(x instanceof Thoat)) throw x; c = x.c; } } this.m.cwd = cwd; return c; }
  exec(src) { // chạy một dòng người dùng gõ -> {o: [[loại, chữ]], more, edit, clear}
    const o = [], add = t => s => { if (!s) return; const l = o[o.length - 1]; l && l[0] === t ? l[1] += s : o.push([t, s]); }, w = this.w; w.steps = 0; w.edit = w.clear = null; w.t += 4;
    const io = {in: '', out: add('o'), err: add('e')}; this.err = io.err;
    if (this.mode) { if (src.trim()) w.hist.push(src.trim()); const r = this.mode.run(src, {out: io.out, err: io.err, sh: this, w, m: this.m}); if (typeof r === 'string' && r) io.out(r.endsWith('\n') ? r : r + '\n'); else if (r?.e) io.err(r.e + '\n'); }
    else { let t; try { t = parse(src); } catch (x) { if (x instanceof Thieu) return {more: true, o}; io.err('bash: ' + x.message + '\n'); this.code = 2; return {o}; }
      if (src.trim()) w.hist.push(src.trim()); this.f = {}; this.cond = 0;
      try { this.code = this.run(t, io); } catch (x) { if (x instanceof Thoat) this.code = x.c; else if (x === 'break' || x === 'continue') this.code = 0; else throw x; } }
    w.seen = (w.seen + o.map(x => x[1]).join('')).slice(-60000); w.after?.(w); return {o, edit: w.edit, clear: w.clear}; }
  complete(s) { const m = /(\S*)$/.exec(s)[1], first = !/\S\s/.test(s.slice(0, s.length - m.length).replace(/.*(\||&&|;|\bsudo)\s*/, '')) && !m.includes('/'); let c;
    if (first && !/\S/.test(s.slice(0, s.length - m.length).replace(/.*(\||&&|;|\bsudo)\s*$/, ''))) c = [...new Set([...Object.keys(this.w.cmds), ...Object.keys(this.m.cmds || {}), ...Object.keys(CMD)])].filter(x => x.startsWith(m) && x !== '[').map(x => x + ' ');
    else { const d = m.slice(0, m.lastIndexOf('/') + 1), f = m.slice(d.length), p = this.abs(d || '.'); c = this.m.fs.ls(p).filter(x => x.startsWith(f) && (f.startsWith('.') || !x.startsWith('.'))).map(x => d + x + (this.m.fs.get(p === '/' ? '/' + x : p + '/' + x)?.d ? '/' : ' ')); if (!c.length && f) c = (this.w.words || []).concat(Object.keys(this.m.svc)).filter(x => x.startsWith(m)).map(x => x + ' '); }
    if (!c.length) return {s}; let pre = c[0]; for (const x of c) while (!x.startsWith(pre)) pre = pre.slice(0, -1); return {s: s.slice(0, s.length - m.length) + (pre.length > m.length ? pre : m), c: c.length > 1 && pre.length <= m.length ? c.map(x => x.trim()) : null}; }
}

/* ---------- Lệnh ---------- */
const need = (c, p) => { const n = c.m.fs.get(c.sh.abs(p)); if (!n) throw E(`${c.n}: ${p}: No such file or directory`); return n; };
const text = (a, c) => { if (!a.length) return c.in; let s = ''; for (const p of a) { if (p === '-') { s += c.in; continue; } const n = need(c, p); if (n.d) throw E(`${c.n}: ${p}: Is a directory`); s += n.gz ? '\u001f\u008b(dữ liệu nén gzip)\n' : n.bin ? n.bin : n.c; } return s; };
const rx = (p, i) => { try { return new RegExp(p, i ? 'i' : ''); } catch { throw E(`grep: Invalid regular expression`, 2); } };
const net = (c, h, p) => connect(c.w, c.m, h, p);
const svcName = x => x.replace(/\.service$/, '');
const CMD = {
  sudo(a, c) { const r = a.filter((x, i) => !(i === 0 && /^-[EiSn]$/.test(x))); return r.length ? c.sh.call(r, c.io) : E('usage: sudo command'); },
  help(a, c) { const own = [...Object.keys(c.w.cmds), ...Object.keys(c.m.cmds || {})]; return `Đây là máy mô phỏng, chỉ hiểu những lệnh dưới đây. Bạn đang là root nên không cần sudo.\nLệnh riêng của lab: ${[...new Set([...own, ...(c.w.words || []).filter(x => CMD[x])])].join(' ') || '(không có)'}\nHệ thống:  systemctl journalctl ss ps kill top free uptime df du lsof ip ping curl nc dig ssh crontab date\nFile:      ls cd cat nano head tail grep sed awk find cp mv rm mkdir touch chmod chown stat namei tee\nShell:     | > >> && || ; $( ) biến, for, while, if. Tab để gõ nhanh, mũi tên lên để lấy lại lệnh cũ.`; },
  man: a => E(`man: máy mô phỏng không có trang hướng dẫn cho ${a[0] || 'lệnh này'}. Gõ help để xem các lệnh dùng được.`, 16),
  clear(a, c) { c.w.clear = true; }, true: () => 0, false: () => 1, ':': () => 0, sleep: (a, c) => { c.w.t += parseFloat(a[0]) || 0; }, wait: () => 0,
  exit(a, c) { if (c.sh.st.length && c.io.top !== false) { const p = c.sh.st.pop(); c.err(`logout\nConnection to ${c.m.host()} closed.\n`); c.sh.m = p; return 0; } throw new Thoat(+a[0] || (a[0] ? 0 : c.sh.code)); },
  logout: (a, c) => CMD.exit(a, c), break: () => { throw 'break'; }, continue: () => { throw 'continue'; }, return: a => { throw new Thoat(+a[0] || 0); },
  echo(a, c) { let nl = '\n', e = false; while (/^-[ne]+$/.test(a[0])) { if (a[0].includes('n')) nl = ''; if (a[0].includes('e')) e = true; a = a.slice(1); } let s = a.join(' '); if (e) s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t'); c.out(s + nl); },
  printf(a, c) { let i = 1; const f = (a[0] || '').replace(/\\n/g, '\n').replace(/\\t/g, '\t'); do { c.out(f.replace(/%[-\d]*[sd]/g, () => a[i++] ?? '')); } while (i < a.length && /%/.test(f)); },
  pwd: (a, c) => c.m.cwd, whoami: () => 'root', id: () => 'uid=0(root) gid=0(root) groups=0(root)', hostname: (a, c) => a[0] === '-I' ? c.m.ips.map(x => x.split('/')[0]).join(' ') : c.m.host(), nproc: (a, c) => String(c.m.cpu), uname: a => a[0] === '-r' ? '6.8.0-51-generic' : 'Linux 6.8.0-51-generic x86_64 GNU/Linux',
  date: (a, c) => { const s = c.w.stamp(), f = a.find(x => x.startsWith('+')); if (!f) return `Thu ${s} +07 2026`; const [, , h] = s.split(' '), [H, Mi, S] = h.split(':'); return f.slice(1).replace(/%F/g, '2026-12-31').replace(/%T/g, h).replace(/%Y/g, '2026').replace(/%m/g, '12').replace(/%d/g, '31').replace(/%H/g, H).replace(/%M/g, Mi).replace(/%S/g, S).replace(/%s/g, '1798700000'); },
  history: (a, c) => c.w.hist.map((x, i) => lpad(i + 1, 5) + '  ' + x).join('\n'),
  export(a, c) { for (const x of a) { const i = x.indexOf('='); if (i > 0) c.sh.v[x.slice(0, i)] = x.slice(i + 1); } }, unset(a, c) { a.forEach(x => delete c.sh.v[x]); }, env: (a, c) => Object.entries({...c.m.env, ...c.sh.v}).map(x => x.join('=')).join('\n'),
  local: (a, c) => CMD.export(a, c), readonly: (a, c) => CMD.export(a, c), read(a, c) { const v = a.filter(x => x[0] !== '-')[0]; const l = lines(c.in); if (!l.length) return 1; if (v) c.sh.v[v] = l[0]; },
  set(a, c) { for (let i = 0; i < a.length; i++) { const x = a[i], on = x[0] === '-'; if (!/^[-+]/.test(x)) continue; for (const f of x.slice(1)) { if (f === 'o') { const n = a[++i]; if (n === 'pipefail') c.sh.f.p = on; else if (n === 'errexit') c.sh.f.e = on; else if (n === 'nounset') c.sh.f.u = on; } else if (f === 'e' || f === 'u') c.sh.f[f] = on; } } },
  trap(a, c) { if (a.some(x => /^(EXIT|0)$/.test(x))) c.sh.trap = a[0]; else if (a.includes('ERR')) c.sh.trapE = a[0]; },
  type: (a, c) => CMD.which(a, c), which(a, c) { const r = a.map(x => CMD[x] || c.w.cmds[x] || c.m.cmds?.[x] ? '/usr/bin/' + x : c.m.fs.get('/usr/local/bin/' + x) ? '/usr/local/bin/' + x : ''); return r.every(Boolean) ? r.join('\n') : 1; }, command: (a, c) => a[0] === '-v' ? CMD.which(a.slice(1), c) : c.sh.call(a, c.io),
  test(a, c) { const f = p => c.m.fs.get(c.sh.abs(p)), neg = a[0] === '!'; if (neg) a = a.slice(1); let r; if (a.length === 1) r = !!a[0]; else if (a.length === 2) { const [o, x] = a, n = '-e-f-d-s-x-r'.includes(o) ? f(x) : 0; r = o === '-z' ? !x : o === '-n' ? !!x : o === '-e' || o === '-r' ? !!n : o === '-f' ? !!n && !n.d : o === '-d' ? !!n?.d : o === '-s' ? !!n && size(n) > 0 : o === '-x' ? !!n && /[1357]/.test(n.m) : false; } else { const [x, o, y] = a; r = o === '=' || o === '==' ? x === y : o === '!=' ? x !== y : o === '-eq' ? +x === +y : o === '-ne' ? +x !== +y : o === '-gt' ? +x > +y : o === '-ge' ? +x >= +y : o === '-lt' ? +x < +y : o === '-le' ? +x <= +y : false; } return r !== neg ? 0 : 1; },
  '['(a, c) { if (a[a.length - 1] !== ']') return E("bash: [: missing `]'", 2); return CMD.test(a.slice(0, -1), c); }, '[['(a, c) { return CMD.test(a.slice(0, -1), c); },
  cd(a, c) { const p = c.sh.abs(a[0] || '~'), n = c.m.fs.get(p); if (!n) return E(`bash: cd: ${a[0]}: No such file or directory`); if (!n.d) return E(`bash: cd: ${a[0]}: Not a directory`); c.m.cwd = p; },
  ls(a, c) { const o = opt(a), ps = o._.length ? o._ : ['.'], r = []; const row = (n, nm) => o.l ? `${n.d ? 'd' : n.ln ? 'l' : '-'}${rwx(n.m)} 1 ${pad(n.o, 8)} ${pad(n.g || n.o, 8)} ${lpad(o.h ? hum(size(n)) : size(n), 9)} ${n.t || 'Dec 31 08:15'} ${nm}${n.ln ? ' -> ' + n.ln : ''}` : nm;
    const dirs = ps.filter(p => need(c, p).d && !o.d), fl = ps.filter(p => !dirs.includes(p)); if (fl.length) r.push(fl.map(p => row(need(c, p), p)).join('\n'));
    for (const p of dirs) { const b = c.sh.abs(p); let l = c.m.fs.ls(b).filter(x => o.a || o.A || !x.startsWith('.')).map(x => [x, c.m.fs.get((b === '/' ? '' : b) + '/' + x)]); if (o.S) l.sort((x, y) => size(y[1]) - size(x[1])); const cut = l.length > 60 && !c.io.piped ? l.length - 40 : 0; const shown = l.map(x => row(x[1], x[0])); if (ps.length > 1) r.push(`${p}:`); r.push((o.l ? [`total ${l.length * 4}`] : []).concat(shown).join('\n')); }
    return r.filter(x => x !== '').join('\n'); }, ll: (a, c) => CMD.ls(['-l', ...a], c), dir: (a, c) => CMD.ls(a, c),
  cat(a, c) { const o = opt(a), s = text(o._, c); c.out(o.n ? lines(s).map((l, i) => lpad(i + 1, 6) + '  ' + l).join('\n') + '\n' : s && !s.endsWith('\n') ? s + '\n' : s); }, less: (a, c) => CMD.cat(a, c), more: (a, c) => CMD.cat(a, c),
  zcat(a, c) { const n = need(c, a.filter(x => x[0] !== '-')[0]); if (!n.gz) return E(`gzip: ${a[0]}: not in gzip format`); c.out(n.c); }, tac: (a, c) => lines(text(a, c)).reverse().join('\n'),
  gzip(a, c) { const o = opt(a), f = o._[0]; if (!f) { c.out(c.in); c.w.gz = true; return; } const p = c.sh.abs(f), n = need(c, f); if (o.t) return n.gz ? 0 : E(`gzip: ${f}: not in gzip format`); if (o.d) return CMD.gunzip([f], c); c.m.fs.rm(p); c.m.fs.put(p + '.gz', n.c, {gz: 1, sz: Math.round(size(n) * .12) + 20}); },
  gunzip(a, c) { const o = opt(a); if (!o._[0]) { c.out(c.in); return; } const n = need(c, o._[0]), p = c.sh.abs(o._[0]); if (o.c) { c.out(n.c); return; } c.m.fs.rm(p); c.m.fs.put(p.replace(/\.gz$/, ''), n.c); },
  head(a, c) { const o = opt(a, 'nc#'), l = lines(text(o._, c)); return l.slice(0, +(o.n ?? o['#'] ?? 10)).join('\n'); },
  tail(a, c) { const o = opt(a, 'nc#'), l = lines(text(o._, c)), n = o.n ?? o['#'] ?? 10; return (String(n)[0] === '+' ? l.slice(+n - 1) : l.slice(-n || l.length)).join('\n'); },
  grep(a, c) { const o = opt(a, 'eABCm', ['include']), pats = o.e ? [].concat(o.e) : [o._.shift()]; if (pats[0] === undefined) return E('usage: grep [OPTION]... PATTERNS [FILE]...', 2); let p = pats.join('|'); if (o.F) p = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); else if (!o.E && !o.P && c.n !== 'egrep') p = pats.map(x => x.replace(/\\?([|+?(){}])/g, (m, z) => m[0] === '\\' ? z : '\\' + z)).join('|'); p = p.replace(/\[\[:space:\]\]/g, '\\s').replace(/\[\[:digit:\]\]/g, '\\d'); if (o.w) p = `\\b(?:${p})\\b`;
    const r = rx(p, o.i); let fs = o._, hit = 0; const rec = o.r || o.R; if (rec) fs = (fs.length ? fs : ['.']).flatMap(f => { need(c, f); const b = c.sh.abs(f); return c.m.fs.under(b).filter(x => !c.m.fs.get(x).d).map(x => f + x.slice(b.length)); });
    const src = fs.length ? fs.map(f => [f, text([f], c)]) : [['', c.in]], many = (src.length > 1 || rec) && !o.h, out = [];
    for (const [f, s] of src) { const L = lines(s), k = L.map((l, i) => r.test(l) !== !!o.v ? i : -1).filter(i => i >= 0); hit += k.length; const pre = many ? f + ':' : ''; if (o.q) continue; if (o.c) { out.push(pre + k.length); continue; } if (o.l) { if (k.length) out.push(f); continue; } const A = +(o.A || o.C || 0), B = +(o.B || o.C || 0), show = new Set(k.flatMap(i => Array.from({length: A + B + 1}, (_, j) => i - B + j).filter(j => j >= 0 && j < L.length))); for (const i of [...show].sort((x, y) => x - y).slice(0, o.m ? +o.m : Infinity)) { if (o.o) { for (const m of L[i].matchAll(new RegExp(r.source, r.flags + 'g'))) out.push(pre + m[0]); } else out.push(pre + (o.n ? i + 1 + ':' : '') + L[i]); } }
    if (out.length) c.out(out.join('\n') + '\n'); return hit ? 0 : 1; }, egrep: (a, c) => CMD.grep(['-E', ...a], c), zgrep: (a, c) => CMD.grep(a, c),
  wc(a, c) { const o = opt(a), f = o._, one = (s, n) => { const r = [lines(s).length, s.split(/\s+/).filter(Boolean).length, s.length], k = o.l ? [r[0]] : o.w ? [r[1]] : o.c ? [r[2]] : r; return k.join(' ') + (n ? ' ' + n : ''); }; return f.length ? f.map(x => one(o.c && !need(c, x).d ? 'x'.repeat(Math.min(size(need(c, x)), 1e6)) : text([x], c), x)).join('\n') : one(c.in); },
  sort(a, c) { const o = opt(a, 'kt'), l = lines(text(o._, c)), k = o.k ? parseInt(o.k) - 1 : -1, key = s => k < 0 ? s : (o.t ? s.split(o.t) : s.trim().split(/\s+/))[k] || '', num = s => { const m = /^\s*(-?[\d.]+)([KMGT]?)/.exec(s); return m ? m[1] * (o.h ? 1024 ** ' KMGT'.indexOf(m[2] || ' ') : 1) : 0; }; l.sort((x, y) => o.n || o.h ? num(key(x)) - num(key(y)) || (x < y ? -1 : 1) : key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0); if (o.r) l.reverse(); return (o.u ? l.filter((x, i) => x !== l[i - 1]) : l).join('\n'); },
  uniq(a, c) { const o = opt(a), r = []; for (const l of lines(text(o._, c))) { const z = r[r.length - 1]; z && z[1] === l ? z[0]++ : r.push([1, l]); } return r.filter(x => !o.d || x[0] > 1).map(x => o.c ? lpad(x[0], 7) + ' ' + x[1] : x[1]).join('\n'); },
  cut(a, c) { const o = opt(a, 'dfc'), d = o.d || '\t', f = String(o.f || o.c || 1).split(',').flatMap(x => { const [p, q] = x.split('-'); return x.includes('-') ? Array.from({length: (+q || 30) - +p + 1}, (_, i) => +p + i) : [+x]; }); return lines(text(o._, c)).map(l => { const s = o.c ? l.split('') : l.split(d); return f.map(i => s[i - 1]).filter(x => x !== undefined).join(o.c ? '' : d); }).join('\n'); },
  tr(a, c) { const o = opt(a), [x, y = ''] = o._.map(s => s.replace(/\\n/g, '\n').replace('a-z', 'abcdefghijklmnopqrstuvwxyz').replace('A-Z', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')); c.out([...c.in].map(z => { const i = x.indexOf(z); return i < 0 ? z : o.d ? '' : y[Math.min(i, y.length - 1)] ?? z; }).join('')); },
  awk(a, c) { const o = opt(a, 'Fv'), prog = o._.shift() || '', m = /^\s*(?:\/((?:[^/\\]|\\.)*)\/|([^{]*?))\s*(?:\{\s*print\s*([^}]*?)\s*;?\s*\})?\s*$/.exec(prog); if (!m) return E('awk: máy mô phỏng chỉ hiểu dạng awk \'/mẫu/ {print $1, $2}\''); const sp = l => o.F ? l.split(o.F) : l.trim().split(/\s+/); const val = (e, l, f, i) => { e = e.trim(); if (/^".*"$/.test(e)) return e.slice(1, -1); if (e === '$0') return l; if (e === '$NF') return f[f.length - 1]; if (e === 'NR') return i + 1; if (e === 'NF') return f.length; const k = /^\$(\d+)$/.exec(e); return k ? f[k[1] - 1] ?? '' : e; }; return lines(text(o._, c)).filter((l, i) => { if (m[1] !== undefined) return rx(m[1]).test(l); const q = /^(\S+)\s*(==|!=|>=|<=|>|<|~)\s*(.+)$/.exec(m[2] || ''); if (!q) return true; const x = val(q[1], l, sp(l), i), y = val(q[3].replace(/^\/(.*)\/$/, '"$1"'), l, sp(l), i); return q[2] === '==' ? x == y : q[2] === '!=' ? x != y : q[2] === '~' ? rx(y).test(x) : q[2] === '>' ? +x > +y : q[2] === '<' ? +x < +y : q[2] === '>=' ? +x >= +y : +x <= +y; }).map((l, i) => m[3] ? m[3].split(/,/).map(p => p.trim().match(/"[^"]*"|\$?\w+/g)?.map(e => val(e, l, sp(l), i)).join('') ?? '').join(' ') : l).join('\n'); },
  sed(a, c) { const o = opt(a, 'e'), ins = o.i, s = o.e ? [].concat(o.e) : [o._.shift() || '']; const run = t => { let L = lines(t); for (const e of s.flatMap(x => x.split(/;(?=\s*(?:s|\d|\/))/))) { let m; if ((m = /^\s*(?:(\d+)|\/(.*?)\/)?\s*s(.)(.*?)\3(.*?)\3([gI]*)\s*$/.exec(e))) { const p = o.E || o.r ? m[4] : m[4].replace(/\\?([+?(){}|])/g, (z, y) => z[0] === '\\' ? y : '\\' + y), r = new RegExp(p, (m[6].includes('g') ? 'g' : '') + (m[6].includes('I') ? 'i' : '')); L = L.map((l, i) => (m[1] && i + 1 !== +m[1]) || (m[2] && !rx(m[2]).test(l)) ? l : l.replace(r, m[5].replace(/\$/g, '$$$$').replace(/\\(\d)/g, '$$$1').replace(/(^|[^\\])&/g, '$1$$&').replace(/\\(.)/g, '$1'))); } else if ((m = /^\s*(\d+)(?:,(\d+|\$))?([dp])\s*$/.exec(e))) { const [f, t2] = [+m[1], m[2] === '$' ? L.length : +(m[2] || m[1])]; L = L.filter((_, i) => m[3] === 'd' ? i + 1 < f || i + 1 > t2 : i + 1 >= f && i + 1 <= t2); } else if ((m = /^\s*\/(.*)\/([dp])\s*$/.exec(e))) L = L.filter(l => rx(m[1]).test(l) === (m[2] === 'p')); else throw E(`sed: -e expression #1: máy mô phỏng chưa hiểu biểu thức này: ${e}`); } return L.length ? L.join('\n') + '\n' : ''; }; if (!ins) { c.out(run(text(o._, c))); return; } for (const f of o._) { const n = need(c, f); c.m.fs.put(c.sh.abs(f), run(n.c)); } },
  tee(a, c) { const o = opt(a); for (const f of o._) { const p = c.sh.abs(f), old = c.m.fs.read(p); if (!c.m.fs.get(dir(p))) return E(`tee: ${f}: No such file or directory`); c.m.fs.put(p, (o.a ? old || '' : '') + c.in); } c.out(c.in); },
  seq: a => { const [x, y] = a.length > 1 ? a : [1, a[0]]; return Array.from({length: Math.min(500, y - x + 1)}, (_, i) => +x + i).join('\n'); }, basename: a => base(a[0]).replace(a[1] || '\u0000', ''), dirname: a => dir(a[0]),
  xargs(a, c) { const o = a[0] === '-r' ? a.slice(1) : a, it = c.in.split(/\s+/).filter(Boolean); return it.length ? c.sh.call([...(o.length ? o : ['echo']), ...it], c.io) : 0; },
  touch(a, c) { for (const p of a) if (p[0] !== '-' && !c.m.fs.get(c.sh.abs(p))) { if (c.w.full?.(c.m, c.sh.abs(p))) return E(`touch: cannot touch '${p}': No space left on device`); c.m.fs.put(c.sh.abs(p), ''); } },
  mkdir(a, c) { const o = opt(a, 'm'); for (const p of o._) { const q = c.sh.abs(p); if (c.m.fs.get(q) && !o.p) return E(`mkdir: cannot create directory '${p}': File exists`); if (!c.m.fs.get(dir(q)) && !o.p) return E(`mkdir: cannot create directory '${p}': No such file or directory`); c.m.fs.mk(q); if (o.m) c.m.fs.get(q).m = o.m; } },
  rmdir(a, c) { for (const p of a) { const q = c.sh.abs(p); need(c, p); if (c.m.fs.ls(q).length) return E(`rmdir: failed to remove '${p}': Directory not empty`); c.m.fs.rm(q); } },
  rm(a, c) { const o = opt(a), rec = o.r || o.R; for (const p of o._) { const q = c.sh.abs(p), n = c.m.fs.get(q); if (!n) { if (o.f) continue; return E(`rm: cannot remove '${p}': No such file or directory`); } if (n.d && !rec) return E(`rm: cannot remove '${p}': Is a directory`); if (q === '/') return E("rm: it is dangerous to operate recursively on '/'"); for (const k of c.m.fs.under(q)) { const f = c.m.fs.get(k); if (f.by && c.m.svc[f.by]?.st === 'active') c.m.held.push({p: k, sz: size(f), by: f.by, on: c.m.mount(k).on}); } c.m.fs.rm(q); } },
  truncate(a, c) { const o = opt(a, 's', ['size']); for (const p of o._) c.m.fs.put(c.sh.abs(p), ''); },
  cp(a, c) { const o = opt(a), d = o._.pop(), t = c.sh.abs(d || ''); if (!d || !o._.length) return E('cp: missing file operand'); for (const p of o._) { const n = need(c, p), s = c.sh.abs(p); if (n.d && !(o.r || o.a || o.R)) return E(`cp: -r not specified; omitting directory '${p}'`); const to = c.m.fs.get(t)?.d ? t + '/' + base(s) : t; for (const k of c.m.fs.under(s)) { const x = c.m.fs.get(k); x.d ? c.m.fs.mk(to + k.slice(s.length)) : c.m.fs.m.set(norm(to + k.slice(s.length)), {...x, by: undefined}); } } },
  mv(a, c) { const o = opt(a), d = o._.pop(), t = c.sh.abs(d || ''); for (const p of o._) { need(c, p); const s = c.sh.abs(p), to = c.m.fs.get(t)?.d ? t + '/' + base(s) : t; if (!c.m.fs.get(dir(to))) return E(`mv: cannot move '${p}' to '${d}': No such file or directory`); for (const k of c.m.fs.under(s)) { const x = c.m.fs.get(k); c.m.fs.m.delete(k); c.m.fs.m.set(norm(to + k.slice(s.length)), x); } } },
  chmod(a, c) { const o = opt(a.filter(x => !/^-R$/.test(x) || (o1 = 1)), ''); var o1 = a.includes('-R'); const [mo, ...ps] = a.filter(x => x !== '-R'); if (!ps.length) return E('chmod: missing operand'); for (const p of ps) { need(c, p); for (const k of o1 ? c.m.fs.under(c.sh.abs(p)) : [c.sh.abs(p)]) { const n = c.m.fs.get(k); if (/^[0-7]{3,4}$/.test(mo)) { n.m = mo.slice(-3); continue; } let b = n.m.slice(-3).split('').map(Number); for (const e of mo.split(',')) { const m = /^([ugoa]*)([-+=])([rwxX]*)$/.exec(e); if (!m) return E(`chmod: invalid mode: '${mo}'`); const v = (m[3].includes('r') ? 4 : 0) | (m[3].includes('w') ? 2 : 0) | (m[3].includes('x') || (m[3].includes('X') && n.d) ? 1 : 0); b = b.map((z, i) => !m[1] || m[1].includes('a') || m[1].includes('ugo'[i]) ? m[2] === '+' ? z | v : m[2] === '-' ? z & ~v : v : z); } n.m = b.join(''); } } },
  chown(a, c) { const rec = a.includes('-R'), [ow, ...ps] = a.filter(x => x !== '-R'), [u, g] = (ow || '').split(':'); for (const p of ps) { need(c, p); for (const k of rec ? c.m.fs.under(c.sh.abs(p)) : [c.sh.abs(p)]) { const n = c.m.fs.get(k); if (u) n.o = u; if (g) n.g = g; } } },
  chgrp: (a, c) => CMD.chown([':' + a[0], ...a.slice(1)], c),
  stat(a, c) { const o = opt(a, 'c'); return o._.map(p => { const n = need(c, p); if (o.c) return o.c.replace(/%a/g, n.m).replace(/%n/g, p).replace(/%U/g, n.o).replace(/%G/g, n.g || n.o).replace(/%s/g, size(n)).replace(/%A/g, (n.d ? 'd' : '-') + rwx(n.m)); return `  File: ${p}\n  Size: ${size(n)}\t${n.d ? 'directory' : 'regular file'}\nAccess: (0${n.m.slice(-3)}/${n.d ? 'd' : '-'}${rwx(n.m)})  Uid: ${n.o}  Gid: ${n.g || n.o}`; }).join('\n'); },
  namei(a, c) { const p = c.sh.abs(opt(a)._[0] || '.'), r = ['f: ' + p]; let k = ''; const e = x => { const n = c.m.fs.get(x || '/'); r.push(n ? `${n.d ? 'd' : '-'}${rwx(n.m)} ${pad(n.o, 8)} ${pad(n.g || n.o, 8)} ${x ? base(x) : '/'}` : `                            ${base(x)} - No such file or directory`); return n; }; e(''); for (const x of p.split('/').filter(Boolean)) { k += '/' + x; if (!e(k)) break; } return r.join('\n'); },
  find(a, c) { const ps = []; while (a.length && a[0][0] !== '-') ps.push(a.shift()); let r = (ps.length ? ps : ['.']).flatMap(p => { need(c, p); const b = c.sh.abs(p); return c.m.fs.under(b).map(k => [p === '/' ? k : p + k.slice(b.length), c.m.fs.get(k), k, k.slice(b.length).split('/').length - 1]); }); let act; const g = x => new RegExp('^' + x.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    for (let i = 0; i < a.length; i++) { const f = a[i], v = a[i + 1]; if (f === '-name' || f === '-iname') { const q = g(v); r = r.filter(x => q.test(base(x[2]))); i++; } else if (f === '-type') { r = r.filter(x => (v === 'd') === !!x[1].d); i++; } else if (f === '-maxdepth') { r = r.filter(x => x[3] <= +v); i++; } else if (f === '-mtime') { const n = parseInt(v.replace(/[+-]/, '')); r = r.filter(x => { const d = x[1].age || 0; return v[0] === '+' ? d > n : v[0] === '-' ? d < n : d === n; }); i++; } else if (f === '-size') { const m = /^([+-]?)(\d+)([ckMG]?)$/.exec(v), z = m[2] * ({c: 1, k: 1024, M: 2 ** 20, G: 2 ** 30}[m[3]] || 512); r = r.filter(x => !x[1].d && (m[1] === '-' ? size(x[1]) < z : m[1] === '+' ? size(x[1]) > z : size(x[1]) === z)); i++; } else if (f === '-perm') i++; else if (f === '-xdev' || f === '-print' || f === '-mount') ; else if (f === '-delete') act = 'del'; else if (f === '-exec') { act = a.slice(i + 1).filter(x => x !== ';' && x !== '+' && x !== '\\;'); break; } else return E(`find: unknown predicate \`${f}'`); }
    if (act === 'del') { for (const x of r.reverse()) if (!x[1].d || !c.m.fs.ls(x[2]).length) c.m.fs.rm(x[2]); return; } if (act) { let k = 0; for (const x of r) k = c.sh.call(act.map(y => y === '{}' ? x[0] : y), c.io) || k; return k; } return r.map(x => x[0]).join('\n'); },
  du(a, c) { const o = opt(a, 'd', ['max-depth']), ino = o.inodes, r = []; for (const p of o._.length ? o._ : ['.']) { need(c, p); const b = c.sh.abs(p), md = o.s ? 0 : +(o['max-depth'] ?? o.d ?? 99), all = c.m.fs.under(b), sum = q => { const l = c.m.fs.under(q); return ino ? l.length : l.reduce((s, k) => s + size(c.m.fs.get(k)), 0); }; const ks = all.filter(k => (o.a || c.m.fs.get(k).d || k === b) && (k === b ? 0 : k.slice(b === '/' ? 0 : b.length).split('/').length - 1) <= md); for (const k of ks.reverse()) { const v = sum(k); r.push(`${ino ? v : o.h ? hum(v) : Math.ceil(v / 1024)}\t${p === '/' ? k : p + k.slice(b.length)}`); } } return r.join('\n'); },
  df(a, c) { const o = opt(a), ms = o._.length ? [c.m.mount(c.sh.abs(o._[0]))] : c.m.mnt; const r = ms.map(x => { const d = c.m.df(x); return o.i ? [x.dev, x.ino, d.i, Math.max(0, x.ino - d.i), Math.min(100, Math.ceil(d.i / x.ino * 100)) + '%', x.on] : [x.dev, hum(x.size), hum(Math.min(d.b, x.size)), hum(Math.max(0, x.size - d.b)), Math.min(100, Math.ceil(d.b / x.size * 100)) + '%', x.on]; }); return table([o.i ? ['Filesystem', 'Inodes', 'IUsed', 'IFree', 'IUse%', 'Mounted on'] : ['Filesystem', 'Size', 'Used', 'Avail', 'Use%', 'Mounted on'], ...r], 2); },
  lsof(a, c) { const r = [['COMMAND', 'PID', 'USER', 'FD', 'TYPE', 'SIZE/OFF', 'NLINK', 'NAME']]; const i = a.find(x => /^-i/.test(x)); if (i) { const p = (i + a.join(' ')).match(/:(\d+)/)?.[1]; for (const x of c.m.listen()) if (!p || x.a.endsWith(':' + p)) r.push([x.p, x.pid, 'root', '6u', 'IPv4', '0t0', 'TCP', x.a + ' (LISTEN)']); } else for (const h of c.m.held) r.push([c.m.svc[h.by].proc || h.by, c.m.svc[h.by].pid, 'root', '4w', 'REG', h.sz, '0', h.p + ' (deleted)']); return r.length > 1 ? table(r, 2) : 1; },
  free(a, c) { const [t, u, b] = c.m.ram, h = a.join('').includes('h'), k = x => h ? x >= 1000 ? (x / 1024).toFixed(1) + 'Gi' : x + 'Mi' : a.includes('-m') ? x : x * 1024; return table([['', 'total', 'used', 'free', 'shared', 'buff/cache', 'available'], ['Mem:', k(t), k(u), k(t - u - b), k(12), k(b), k(t - u - 60)], ['Swap:', k(0), k(0), k(0)]], 4); },
  uptime: (a, c) => ` ${c.w.stamp().split(' ')[2]} up 21 days,  4:12,  1 user,  load average: ${c.m.load}`, w: (a, c) => CMD.uptime(a, c),
  ps(a, c) { const r = [...Object.entries(c.m.svc).filter(([, s]) => s.st === 'active' && !s.kern).map(([k, s]) => ['root', s.pid, '0.1', '1.2', s.exec || `/usr/sbin/${s.proc || k}`]), ...c.m.procs.map(p => [p.u || 'root', p.pid, p.cpu || '0.0', p.mem || '0.1', p.cmd])]; if (a.join(' ').includes('%cpu')) r.sort((x, y) => y[2] - x[2]); return table([['USER', 'PID', '%CPU', '%MEM', 'COMMAND'], ['root', 1, '0.0', '0.5', '/sbin/init'], ...r], 2); },
  top(a, c) { return `top - ${CMD.uptime([], c).trim()}\n%Cpu(s): ${c.m.cpuline || ' 2.0 us,  1.0 sy, 96.5 id,  0.3 wa'}\n${table([['PID', 'USER', '%CPU', '%MEM', 'COMMAND'], ...c.m.procs.map(p => [p.pid, p.u || 'root', p.cpu || '0.0', p.mem || '0.1', p.cmd.split(' ')[0]]).sort((x, y) => y[2] - x[2]), ...Object.entries(c.m.svc).filter(([, s]) => s.st === 'active').map(([k, s]) => [s.pid, 'root', '0.1', '1.2', s.proc || k])], 2)}\n(top trên máy mô phỏng chỉ chụp một lần)`; }, htop: (a, c) => CMD.top(a, c),
  kill(a, c) { const sig = a.find(x => x[0] === '-'), ps = a.filter(x => /^\d+$/.test(x)); for (const p of ps) { const i = c.m.procs.findIndex(x => x.pid === +p), s = Object.entries(c.m.svc).find(([, x]) => x.pid === +p && x.st === 'active'); if (i < 0 && !s) return E(`bash: kill: (${p}) - No such process`); if (i >= 0) { const x = c.m.procs[i]; if (x.stub && !/9|KILL/.test(sig || '')) return; c.m.procs.splice(i, 1); x.off?.(c.m, c.w); } else if (s[1].auto) { s[1].pid = c.m.pid += 11; c.m.note(s[0], 'Scheduled restart job, restart counter is at 1.', c.w); } else c.m.stop(s[0], c.w); } }, pkill(a, c) { const n = a.filter(x => x[0] !== '-')[0], x = c.m.procs.filter(p => p.cmd.includes(n)); if (!x.length) return 1; return CMD.kill([...x.map(p => String(p.pid)), '-9'], c); }, pgrep(a, c) { const n = a.filter(x => x[0] !== '-')[0], r = [...c.m.procs.filter(p => p.cmd.includes(n)).map(p => p.pid), ...Object.entries(c.m.svc).filter(([k, s]) => s.st === 'active' && k.includes(n)).map(x => x[1].pid)]; return r.length ? r.join('\n') : 1; },
  nano(a, c) { const f = a.filter(x => x[0] !== '-')[0]; if (!f) return E('nano: hãy ghi tên file, ví dụ: nano /etc/hosts'); const p = c.sh.abs(f), n = c.m.fs.get(p); if (n?.d) return E(`nano: ${f}: Is a directory`); if (!c.m.fs.get(dir(p))) return E(`nano: ${f}: thư mục chứa file này chưa có`); c.w.edit = {m: c.m, p}; }, vi: (a, c) => CMD.nano(a, c), vim: (a, c) => CMD.nano(a, c), edit: (a, c) => CMD.nano(a, c),
  visudo: () => E('visudo: không dùng trong lab này'), apt: (a, c) => c.w.apt?.(a, c) ?? 'Máy mô phỏng đã cài sẵn mọi thứ lab cần, nên không phải cài thêm.', 'apt-get': (a, c) => CMD.apt(a, c),
  bash(a, c) { if (a[0] === '-c') return c.sh.script(a[1] || '', a.slice(2), c.io); const o = {f: {}}; while (a[0]?.[0] === '-') { if (a[0].includes('n')) { const s = text([a[1]], c); try { parse(s); return 0; } catch (e) { return E(`${a[1]}: ${e.message || 'syntax error: unexpected end of file'}`, 2); } } if (a[0].includes('e')) o.f.e = true; if (a[0].includes('x')) o.x = 1; a = a.slice(1); } if (!a[0]) return; const n = need(c, a[0]); return c.sh.script(n.c, a.slice(1), c.io, o); }, sh: (a, c) => CMD.bash(a, c), source(a, c) { return c.sh.run(parse(need(c, a[0]).c), c.io); }, '.': (a, c) => CMD.source(a, c),
  crontab(a, c) { const p = '/var/spool/cron/root'; if (a[0] === '-l') return c.m.fs.read(p) || E('no crontab for root'); if (a[0] === '-e') { if (!c.m.fs.get(p)) c.m.fs.put(p, '# phút giờ ngày tháng thứ  lệnh\n'); c.w.edit = {m: c.m, p}; return; } if (a[0] === '-r') { c.m.fs.rm(p); return; } if (a[0] === '-' || a[0]) c.m.fs.put(p, a[0] === '-' ? c.in : text([a[0]], c)); },
  hostnamectl(a, c) { if (a[0] === 'set-hostname' || (a[0] === 'hostname' && a[1])) { c.m.fs.put('/etc/hostname', a[1] + '\n'); return; } return ` Static hostname: ${c.m.host()}\n      Machine ID: ${(c.m.fs.read('/etc/machine-id') || '').trim() || '(trống)'}\nOperating System: Ubuntu 24.04.1 LTS\n          Kernel: Linux 6.8.0-51-generic`; },
  systemctl(a, c) { const o = opt(a, 'n', ['type', 'state', 'lines']), [v, ...us] = o._, m = c.m, w = c.w; if (v === 'daemon-reload') { m.reload?.(m, w); return; } if (!v || v === 'list-units') { let l = Object.entries(m.svc); if (o.failed || o.state === 'failed') l = l.filter(x => x[1].st === 'failed'); return table([['UNIT', 'LOAD', 'ACTIVE', 'DESCRIPTION'], ...l.map(([k, s]) => [k + '.service', 'loaded', s.st, s.desc])], 2) + `\n\n${l.length} loaded units listed.`; }
    if (!us.length) return E('Too few arguments.'); let code = 0; for (const u0 of us) { const u = svcName(u0), s = m.svc[u]; if (!s) return E(v === 'status' ? `Unit ${u}.service could not be found.` : `Failed to ${v} ${u}.service: Unit ${u}.service not found.`, v === 'status' ? 4 : 5);
      if (v === 'status') { const l = m.log.filter(x => x.u === u).slice(-(o.n || o.lines || 6)); c.out(`${s.st === 'failed' ? '×' : s.st === 'active' ? '●' : '○'} ${u}.service - ${s.desc}\n     Loaded: loaded (/usr/lib/systemd/system/${u}.service; ${s.en ? 'enabled' : 'disabled'})\n     Active: ${s.st === 'failed' ? 'failed (Result: exit-code)' : s.st === 'active' ? 'active (running)' : 'inactive (dead)'} since ${s.since || 'Dec 31 08:15:02'}\n${s.st === 'active' ? `   Main PID: ${s.pid} (${s.proc || u})\n` : ''}${l.length ? '\n' + l.map(x => fmt(x, m)).join('\n') + '\n' : ''}`); if (s.st !== 'active') code = 3; }
      else if (v === 'start' || v === 'restart' || v === 'reload' || v === 'try-restart' || v === 'reload-or-restart') { if (v === 'start' && s.st === 'active') continue; if (v === 'reload' && s.st !== 'active') return E(`${u}.service is not active, cannot reload.`); if (v === 'reload' && s.reload) { const e = s.reload(m, w); if (e) { m.note(u, e, w); return E(`Job for ${u}.service failed.\nSee "systemctl status ${u}.service" and "journalctl -xeu ${u}.service" for details.`); } continue; } if (!m.start(u, w)) return E(`Job for ${u}.service failed because the control process exited with error code.\nSee "systemctl status ${u}.service" and "journalctl -xeu ${u}.service" for details.`); }
      else if (v === 'stop') m.stop(u, w); else if (v === 'kill') { if (s.auto && s.st === 'active') { s.pid = m.pid += 11; m.note(u, 'Scheduled restart job, restart counter is at 1.', w); } else m.stop(u, w); }
      else if (v === 'enable') { if (!s.en) c.err(`Created symlink /etc/systemd/system/multi-user.target.wants/${u}.service → /usr/lib/systemd/system/${u}.service.\n`); s.en = true; if (o.now && s.st !== 'active' && !m.start(u, w)) return E(`Job for ${u}.service failed because the control process exited with error code.`); }
      else if (v === 'disable') { if (s.en) c.err(`Removed "/etc/systemd/system/multi-user.target.wants/${u}.service".\n`); s.en = false; if (o.now) m.stop(u, w); }
      else if (v === 'is-active') { c.out((s.st === 'active' ? 'active' : s.st) + '\n'); if (s.st !== 'active') code = 3; } else if (v === 'is-enabled') { c.out((s.en ? 'enabled' : 'disabled') + '\n'); if (!s.en) code = 1; }
      else if (v === 'cat') c.out(m.fs.read(`/etc/systemd/system/${u}.service`) ?? `# /usr/lib/systemd/system/${u}.service\n[Unit]\nDescription=${s.desc}\n\n[Service]\nExecStart=${s.exec || '/usr/sbin/' + u}\n\n[Install]\nWantedBy=multi-user.target\n`); else return E(`Unknown command verb '${v}'.`); } return code; },
  service: (a, c) => CMD.systemctl([a[1], a[0]], c),
  journalctl(a, c) { const o = opt(a, 'unpgo', ['unit', 'lines', 'since', 'until', 'grep', 'no-pager', 'priority'].filter(x => x !== 'no-pager')), u = o.u || o.unit; let l = c.m.log; if (u) l = l.filter(x => x.u === svcName([].concat(u)[0])); if (o.k) l = l.filter(x => x.u === 'kernel'); const g = o.g || o.grep; if (g) l = l.filter(x => rx(g, 1).test(x.s)); const n = o.n || o.lines; if (n) l = l.slice(-n); if (o.r) l = [...l].reverse(); return l.length ? l.map(x => fmt(x, c.m)).join('\n') : '-- No entries --'; }, dmesg: (a, c) => CMD.journalctl(['-k'], c),
  ss(a, c) { const all = a.join(''); if (c.w.ssAll && !/l/.test(all)) return c.w.ssAll(a, c); const p = /p/.test(all); let l = c.m.listen(); const pt = a.join(' ').match(/sport\s*=\s*:(\d+)/); if (pt) l = l.filter(x => x.a.endsWith(':' + pt[1])); return table([['State', 'Recv-Q', 'Send-Q', 'Local Address:Port', 'Peer Address:Port', ...(p ? ['Process'] : [])], ...l.map(x => ['LISTEN', 0, 511, x.a, '0.0.0.0:*', ...(p ? [`users:(("${x.p}",pid=${x.pid},fd=6))`] : [])])], 2); }, netstat: (a, c) => CMD.ss(a, c),
  ip(a, c) { const o = a.filter(x => !/^-/.test(x)), br = a.some(x => /^-br/.test(x)), nic = c.m.nic || 'ens33'; if (/^r/.test(o[0] || '')) return c.m.routes || `default via ${c.m.gw || c.m.ips[0].replace(/\.\d+\/\d+$/, '.1')} dev ${nic}`; if (br) return `lo      UNKNOWN  127.0.0.1/8\n${pad(nic, 7)} UP       ${c.m.ips.join(' ')}`; return `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536\n    inet 127.0.0.1/8 scope host lo\n2: ${nic}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500\n    link/ether 00:0c:29:4f:8e:1${c.m.name.length}\n${c.m.ips.map((x, i) => `    inet ${x} scope global ${i ? 'secondary ' : ''}${nic}`).join('\n')}`; },
  ping(a, c) { const o = opt(a, 'cWis'), h = o._[0]; if (!h) return E('ping: usage error: Destination address required', 2); const ip = resolve(c.w, c.m, h); if (!ip) return E(`ping: ${h}: Name or service not known`, 2); const n = Math.min(+o.c || 3, 5); let r = c.w.route?.(c.m, ip, 'icmp'); const self = ip.startsWith('127.') || c.m.ips.some(x => x.split('/')[0] === ip), t = Object.values(c.w.ms).find(x => x.up && x.ips.some(y => y.split('/')[0] === ip)); if (!r && !self && (!t || t.noping)) r = 'timeout'; const hd = `PING ${h} (${ip}) 56(84) bytes of data.\n`; if (r === 'net') return E(`ping: connect: Network is unreachable`, 2); if (r === 'host') return {o: hd + Array.from({length: n}, (_, i) => `From ${c.m.ips[0].split('/')[0]} icmp_seq=${i + 1} Destination Host Unreachable`).join('\n') + `\n\n--- ${h} ping statistics ---\n${n} packets transmitted, 0 received, 100% packet loss`, c: 1}; if (r) return {o: hd + `\n--- ${h} ping statistics ---\n${n} packets transmitted, 0 received, 100% packet loss`, c: 1}; return hd + Array.from({length: n}, (_, i) => `64 bytes from ${ip}: icmp_seq=${i + 1} ttl=64 time=0.${41 + i * 3} ms`).join('\n') + `\n\n--- ${h} ping statistics ---\n${n} packets transmitted, ${n} received, 0% packet loss`; },
  nc(a, c) { const o = opt(a, 'w'), [h, p] = o._; if (!p) return E('usage: nc -vz máy cổng'); const r = net(c, h, p); if (r.er === 'dns') return E(`nc: getaddrinfo for host "${h}" port ${p}: Name or service not known`); if (r.er === 'refused') return E(`nc: connect to ${h} (${r.ip}) port ${p} (tcp) failed: Connection refused`); if (r.er) { c.w.t += +(o.w || 60); return E(`nc: connect to ${h} (${r.ip}) port ${p} (tcp) timed out: Operation now in progress`); } c.err(`Connection to ${h} (${r.ip}) ${p} port [tcp/*] succeeded!\n`); }, telnet: (a, c) => CMD.nc(['-vz', ...a], c),
  dig(a, c) { const sh = a.includes('+short'), at = a.find(x => x[0] === '@'), ty = a.find(x => /^(A|CNAME|MX|NS|TXT|SRV|AAAA)$/i.test(x))?.toUpperCase() || 'A', h = a.find(x => !/^[@+-]/.test(x) && !/^(A|CNAME|MX|NS|TXT|SRV|AAAA)$/i.test(x)); if (!h) return E('dig: hãy ghi tên miền, ví dụ: dig example.com'); let d = c.w.dig ? c.w.dig(h, ty, at?.slice(1), c) : c.w.dns[h]; if (typeof d === 'string') d = {ip: d}; if (d?.er) return E(`;; communications error to ${at ? at.slice(1) : '127.0.0.53'}#53: ${d.er}\n;; no servers could be reached`, 9); const v = d && (ty === 'A' ? d.ip : d[ty]); if (sh) return v ? [].concat(v).join('\n') : 0; return `; <<>> DiG 9.18 <<>> ${a.join(' ')}\n;; ->>HEADER<<- opcode: QUERY, status: ${d ? 'NOERROR' : 'NXDOMAIN'}\n\n;; QUESTION SECTION:\n;${h}.\t\tIN\t${ty}\n${v ? `\n;; ANSWER SECTION:\n${[].concat(v).map(x => `${h}.\t${d.ttl || 300}\tIN\t${ty}\t${x}`).join('\n')}\n` : ''}\n;; Query time: ${d?.ms || 14} msec\n;; SERVER: ${at ? at.slice(1) : '127.0.0.53'}#53`; }, nslookup: (a, c) => { const r = CMD.dig(['+short', a[0]], c); return r ? `Server:\t127.0.0.53\n\nName:\t${a[0]}\nAddress: ${r}` : E(`** server can't find ${a[0]}: NXDOMAIN`); }, host: (a, c) => CMD.nslookup(a, c), getent: (a, c) => { const ip = resolve(c.w, c.m, a[1] || ''); return ip ? `${ip}  ${a[1]}` : 2; },
  curl(a, c) { const o = opt(a, 'oHXdwumbAF', ['max-time', 'connect-timeout', 'cacert', 'resolve', 'header', 'request', 'data', 'output', 'write-out', 'retry', 'user']); let u = o._[0]; if (!u) return E('curl: try \'curl --help\' for more information', 2); const m = /^(?:(https?):\/\/)?([^/:?]+)(?::(\d+))?(\/[^]*)?$/.exec(u); if (!m) return E(`curl: (3) URL rejected: Malformed input`, 3); const tls = m[1] === 'https', port = +(m[3] || (tls ? 443 : 80)), H = Object.fromEntries([].concat(o.H || [], o.header || []).map(x => [x.split(':')[0].toLowerCase(), x.slice(x.indexOf(':') + 1).trim()])), q = {tls, host: H.host || m[2], port, path: m[4] || '/', method: o.X || o.request || (o.I ? 'HEAD' : o.d ? 'POST' : 'GET'), h: H, body: o.d, o, from: c.m}; const fail = (n, s) => { if (o.w) c.out(wr({code: 0})); return {e: o.s && !o.S ? '' : `curl: (${n}) ${s}`, c: n}; };
    const wr = r => String(o.w || o['write-out']).replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/%\{(\w+)\}/g, (_, k) => { const t = r.t || {}; return {http_code: String(r.code || 0).padStart(3, '0'), response_code: r.code, time_namelookup: t.dns ?? '0.002', time_connect: t.tcp ?? '0.003', time_appconnect: t.tls ?? (tls ? '0.021' : '0.000'), time_starttransfer: t.first ?? '0.024', time_total: t.total ?? '0.025', remote_ip: r.ip}[k] ?? ''; });
    let r = c.w.http?.(q, c); if (!r) { const n = net(c, m[2], port); if (n.er === 'dns') return fail(6, `Could not resolve host: ${m[2]}`); if (n.er === 'refused') return fail(7, `Failed to connect to ${m[2]} port ${port} after 1 ms: Couldn't connect to server`); if (n.er) { c.w.t += +(o.m || o['max-time'] || o['connect-timeout'] || 130); return fail(28, `Connection timed out after ${(o.m || o['max-time'] || o['connect-timeout'] || 130) * 1000} milliseconds`); } r = n.s.web ? n.s.web(q, n.m, c) : {code: 200, body: `(${n.k} đang lắng nghe nhưng không nói HTTP)`}; if (typeof r === 'string') r = {code: 200, body: r}; r.ip = n.ip; }
    if (r.err) return fail(r.err, r.msg); if ((o.f || o.fail) && r.code >= 400) return fail(22, `The requested URL returned error: ${r.code}`);
    const st = {200: 'OK', 201: 'Created', 204: 'No Content', 301: 'Moved Permanently', 302: 'Found', 304: 'Not Modified', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout'}, hd = `HTTP/1.1 ${r.code} ${st[r.code] || ''}\n${Object.entries({server: 'nginx/1.24.0', 'content-type': 'text/html', ...r.h}).filter(x => x[1]).map(x => x.join(': ')).join('\n')}\n`;
    let out = ''; if (o.v) c.err(`* Connected to ${m[2]} (${r.ip || '10.0.0.1'}) port ${port}\n> ${q.method} ${q.path} HTTP/1.1\n> Host: ${q.host}\n${Object.entries(H).map(x => `> ${x.join(': ')}\n`).join('')}>\n${hd.replace(/^/gm, '< ').replace(/< $/, '')}`); if (o.I) out = hd; else out = (o.i ? hd + '\n' : '') + (r.body ?? ''); if (out && !out.endsWith('\n')) out += '\n'; const f = o.o || o.output; if (f) { if (f !== '/dev/null') c.m.fs.put(c.sh.abs(f), out); } else c.out(out); if (o.w || o['write-out']) c.out(wr(r)); }, wget: (a, c) => CMD.curl(a.filter(x => x[0] !== '-'), c),
  ssh(a, c) { const o = opt(a, 'ipoL'), h = (o._[0] || '').split('@').pop(), x = c.w.ms[h] || Object.values(c.w.ms).find(m => m.ips.some(i => i.split('/')[0] === h)); if (!h) return E('usage: ssh máy'); if (!x || x.nossh || !x.up) return E(x ? `ssh: connect to host ${h} port 22: Connection timed out` : `ssh: Could not resolve hostname ${h}: Name or service not known`, 255); if (x.svc.ssh) { const r = net(c, h, 22); if (r.er) return E(`ssh: connect to host ${h} port 22: Connection ${r.er === 'refused' ? 'refused' : 'timed out'}`, 255); } if (o._.length > 1) { const k = c.sh.m; c.sh.m = x; try { return c.sh.run(parse(o._.slice(1).join(' ')), c.io); } finally { c.sh.m = k; } } c.sh.st.push(c.sh.m); c.sh.m = x; c.out(`Welcome to Ubuntu 24.04.1 LTS\nBạn đang ở máy ${x.host()}. Gõ exit để quay lại.\n`); },
  sha256sum: (a, c) => { if (a[0] === '-c') { const bad = lines(need(c, a[1]).c).map(l => l.split(/\s+/)).filter(([h, f]) => hash(c.m.fs.read(c.sh.abs(f)) ?? '\0') !== h); return bad.length ? E(`${bad[0][1]}: FAILED`) : lines(need(c, a[1]).c).map(l => l.split(/\s+/)[1] + ': OK').join('\n'); } return a.map(p => `${hash(need(c, p).c)}  ${p}`).join('\n'); }, md5sum: (a, c) => CMD.sha256sum(a, c),
  flock(a, c) { const i = a.findIndex(x => x.startsWith('/') || !x.startsWith('-')); return a.length > i + 1 ? c.sh.call(a.slice(i + 1), c.io) : 0; }, umask(a, c) { c.sh.um = a[0]; }, mktemp: (a, c) => { const p = '/tmp/tmp.' + (c.w.t % 1e6).toString(36); a[0] === '-d' ? c.m.fs.mk(p) : c.m.fs.put(p, ''); return p; }, ln: () => 0, logger: (a, c) => { c.m.note('logger', a.filter(x => x[0] !== '-').join(' '), c.w); }, timeout: (a, c) => c.sh.call(a.slice(1), c.io), nohup: (a, c) => c.sh.call(a, c.io), time: (a, c) => { const r = c.sh.call(a, c.io); c.err(`\nreal\t0m${c.w.lastT || '0.021'}s\n`); return r; }, watch: (a, c) => { const o = opt(a, 'n'); return c.sh.run(parse(o._.join(' ')), c.io); },
};
const fmt = (x, m) => `${x.t} ${m.host()} ${x.by || x.u}[${x.p}]: ${x.s}`;
const hash = s => { let a = 0x811c9dc5, o = ''; for (let k = 0; k < 8; k++) { for (const ch of s + k) a = Math.imul(a ^ ch.codePointAt(0), 16777619) >>> 0; o += a.toString(16).padStart(8, '0'); } return o; };

/* ---------- Dựng một lab ---------- */
function world(lab) {
  const w = {ms: {}, dns: {}, cmds: {}, v: {}, hist: [], seen: '', t: 0, steps: 0, done: new Set(), t0: 19 * 3600 + 120};
  w.stamp = () => { const s = w.t0 + Math.floor(w.t), p = x => String(Math.floor(x)).padStart(2, '0'); return `Dec 31 ${p(s / 3600 % 24)}:${p(s / 60 % 60)}:${p(s % 60)}`; };
  w.saw = r => r.test(w.seen); w.did = r => w.hist.some(x => r.test(x)); w.add = (n, o) => w.ms[n] = new M(n, o);
  w.file = (p, m) => (m ? w.ms[m] : Object.values(w.ms)[0]).fs.read(p) ?? '';
  lab.make(w); w.sh = new Sh(w, Object.values(w.ms)[0]); if (w.mode) w.sh.mode = w.mode;
  w.quiet = src => { const k = [w.seen, w.hist.length, w.t]; const r = w.sh.exec(src); w.seen = k[0]; w.hist.length = k[1]; w.t = k[2]; return r.o.map(x => x[1]).join(''); };
  w.check = () => { const n = []; lab.tasks.forEach((t, i) => { if (!w.done.has(i)) { let ok = false; try { ok = !!t.ok(w); } catch {} if (ok) { w.done.add(i); n.push(i); } } }); return n; };
  w.save = (e, s) => { e.m.fs.put(e.p, s); w.t += 5; w.hist.push('nano ' + e.p); w.saved?.(e.p, s, e.m); };
  return w;
}
return {world, M, E, opt, table, pad, lines, inNet, ipn, isIp, connect, resolve, parse, hum, CMD, Thoat};
})();
const LABS = [];
if (typeof module !== 'undefined') module.exports = {May, LABS};
