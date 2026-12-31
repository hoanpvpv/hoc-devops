// Hình vẽ: sáu căn nhà (mỗi ô cửa sổ là một bài, học xong thì sáng đèn) và hai nhân vật.
const HINH = (() => {
  const K = '#12343b', D = '#e8412b', X = '#8ecdf0', T = '#fff', B = '#dbe7ea', V = '#ffd84d', G = '#1f7a8c';
  const w = (x, y, a = 26, b = 24) => `<g class="win"><rect x="${x}" y="${y}" width="${a}" height="${b}" rx="2"/><path d="M${x + a / 2} ${y}v${b}M${x} ${y + b / 2}h${a}"/></g>`;
  const rider = (x, c) => `<circle cx="${x}" cy="176" r="10" fill="#f3c9a0"/><path d="M${x - 10} 174a10 10 0 0 1 20 0z" fill="#2b1d16"/><path d="M${x - 13} 230v-28a13 13 0 0 1 26 0v28z" fill="${c}"/>`;
  const nha = [
    // quán nhỏ
    `<path fill="${T}" d="M22 72h146v158H22z"/><path fill="${B}" d="M146 72h22v158h-22z"/><path fill="${K}" d="M14 62h162v12H14z"/><rect x="48" y="28" width="96" height="30" rx="4" fill="${D}"/><path stroke="${K}" stroke-width="4" d="M62 58v6M130 58v6"/><text x="96" y="49" fill="${T}">Quán cơm</text>
     <path fill="${K}" d="M80 164h36v66H80z"/><circle cx="108" cy="198" r="2.5" fill="${V}"/>${w(38, 86)}${w(120, 86)}${w(30, 172, 38, 30)}${w(126, 172, 34, 30)}
     ${[0, 1, 2, 3, 4, 5].map(i => `<path fill="${i % 2 ? T : D}" stroke="${K}" stroke-width="1.5" d="M${16 + i * 26.5} 124h26.5v22a13.2 13.2 0 0 1-26.5 0z"/>`).join('')}`,
    // con phố
    `<path fill="${X}" d="M12 58h68v172H12z"/><path fill="#6fb5da" d="M66 58h14v172H66z"/><path fill="${K}" d="M8 50h76v10H8z"/><path fill="${T}" d="M114 92h74v138h-74z"/><path fill="${B}" d="M174 92h14v138h-14z"/><path fill="${D}" d="M108 92l43-30 43 30z"/>
     ${w(26, 74, 30)}${w(26, 112, 30)}${w(26, 150, 30)}${w(130, 106, 32)}${w(130, 146, 32)}<path fill="${K}" d="M28 192h26v38H28zM132 186h28v44h-28z"/>
     <path fill="none" stroke="${K}" stroke-width="2" d="M0 40Q50 62 97 34Q150 66 200 40M0 50Q50 72 97 44Q150 76 200 50"/><path stroke="${K}" stroke-width="6" d="M97 22v208"/><path stroke="${K}" stroke-width="4" d="M82 36h30M84 46h26"/>
     <circle cx="112" cy="220" r="10" fill="${K}"/><circle cx="160" cy="220" r="10" fill="${K}"/><circle cx="112" cy="220" r="4" fill="${T}"/><circle cx="160" cy="220" r="4" fill="${T}"/><path fill="${D}" d="M104 196l8-14h6l4 22h16q2-12 26-10l6 14q-10-6-18 8h-30q-4-14-18-14z"/>`,
    // hai người gác
    `<path fill="${T}" d="M18 60h164v170H18z"/><path fill="${B}" d="M160 60h22v170h-22z"/><path fill="${D}" d="M10 46h180v16H10z"/><path fill="${K}" d="M66 120h68v110H66z"/><path stroke="${T}" stroke-width="2" d="M100 120v110"/>${w(32, 78, 30)}${w(85, 78, 30)}${w(138, 78, 30)}
     ${rider(44, G)}${rider(156, D)}<path stroke="${K}" stroke-width="5" d="M56 196h88"/><rect x="58" y="182" width="84" height="28" rx="4" fill="${V}" stroke="${K}" stroke-width="3"/><text x="100" y="201" fill="${K}">Đón khách</text>`,
    // lên mây
    `<path stroke="${K}" stroke-width="3" d="M88 200v30M112 200v30M88 210h24M88 220h24"/><path fill="${G}" d="M56 42h88v140H56z"/><path fill="#17606e" d="M126 42h18v140h-18z"/><path fill="${K}" d="M50 34h100v10H50z"/><path stroke="${K}" stroke-width="4" d="M100 34V12"/><path fill="${D}" d="M100 10l26 8-26 8z"/>
     ${w(66, 50, 24)}${w(98, 50, 24)}${w(66, 80, 24)}${w(98, 80, 24)}${w(82, 110, 24)}
     <path fill="${T}" d="M30 206a22 22 0 0 1 4-43 30 30 0 0 1 50-10 30 30 0 0 1 48 2 26 26 0 0 1 40 14 19 19 0 0 1-2 37z"/><path fill="${B}" d="M30 206a22 22 0 0 1-18-14q80 14 176-8a19 19 0 0 1-18 22z"/>`,
    // tháp chuông
    `<path fill="${D}" d="M58 82h84v148H58z"/><path fill="#c43320" d="M124 82h18v148h-18z"/><path fill="${K}" d="M50 74h100v10H50zM66 74V44h68v30zM56 46l44-32 44 32z"/><path fill="${V}" d="M86 68q4-2 4-10a10 10 0 0 1 20 0q0 8 4 10z"/><circle cx="100" cy="71" r="3.5" fill="${V}"/>
     <circle cx="96" cy="112" r="21" fill="${T}" stroke="${K}" stroke-width="4"/><path fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round" d="M96 100v12l9 6"/>${w(66, 146, 26)}${w(98, 146, 26)}${w(82, 182, 28)}<path fill="${X}" d="M10 176h48v54H10zM142 190h46v40h-46z"/><path fill="${K}" d="M6 168h52v9H6zM142 182h50v9h-50zM26 196h18v34H26z"/>`,
    // nhiều quán giống nhau
    [[8, 142, T], [104, 142, X], [56, 52, T]].map(([x, y, c], i) => `<path fill="${c}" d="M${x} ${y}h88v88h-88z"/><path fill="${B}" d="M${x + 76} ${y}h12v88h-12z"/><path fill="${K}" d="M${x - 3} ${y - 4}h94v8h-94z"/>${[0, 1, 2, 3].map(j => `<path fill="${j % 2 ? T : D}" stroke="${K}" stroke-width="1.5" d="M${x + j * 22} ${y + 6}h22v13a11 11 0 0 1-22 0z"/>`).join('')}${i < 2 ? w(x + 10, y + 42, 30, 28) : `<text x="${x + 42}" y="${y + 66}" style="font-size:24px" fill="${K}">+1</text>`}${i < 2 ? `<path fill="${K}" d="M${x + 50} ${y + 40}h22v48h-22z"/>` : ''}`).join('')
  ];
  const mat = {
    m: `<circle cx="32" cy="32" r="32" fill="${X}"/><path fill="${D}" d="M10 64q2-18 22-18t22 18z"/><path fill="#f3c9a0" d="M26 40h12v9a6 6 0 0 1-12 0z"/><circle cx="32" cy="29" r="14" fill="#f8d5b0"/><path fill="#2b1d16" d="M17 28q-1-15 15-16 17 0 15 16-3-8-10-9-10 3-17 0-2 4-3 9z"/><path fill="none" stroke="${K}" stroke-width="2" d="M21 30a5 5 0 1 0 10 0 5 5 0 1 0-10 0M33 30a5 5 0 1 0 10 0 5 5 0 1 0-10 0M31 30h2M28 38q4 3 8 0"/>`,
    t: `<circle cx="32" cy="32" r="32" fill="${V}"/><circle cx="32" cy="9" r="7" fill="#2b1d16"/><path fill="${G}" d="M10 64q2-18 22-18t22 18z"/><path fill="#2b1d16" d="M15 40q-3-27 17-28 20 1 17 28z"/><path fill="#f3c9a0" d="M26 40h12v9a6 6 0 0 1-12 0z"/><circle cx="32" cy="30" r="13" fill="#f8d5b0"/><path fill="#2b1d16" d="M19 28q3-12 13-12t13 12q-8-1-12-7-5 6-14 7z"/><circle cx="27" cy="31" r="1.7" fill="${K}"/><circle cx="37" cy="31" r="1.7" fill="${K}"/><path fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round" d="M28 36.5q4 4 8 0"/>`
  };
  return {
    nha: (i, sang) => { let n = 0; return `<svg viewBox="0 0 200 230" aria-hidden="true">${nha[i].replace(/class="win"/g, () => `class="win${sang[n++] ? ' lit' : ''}"`)}</svg>`; },
    mat: k => `<svg class="mat" viewBox="0 0 64 64" aria-hidden="true">${mat[k]}</svg>`,
    ten: {m: 'Minh', t: 'Chị Thảo'}
  };
})();
