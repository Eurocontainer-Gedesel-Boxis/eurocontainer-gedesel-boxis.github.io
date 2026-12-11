/* Decoración de Navidad: nieve suave, luces bajo la cabecera y felicitación en la portada.
   Se apaga sola a partir del 9 de enero de 2027 (hora de Madrid); después este archivo no hace nada.
   Para verla o quitarla a mano en una prueba: ?navidad=1 o ?navidad=0 */
(() => {
  'use strict';
  const END = Date.UTC(2027, 0, 8, 23, 0, 0);             // 9/1/2027 00:00 en Madrid (UTC+1)
  const force = /[?&]navidad=(0|1)\b/.exec(location.search);
  if (force ? force[1] === '0' : Date.now() >= END) return;

  const EN = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('navidad');

  /* ---------- Estilos ---------- */
  const css = `
@font-face{font-family:'XmasScript';src:url(/assets/fonts/great-vibes.woff2) format('woff2');font-display:swap}
.xmas-lights{position:absolute;left:0;right:0;top:100%;height:18px;pointer-events:none;overflow:hidden;z-index:1}
.xmas-lights::before{content:"";position:absolute;left:0;right:0;top:-4px;height:14px;
  background:radial-gradient(ellipse 24px 9px at 50% 0,transparent 8px,rgba(28,40,48,.95) 8.5px,rgba(28,40,48,.95) 9.6px,transparent 10.2px) 0 0/48px 14px repeat-x}
.xmas-bulb{position:absolute;top:3px;width:6px;height:9px;margin-left:-3px;border-radius:45% 45% 50% 50%/40% 40% 60% 60%;background:var(--c);
  box-shadow:0 0 6px 1px var(--c),0 0 14px 2px color-mix(in srgb,var(--c) 45%,transparent);animation:xmasTw var(--d) ease-in-out var(--o) infinite alternate}
.xmas-bulb::before{content:"";position:absolute;left:1px;top:-3px;width:4px;height:3px;border-radius:1px;background:#3a4650}
@keyframes xmasTw{0%{opacity:1;filter:brightness(1.15)}55%{opacity:.85}100%{opacity:.35;filter:brightness(.7)}}
.xmas-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:55}
.xmas-greet{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:0 0 12px}
.xmas-greet .xg-t{font:400 clamp(30px,3.2vw,40px)/1 'XmasScript',cursive;background:linear-gradient(180deg,#fff1c4 0%,#f6d27a 48%,#d89d2e 100%);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#f6d27a;filter:drop-shadow(0 0 10px rgba(246,210,122,.28));padding:.08em .1em .12em 0}
.xmas-greet .xg-s{font-size:11px;font-weight:600;letter-spacing:.24em;text-transform:uppercase;color:var(--ink-2)}
.xmas-greet .xg-s b{color:#f6d27a;font-weight:700}
.xmas-lights--foot{top:0}
html.navidad .btn,html.navidad .ctl{position:relative}
html.navidad .btn::before,html.navidad .ctl::before,html.navidad .company::before,html.navidad .person::before{content:"";position:absolute;z-index:3;pointer-events:none;
  left:7px;right:7px;top:-6px;height:10px;border-radius:7px 7px 3px 3px;
  background:radial-gradient(circle at 6px 6px,#f7fbff 5px,transparent 5.6px) 0 0/13px 10px repeat-x,linear-gradient(#f7fbff,#e2ecf5) 0 5px/100% 5px no-repeat;
  filter:drop-shadow(0 1px 1px rgba(0,0,0,.3))}
html.navidad .company::before,html.navidad .person::before{left:16px;right:16px;top:-9px;height:13px;
  background:radial-gradient(circle at 9px 8px,#f7fbff 7.5px,transparent 8.2px) 0 0/19px 13px repeat-x,linear-gradient(#f7fbff,#e2ecf5) 0 7px/100% 6px no-repeat}
html.navidad .viewer-tab::after{background:repeating-linear-gradient(-45deg,#e0373d 0 7px,#fff 7px 14px)}
html.navidad .act:hover,html.navidad .text-link:hover{border-image:repeating-linear-gradient(-45deg,#e0373d 0 6px,#fff 6px 12px) 1}
@media (prefers-reduced-motion:reduce){.xmas-bulb{animation:none}}
@media print{.xmas-lights,.xmas-snow{display:none}}`;
  const style = document.createElement('style');
  style.id = 'navidad-css';
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- Felicitación en la portada ---------- */
  const heroCopy = document.querySelector('.hero-copy');
  if (heroCopy) {
    const p = document.createElement('p');
    p.className = 'xmas-greet';
    p.innerHTML = EN
      ? '<span class="xg-t">Happy Holidays!</span><span class="xg-s">and a prosperous <b>2027</b></span>'
      : '<span class="xg-t">¡Felices Fiestas!</span><span class="xg-s">y próspero <b>2027</b></span>';
    heroCopy.insertBefore(p, heroCopy.firstElementChild);
  }

  /* ---------- Luces de colores bajo la cabecera y en el pie ---------- */
  const COLORS = ['#ff4d4d', '#ffd34d', '#3ee07a', '#4fb7ff', '#ff8ad8'];
  const strips = [];
  const addStrip = (host, extra) => {
    if (!host) return;
    const s = document.createElement('div');
    s.className = 'xmas-lights' + (extra ? ' ' + extra : '');
    s.setAttribute('aria-hidden', 'true');
    host.appendChild(s);
    strips.push([host, s]);
  };
  addStrip(document.querySelector('.site-header'));
  addStrip(document.querySelector('.site-footer'), 'xmas-lights--foot');
  const build = () => strips.forEach(([host, s], k) => {
    const n = Math.ceil(host.clientWidth / 48) + 1;
    let html = '';
    for (let i = 0; i < n; i++) {
      const d = (1.4 + ((i * 37 + k * 11) % 17) / 10).toFixed(2), o = (-((i * 53 + k * 7) % 29) / 10).toFixed(2);
      html += `<span class="xmas-bulb" style="left:${24 + i * 48}px;--c:${COLORS[(i + k * 2) % COLORS.length]};--d:${d}s;--o:${o}s"></span>`;
    }
    s.innerHTML = html;
  });
  build();
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 200); });

  /* ---------- Nieve suave (sin nieve si el sistema pide reducir el movimiento) ---------- */
  if (reduceMotion) return;
  const cv = document.createElement('canvas');
  cv.className = 'xmas-snow';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, flakes = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const make = (y) => ({ x: rnd(0, W), y: y == null ? rnd(-H, 0) : y, r: rnd(0.7, 2.3), v: rnd(16, 46), a: rnd(0.35, 0.85), s: rnd(6, 22), p: rnd(0, Math.PI * 2), w: rnd(0.3, 0.9) });
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.round(Math.min(70, Math.max(24, (W * H) / 20000)));
    while (flakes.length < target) flakes.push(make(rnd(0, H)));
    flakes.length = target;
  };
  resize();
  window.addEventListener('resize', resize);
  let last = performance.now(), raf = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.y += f.v * dt; f.p += f.w * dt;
      const x = f.x + Math.sin(f.p) * f.s;
      if (f.y - f.r > H) Object.assign(f, make(-8));
      ctx.globalAlpha = f.a;
      ctx.fillStyle = '#f2f7ff';
      ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
})();
