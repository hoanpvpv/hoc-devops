// Trình phát clip: hình dựng bằng HTML, chạy theo thời gian của file mp3 lời giảng.
// clips.json: {id: {d: giây, s: [{t: tiêu đề, v: [[kiểu, chữ]], c: [{w: người nói m|t, s: lời, n: số mục hiện, at: giây}]}]}}
const Clip = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  let audio = null, ctl = null;
  const stop = () => { ctl?.abort(); ctl = null; if (audio) { audio.pause(); if (audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src); audio.removeAttribute('src'); audio = null; } };
  function visual(v, n, from) {
    let h = '', i = 0;
    const cls = k => k >= from ? ` class="new" style="--i:${k - from}"` : '';
    while (i < n) {
      const k = v[i][0];
      if (k === '~') { h += '<ol class="cf">'; while (i < n && v[i][0] === '~') { h += `<li${cls(i)}><span>${esc(v[i][1])}</span></li>`; i++; } h += '</ol>'; }
      else if (k === '$' || k === '>') { h += '<div class="ctm">'; while (i < n && '$>'.includes(v[i][0])) { h += `<div${cls(i)}>${v[i][0] === '$' ? '<b>$</b> ' : '<i></i>'}${esc(v[i][1])}</div>`; i++; } h += '</div>'; }
      else if (k === '=') { h += '<dl class="ceq">'; while (i < n && v[i][0] === '=') { const [a, b] = v[i][1].split(' | '); h += `<div${cls(i)}><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`; i++; } h += '</dl>'; }
      else if (k === '-') { h += '<ul>'; while (i < n && v[i][0] === '-') { h += `<li${cls(i)}>${esc(v[i][1])}</li>`; i++; } h += '</ul>'; }
      else { h += `<p${cls(i).replace('"new"', '"cw new"') || ' class="cw"'}>${esc(v[i][1])}</p>`; i++; }
    }
    return h;
  }
  const html = c => `<section class="clip" aria-label="Clip trò chuyện"><div class="stage"><h3></h3><div class="cv"></div><button class="bigplay" type="button">Xem clip ${mmss(c.d)}</button></div>
    <div class="noi2">${HINH.mat('m')}<p class="cap"></p>${HINH.mat('t')}</div><div class="ctl"><button type="button" data-c="play" class="go">Phát</button><button type="button" data-c="prev" aria-label="Đoạn trước">Trước</button><button type="button" data-c="next" aria-label="Đoạn sau">Sau</button>
    <input type="range" id="cseek" min="0" max="${c.d}" step="0.1" value="0" aria-label="Vị trí trong clip"><span class="tm">0:00 / ${mmss(c.d)}</span>
    <select id="cspd" aria-label="Tốc độ">${[0.8, 1, 1.2, 1.5].map(x => `<option value="${x}" ${x === 1 ? 'selected' : ''}>${String(x).replace('.', ',')}x</option>`).join('')}</select><button type="button" data-c="full">Phóng to</button></div>
    <details><summary>Đọc lời thoại thay vì nghe</summary><div>${c.s.map(s => `<p><button type="button" class="jump" data-at="${s.c[0].at}">${mmss(s.c[0].at)} ${esc(s.t)}</button><br>${s.c.map(x => `<b>${HINH.ten[x.w]}:</b> ${esc(x.s)}`).join('<br>')}</p>`).join('')}</div></details></section>`;
  function mount(box, id, c, onEnd) {
    stop(); box.innerHTML = html(c); ctl = new AbortController();
    const q = s => box.querySelector(s), a = audio = new Audio(), url = `clip/${id}.mp3?v=3`, my = ctl;
    a.preload = 'none';
    const cues = c.s.flatMap((s, si) => s.c.map((x, k) => ({...x, si, from: k ? s.c[k - 1].n : 0})));
    let cur = -1, want = 0;
    const show = t => {
      let i = cues.length - 1; while (i > 0 && cues[i].at > t + 0.05) i--;
      q('#cseek').value = t; q('.tm').textContent = `${mmss(t)} / ${mmss(c.d)}`;
      if (i === cur) return; cur = i; const u = cues[i], s = c.s[u.si];
      q('.stage h3').textContent = s.t; q('.cv').innerHTML = visual(s.v, u.n, u.from); q('.cap').innerHTML = `<b>${HINH.ten[u.w]}</b>${esc(u.s)}`; box.querySelectorAll('.noi2 .mat').forEach((m, k) => m.classList.toggle('on', (k ? 't' : 'm') === u.w));
      const cv = q('.cv'); cv.scrollTop = cv.scrollHeight;
    };
    const now = () => a.src && a.readyState ? a.currentTime : want;
    const seek = t => { want = Math.max(0, Math.min(t, c.d - 0.1)); if (a.readyState) a.currentTime = want; show(want); };
    const label = () => { q('[data-c=play]').textContent = a.paused ? 'Phát' : 'Dừng'; if (!a.paused) q('.bigplay').hidden = true; };
    const play = async () => {
      if (!a.src) a.src = url;
      try { await a.play(); } catch (e) { if (e.name !== 'AbortError' && audio === a) q('.cap').textContent = 'Không phát được âm thanh. Bạn vẫn đọc được lời thoại ở bên dưới.'; }
    };
    a.onloadedmetadata = () => { if (want > 0.2) a.currentTime = want; a.playbackRate = +q('#cspd').value; };
    a.ontimeupdate = () => show(a.currentTime); a.onplay = a.onpause = label;
    a.onended = () => { want = 0; q('.bigplay').hidden = false; q('.bigplay').textContent = 'Xem lại'; label(); onEnd(); };
    // tải trước cả file để tua được ở mọi máy chủ
    fetch(url, {signal: my.signal}).then(r => r.ok ? r.blob() : null).then(b => { if (b && audio === a && !a.src) a.src = URL.createObjectURL(b); }).catch(() => {});
    const scene = d => { const si = cues[Math.max(cur, 0)].si, start = c.s[si].c[0].at, t = now(); const to = d > 0 ? si + 1 : t - start > 3 ? si : si - 1; if (to < c.s.length) seek(c.s[Math.max(0, to)].c[0].at); };
    q('.bigplay').onclick = () => { q('.clip').scrollIntoView({block: 'start'}); play(); };
    q('.ctl').onclick = e => { const k = e.target.dataset.c; if (k === 'play') a.paused ? play() : a.pause(); if (k === 'prev') scene(-1); if (k === 'next') scene(1);
      if (k === 'full') { const el = q('.clip'); (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.())?.catch?.(() => {}); } };
    if (!document.fullscreenEnabled) q('[data-c=full]').hidden = true;
    q('#cseek').oninput = e => seek(+e.target.value);
    q('#cspd').onchange = e => { a.playbackRate = +e.target.value; };
    box.querySelectorAll('.jump').forEach(b => b.onclick = () => { seek(+b.dataset.at); play(); q('.stage').scrollIntoView({block: 'center'}); });
    show(0);
  }
  return {mount, stop, mmss};
})();
