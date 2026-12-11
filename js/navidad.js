/* Decoración de Navidad: luces arriba y abajo, nieve con copos y destellos, franja roja y blanca
   en tarjetas, paneles y botones, estrellas y felicitación en la portada.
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

  /* ---------- Dibujos: copo de nieve de seis brazos y estrella de cuatro puntas ---------- */
  const flakeSVG = (stroke, sw, op = 1) => {
    const arm = '<path d="M50 50V6M50 31l-9-9M50 31l9-9M50 18l-6.5-6.5M50 18l6.5-6.5M50 42l-4.5-3.5M50 42l4.5-3.5"/>';
    let g = '';
    for (let i = 0; i < 6; i++) g += `<g transform="rotate(${i * 60} 50 50)">${arm}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${g}<path d="M50 45.5l3.9 2.25v4.5L50 54.5l-3.9-2.25v-4.5z"/></svg>`;
  };
  const uri = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const FLAKE_BG = uri(flakeSVG('#d6ecf6', 2.2, 0.12));
  const STAR = 'M0-50C3-14 14-3 50 0C14 3 3 14 0 50C-3 14-14 3-50 0C-14-3-3-14 0-50Z';
  const sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sprite.setAttribute('aria-hidden', 'true');
  sprite.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  sprite.innerHTML = `<symbol id="xd-star" viewBox="-50 -50 100 100"><path d="${STAR}"/></symbol>`;
  document.body.appendChild(sprite);
  const sparkHTML = '<svg viewBox="0 0 60 40" focusable="false"><use href="#xd-star" class="s1" x="2" y="8" width="26" height="26"/><use href="#xd-star" class="s2" x="30" y="1" width="15" height="15"/><use href="#xd-star" class="s3" x="42" y="22" width="11" height="11"/></svg>';

  /* ---------- Estilos ---------- */
  const card = 'linear-gradient(155deg,rgba(25,46,60,.92),rgba(11,25,35,.94))';
  const css = `
@font-face{font-family:'XmasScript';src:url(/assets/fonts/great-vibes.woff2) format('woff2');font-display:swap}
html.navidad{--x-red:#d42a3c;--x-white:#f7fafc;--x-gold:#f6d27a;
  --x-candy:repeating-linear-gradient(-45deg,#d42a3c 0 6px,#f7fafc 6px 12px);
  --x-candy-soft:repeating-linear-gradient(-45deg,rgba(212,42,60,.62) 0 5px,rgba(247,250,252,.3) 5px 10px)}

/* Luces de colores bajo la cabecera y sobre el pie */
.xmas-lights{position:absolute;left:0;right:0;top:100%;height:18px;pointer-events:none;overflow:hidden;z-index:1}
.xmas-lights--foot{top:0}
.xmas-lights::before{content:"";position:absolute;left:0;right:0;top:-4px;height:14px;
  background:radial-gradient(ellipse 24px 9px at 50% 0,transparent 8px,rgba(28,40,48,.95) 8.5px,rgba(28,40,48,.95) 9.6px,transparent 10.2px) 0 0/48px 14px repeat-x}
.xmas-bulb{position:absolute;top:3px;width:6px;height:9px;margin-left:-3px;border-radius:45% 45% 50% 50%/40% 40% 60% 60%;background:var(--c);
  box-shadow:0 0 6px 1px var(--c),0 0 14px 2px color-mix(in srgb,var(--c) 45%,transparent);animation:xmasTw var(--d) ease-in-out var(--o) infinite alternate}
.xmas-bulb::before{content:"";position:absolute;left:1px;top:-3px;width:4px;height:3px;border-radius:1px;background:#3a4650}
@keyframes xmasTw{0%{opacity:1;filter:brightness(1.15)}55%{opacity:.85}100%{opacity:.35;filter:brightness(.7)}}
.xmas-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:55}

/* Felicitación: rótulo dorado con un brillo que recorre las letras, frase con energía y vaivén flotante */
.xmas-greet{position:relative;width:max-content;max-width:100%;margin:0 0 26px;animation:xgFloat 6.5s ease-in-out infinite}
@keyframes xgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
.xmas-greet .xg-row{display:flex;align-items:flex-start;gap:4px}
.xmas-greet .xg-t{margin:0;font:400 clamp(46px,4.6vw,66px)/1.05 'XmasScript',cursive;letter-spacing:.005em;padding:.06em .14em .16em 0;
  background:linear-gradient(100deg,#b9801f 0%,#f2c868 18%,#fff7dc 30%,#f6d27a 40%,#d39a2c 58%,#f6d27a 76%,#fff1c4 86%,#c98d26 100%) 0 0/260% 100%;
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#f6d27a;
  filter:drop-shadow(0 2px 0 rgba(90,52,8,.55)) drop-shadow(0 0 16px rgba(246,210,122,.32));animation:xgShine 6s linear infinite}
@keyframes xgShine{from{background-position:110% 0}to{background-position:-150% 0}}
.xmas-greet .xg-row .xd-spark{position:relative;top:auto;right:auto;flex:none;width:54px;height:36px;margin:4px 0 0 -6px}
.xmas-greet .xg-s{display:flex;align-items:center;gap:12px;margin:2px 0 0;font:600 clamp(16px,1.3vw,19px)/1.35 var(--font-head);letter-spacing:-.005em;color:#e9f5f9}
.xmas-greet .xg-s b{font-weight:800;color:var(--x-gold);text-shadow:0 0 12px rgba(246,210,122,.45)}
.xg-bolt{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:50%;
  background:radial-gradient(circle at 50% 40%,rgba(246,210,122,.24),rgba(246,210,122,.04) 70%);animation:xgPulse 2.6s ease-in-out infinite}
.xg-bolt svg{width:17px;height:17px;fill:#ffe08a;filter:drop-shadow(0 0 4px rgba(255,214,110,.9))}
@keyframes xgPulse{0%,100%{box-shadow:inset 0 0 0 1.5px rgba(246,210,122,.7),0 0 9px rgba(246,210,122,.28)}50%{box-shadow:inset 0 0 0 1.5px rgba(255,232,160,1),0 0 22px rgba(246,210,122,.65)}}

/* Estrellas que titilan */
.xd-spark{position:absolute;z-index:3;top:-17px;right:18px;width:60px;height:40px;pointer-events:none;filter:drop-shadow(0 0 5px rgba(246,210,122,.75))}
.xd-spark svg{display:block;width:100%;height:100%;overflow:visible;fill:var(--x-gold)}
.xd-spark use{transform-box:fill-box;transform-origin:center;animation:xdTw 2.8s ease-in-out infinite}
.xd-spark .s2{fill:#fff7dd;animation-delay:-.9s;animation-duration:2.2s}
.xd-spark .s3{animation-delay:-1.7s;animation-duration:3.3s}
@keyframes xdTw{0%,100%{opacity:1;transform:scale(1) rotate(0)}50%{opacity:.35;transform:scale(.55) rotate(25deg)}}
.btn .xd-spark{top:-17px;right:-14px;width:42px;height:28px}

/* Franja roja y blanca arriba de cada tarjeta y copo de nieve de fondo */
html.navidad .company,html.navidad .person{border-top-color:transparent;isolation:isolate;
  background:${FLAKE_BG} no-repeat right -40px bottom -44px/200px 200px,${card}}
html.navidad .company::before,html.navidad .person::before{content:"";position:absolute;z-index:2;left:-1px;right:-1px;top:-3px;height:5px;pointer-events:none;
  border-radius:var(--r) var(--r) 0 0;background:var(--x-candy);box-shadow:0 2px 12px rgba(212,42,60,.3)}
html.navidad .viewer{position:relative}
.xd-band{position:absolute;z-index:4;left:0;right:0;top:0;height:4px;background:var(--x-candy);pointer-events:none}
html.navidad .sede-group{background:var(--x-candy) left top/100% 3px no-repeat,${FLAKE_BG} no-repeat right -26px top -30px/130px 130px,rgba(220,238,245,.025)}
html.navidad .viewer-info{background:${FLAKE_BG} no-repeat right -22px center/120px 120px}

/* Botones con borde de bastón de caramelo (suave en reposo, intenso al pasar o activo) */
.xd-ring{position:relative}
.xd-ring::before{content:"";position:absolute;inset:-1px;padding:2px;border-radius:inherit;pointer-events:none;background:var(--x-candy-soft);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
html.navidad .ctl,html.navidad .viewer-chips button,html.navidad .sedes-more summary,html.navidad .vs-btn{border-color:transparent}
html.navidad .ctl:hover::before,html.navidad .viewer-chips button:hover::before,html.navidad .viewer-chips button[aria-pressed="true"]::before,
html.navidad .sedes-more summary:hover::before,html.navidad .sedes-more[open] summary::before,html.navidad .vs-btn[aria-current="true"]::before,
html.navidad .btn::before{background:var(--x-candy)}
html.navidad .btn{border-color:transparent}
html.navidad .btn::before{inset:-2px;padding:3px}
html.navidad .vs-btn[aria-current="true"]{box-shadow:none}
html.navidad .thumb[aria-current="true"]{border-color:var(--x-red);box-shadow:0 0 0 1px var(--x-white),0 0 0 3px var(--x-red)}

/* Subrayados con la franja: enlaces, menú, pestañas y antetítulos */
html.navidad .act,html.navidad .text-link,html.navidad .sede-route{border-bottom-color:transparent;background:var(--x-candy-soft) left bottom/100% 2px no-repeat;background-origin:border-box}
html.navidad .sede-route{padding-bottom:4px}
html.navidad .act:hover,html.navidad .text-link:hover,html.navidad .sede-route:hover{border-bottom-color:transparent;background-image:var(--x-candy)}
html.navidad .main-nav a::after{height:3px;background:var(--x-candy)}
html.navidad .viewer-tab::after{background:var(--x-candy)}
html.navidad .eyebrow::before{height:3px;background:var(--x-candy)}
html.navidad .scroll-line{background:var(--x-candy)}

/* Neón de colores detrás de cada franja roja y blanca: el brillo va pasando por los colores de las luces */
html.navidad{--x-glow:0 0 3px 1px rgba(255,64,64,.95),0 0 10px 3px rgba(255,64,64,.62),0 0 24px 7px rgba(255,64,64,.3);
  --x-glow-s:0 0 2px 1px rgba(255,64,64,.9),0 0 7px 2px rgba(255,64,64,.55),0 0 15px 4px rgba(255,64,64,.25)}
@keyframes xdHue{from{filter:hue-rotate(0deg)}to{filter:hue-rotate(360deg)}}
.xd-neon,.xd-band::before,html.navidad .scroll-line::after,html.navidad .eyebrow::after,html.navidad .main-nav a::before,html.navidad .viewer-tab::before,
html.navidad .act::after,html.navidad .text-link::after,html.navidad .sede-route::after,.xd-ring::after{
  content:"";position:absolute;pointer-events:none;box-shadow:var(--x-glow);animation:xdHue 7s linear var(--xd-o,0s) infinite;will-change:filter}
.xd-neon{z-index:1;left:0;right:0;top:-3px;height:5px;border-radius:var(--r) var(--r) 0 0}
.xd-neon--top{top:0;height:3px}
.xd-band::before{inset:0}
html.navidad .scroll-line::after{inset:0}
html.navidad .eyebrow{position:relative}
html.navidad .eyebrow::after{left:0;top:50%;width:34px;height:3px;margin-top:-1.5px}
html.navidad .main-nav a::before{left:0;right:100%;bottom:4px;height:3px;transition:right .3s var(--ease)}
html.navidad .main-nav a:hover::before,html.navidad .main-nav a[aria-current="true"]::before{right:0}
html.navidad .main-nav .lang-flag::before{display:none}
html.navidad .viewer-tab::before{left:0;right:0;bottom:-1px;height:3px;transform:scaleX(0);transition:transform .35s var(--ease)}
html.navidad .viewer-tab[aria-pressed="true"]::before{transform:scaleX(1)}
html.navidad .act,html.navidad .text-link,html.navidad .sede-route{position:relative}
html.navidad .act::after,html.navidad .text-link::after,html.navidad .sede-route::after{left:0;right:0;bottom:0;height:2px;box-shadow:var(--x-glow-s);opacity:.75}
html.navidad .act:hover::after,html.navidad .text-link:hover::after,html.navidad .sede-route:hover::after{opacity:1;box-shadow:var(--x-glow)}
.xd-ring::after{inset:-1px;border-radius:inherit;box-shadow:var(--x-glow-s);opacity:.6;transition:opacity .25s}
html.navidad .btn::after{inset:-2px;box-shadow:var(--x-glow);opacity:.95}
html.navidad .ctl:hover::after,html.navidad .viewer-chips button:hover::after,html.navidad .viewer-chips button[aria-pressed="true"]::after,
html.navidad .sedes-more summary:hover::after,html.navidad .sedes-more[open] summary::after,html.navidad .vs-btn[aria-current="true"]::after{opacity:1;box-shadow:var(--x-glow)}
html.navidad .sede-group{position:relative}
/* Tubo de neón bajo el símbolo de cada empresa en «Dónde estamos» */
html.navidad .sede-group-name{position:relative}
html.navidad .sede-group-name::after{content:"";position:absolute;left:3px;width:26px;bottom:-7px;height:3px;border-radius:3px;background:#fff4f4;pointer-events:none;
  box-shadow:var(--x-glow);animation:xdHue 7s linear var(--xd-o,0s) infinite;will-change:filter}
@media (prefers-reduced-motion:reduce){.xmas-greet,.xmas-greet .xg-t,.xg-bolt,.xmas-bulb,.xd-spark use,.xd-neon,html.navidad .sede-group-name::after,.xd-band::before,.xd-ring::after,html.navidad .scroll-line::after,html.navidad .eyebrow::after,html.navidad .main-nav a::before,html.navidad .viewer-tab::before,html.navidad .act::after,html.navidad .text-link::after,html.navidad .sede-route::after{animation:none}}
@media print{.xmas-lights,.xmas-snow,.xd-spark,.xd-band,.xd-neon{display:none}}`;
  const style = document.createElement('style');
  style.id = 'navidad-css';
  style.textContent = css;
  document.head.appendChild(style);

  const spark = (host, extra) => {
    if (!host) return;
    const s = document.createElement('span');
    s.className = 'xd-spark' + (extra ? ' ' + extra : '');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = sparkHTML;
    host.appendChild(s);
  };

  /* ---------- Felicitación en la portada ---------- */
  const heroCopy = document.querySelector('.hero-copy');
  if (heroCopy) {
    const g = document.createElement('div');
    g.className = 'xmas-greet';
    g.innerHTML = '<div class="xg-row"><p class="xg-t">' + (EN ? 'Happy Holidays!' : '¡Felices Fiestas!') + '</p></div>'
      + '<p class="xg-s"><span class="xg-bolt" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M13.5 2 4 14h6.5L9.5 22 20 9.5h-6.6z"/></svg></span>'
      + '<span>' + (EN ? 'Here’s to a <b>2027</b> full of energy' : 'Que <b>2027</b> llegue cargado de energía') + '</span></p>';
    spark(g.firstElementChild);
    heroCopy.insertBefore(g, heroCopy.firstElementChild);
  }

  /* ---------- Tarjetas, paneles y botones ---------- */
  const neon = (host, extra) => {
    const n = document.createElement('span');
    n.className = 'xd-neon' + (extra ? ' ' + extra : '');
    n.setAttribute('aria-hidden', 'true');
    host.appendChild(n);
  };
  document.querySelectorAll('.company, .person').forEach((el) => { neon(el); spark(el); });
  document.querySelectorAll('.sede-group > summary').forEach((el) => neon(el, 'xd-neon--top'));
  document.querySelectorAll('.btn').forEach((el) => { el.classList.add('xd-ring'); spark(el); });
  document.querySelectorAll('.viewer, .shot, .location-map').forEach((el) => {
    const b = document.createElement('span');
    b.className = 'xd-band';
    b.setAttribute('aria-hidden', 'true');
    el.appendChild(b);
  });
  const ring = () => document.querySelectorAll('.ctl, .viewer-chips button, .sedes-more summary, .vs-btn').forEach((el, i) => {
    el.classList.add('xd-ring');
    if (!el.style.getPropertyValue('--xd-o')) el.style.setProperty('--xd-o', (-((i * 1.37) % 7)).toFixed(2) + 's');
  });
  ring();
  // los botones de piezas del visor y el selector de vídeos se crean después: se decoran cuando aparecen
  const watch = document.querySelector('.viewer-chips');
  if (watch) new MutationObserver(ring).observe(watch, { childList: true });
  window.addEventListener('load', ring);

  // cada brillo empieza en un color distinto, como una tira de luces
  const phase = () => document.querySelectorAll('.company, .person, .sede-group, .xd-band, .eyebrow, .main-nav a, .viewer-tab, .act, .text-link, .sede-route, .xd-ring, .scroll-line')
    .forEach((el, i) => el.style.setProperty('--xd-o', (-((i * 1.37) % 7)).toFixed(2) + 's'));
  phase();
  window.addEventListener('load', phase);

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

  /* ---------- Nieve: puntos suaves, copos de cristal y algún destello dorado.
                Sin animación si el sistema pide reducir el movimiento ---------- */
  if (reduceMotion) return;
  const cv = document.createElement('canvas');
  cv.className = 'xmas-snow';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const crystal = new Image();
  crystal.src = 'data:image/svg+xml,' + encodeURIComponent(flakeSVG('#f4f9ff', 3.4));
  const glint = (core, halo) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    rg.addColorStop(0, halo); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    g.translate(32, 32); g.scale(0.5, 0.5);
    g.fillStyle = core; g.fill(new Path2D(STAR));
    return c;
  };
  const glints = [glint('#fff3c8', 'rgba(246,210,122,.55)'), glint('#ffffff', 'rgba(210,235,255,.5)')];
  let W = 0, H = 0, dpr = 1, flakes = [];
  const sparks = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const make = (y) => {
    const cr = Math.random() < 0.16;
    return { x: rnd(0, W), y: y == null ? rnd(-H, 0) : y, cr, r: cr ? rnd(7.5, 12.5) : rnd(0.7, 2.3), v: cr ? rnd(14, 28) : rnd(16, 46),
      a: cr ? rnd(0.42, 0.75) : rnd(0.35, 0.85), s: rnd(6, 22), p: rnd(0, Math.PI * 2), w: rnd(0.3, 0.9), rot: rnd(0, 6.3), vr: rnd(-0.6, 0.6) };
  };
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.round(Math.min(80, Math.max(28, (W * H) / 18000)));
    while (flakes.length < target) flakes.push(make(rnd(0, H)));
    flakes.length = target;
  };
  resize();
  window.addEventListener('resize', resize);
  let last = performance.now(), raf = 0, nextSpark = last + 1200;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f2f7ff';
    for (const f of flakes) {
      f.y += f.v * dt; f.p += f.w * dt; f.rot += f.vr * dt;
      const x = f.x + Math.sin(f.p) * f.s;
      if (f.y - f.r * 2 > H) Object.assign(f, make(-12));
      ctx.globalAlpha = f.a;
      if (f.cr) {
        if (!crystal.complete) continue;
        const d = f.r * 2;
        ctx.setTransform(dpr, 0, 0, dpr, x * dpr, f.y * dpr);
        ctx.rotate(f.rot);
        ctx.drawImage(crystal, -d / 2, -d / 2, d, d);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    // destellos: aparecen de vez en cuando, crecen, giran un poco y se apagan
    if (now > nextSpark && sparks.length < 3) {
      sparks.push({ x: rnd(16, W - 16), y: rnd(H * 0.08, H * 0.92), t0: now, life: rnd(1300, 2100), s: rnd(16, 28), k: Math.random() < 0.6 ? 0 : 1 });
      nextSpark = now + rnd(700, 1500);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i], t = (now - sp.t0) / sp.life;
      if (t >= 1) { sparks.splice(i, 1); continue; }
      const e = Math.sin(Math.PI * t), d = sp.s * (0.35 + 0.65 * e);
      ctx.globalAlpha = 0.9 * e;
      ctx.setTransform(dpr, 0, 0, dpr, sp.x * dpr, sp.y * dpr);
      ctx.rotate(t * 0.6);
      ctx.drawImage(glints[sp.k], -d, -d, d * 2, d * 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
})();
