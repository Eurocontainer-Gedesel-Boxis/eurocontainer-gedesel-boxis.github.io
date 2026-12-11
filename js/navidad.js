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
@font-face{font-family:'XmasSerif';src:url(/assets/fonts/cormorant-garamond-500-italic.woff2) format('woff2');font-style:italic;font-weight:500;font-display:swap}
@font-face{font-family:'XmasSerif';src:url(/assets/fonts/cormorant-garamond-600-italic.woff2) format('woff2');font-style:italic;font-weight:600;font-display:swap}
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

/* Felicitación. Entrada: el rótulo se escribe en oro con una chispa que hace de pluma; después se dibuja
   el filete con su estrella y aparece la frase. En reposo: un destello recorre el oro de vez en cuando,
   cae polvo dorado de las letras y todo flota suavemente. */
@property --xg-w{syntax:'<percentage>';inherits:false;initial-value:115%}
.xmas-greet{position:relative;width:max-content;max-width:100%;margin:0 0 30px;animation:xgFloat 8s ease-in-out 2.6s infinite}
@keyframes xgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
.xmas-greet::before{content:"";position:absolute;z-index:-1;inset:-22% -16% -30% -12%;pointer-events:none;
  background:radial-gradient(ellipse 58% 52% at 36% 40%,rgba(233,190,104,.12),rgba(233,190,104,.04) 55%,transparent 72%);
  opacity:0;animation:xgIn 1.6s ease .5s forwards}
.xmas-greet .xg-row{position:relative;width:max-content;max-width:100%}
.xmas-greet .xg-t{margin:0;white-space:nowrap;font:400 clamp(62px,6.6vw,108px)/1.02 'XmasScript',cursive;letter-spacing:.005em;padding:.06em .2em .2em .02em;color:#e9c46f;
  background:linear-gradient(104deg,transparent 42%,rgba(255,250,232,.95) 50%,transparent 58%) 0 0/300% 100% no-repeat,
    linear-gradient(180deg,#fff4cf 0%,#f2d084 26%,#d6a845 50%,#a8741f 70%,#e7c06c 88%,#f6dc9c 100%);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;
  filter:drop-shadow(0 2px 0 rgba(66,38,4,.7)) drop-shadow(0 0 20px rgba(236,188,92,.32));
  -webkit-mask-image:linear-gradient(90deg,#000 calc(var(--xg-w) - 14%),transparent var(--xg-w));mask-image:linear-gradient(90deg,#000 calc(var(--xg-w) - 14%),transparent var(--xg-w));
  animation:xgWrite 2s cubic-bezier(.5,.05,.35,1) .35s both,xgGlint 7s ease-in-out 2.8s infinite}
@keyframes xgWrite{from{--xg-w:0%}to{--xg-w:115%}}
@keyframes xgGlint{0%{background-position:160% 0,0 0}30%,100%{background-position:-60% 0,0 0}}
/* chispa que escribe: recorre el rótulo y se queda brillando al final */
.xg-pen{position:absolute;left:0;top:46%;width:0;height:0;pointer-events:none;animation:xgPen 2s cubic-bezier(.5,.05,.35,1) .35s both}
.xg-pen::before{content:"";position:absolute;left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;
  background:radial-gradient(circle,rgba(255,250,232,.95) 0,rgba(255,222,140,.55) 22%,rgba(240,180,80,.18) 48%,transparent 70%)}
.xg-pen svg{position:absolute;left:-21px;top:-21px;width:42px;height:42px;max-width:none;fill:#fffaf0;
  filter:drop-shadow(0 0 6px #ffe6a6) drop-shadow(0 0 14px rgba(240,190,90,.9));animation:xgPenTw 3.2s ease-in-out 2.4s infinite}
@keyframes xgPen{0%{left:1%;top:62%;opacity:0}6%{opacity:1}18%{top:30%}32%{top:66%}46%{top:34%}60%{top:62%}74%{top:30%}88%{top:58%}100%{left:94%;top:22%;opacity:1}}
@keyframes xgPenTw{0%,100%{transform:scale(1) rotate(0);opacity:1}50%{transform:scale(.55) rotate(45deg);opacity:.55}}
/* purpurina sobre las letras */
.xg-glit{position:absolute;inset:0;pointer-events:none}
.xg-glit svg{position:absolute;max-width:none;width:var(--s);height:var(--s);left:var(--x);top:var(--y);fill:#fff8e1;opacity:0;
  filter:drop-shadow(0 0 4px rgba(255,236,170,.95));animation:xgGlit var(--d) ease-in-out calc(2.6s + var(--o)) infinite}
@keyframes xgGlit{0%,62%,100%{opacity:0;transform:scale(.2) rotate(0)}74%{opacity:1;transform:scale(1) rotate(30deg)}86%{opacity:0;transform:scale(.3) rotate(60deg)}}
/* polvo de oro */
.xg-dust{position:absolute;left:-40px;top:-10px;width:calc(100% + 80px);height:calc(100% + 110px);pointer-events:none;z-index:2}
/* filete con estrella y frase */
.xmas-greet .xg-s{display:flex;align-items:center;gap:16px;margin:0;padding-left:.2em}
.xg-rule{display:flex;align-items:center;gap:8px;flex:none}
.xg-rule i{display:block;width:clamp(40px,4.4vw,72px);height:1px;background:linear-gradient(90deg,transparent,#e3bd6a 60%,#f6dc9c);
  transform:scaleX(0);transform-origin:left;animation:xgRule .9s cubic-bezier(.3,.7,.2,1) 1.75s forwards}
.xg-rule svg{flex:none;width:20px;height:20px;max-width:none;fill:#f3d08a;filter:drop-shadow(0 0 5px rgba(243,208,138,.8));
  transform:scale(0) rotate(-120deg);animation:xgStarIn .7s cubic-bezier(.3,1.6,.5,1) 2.35s forwards,xgStarTw 3.6s ease-in-out 3.1s infinite}
@keyframes xgRule{to{transform:scaleX(1)}}
@keyframes xgStarIn{to{transform:scale(1) rotate(0)}}
@keyframes xgStarTw{0%,100%{opacity:1;transform:scale(1) rotate(0)}50%{opacity:.6;transform:scale(.78) rotate(45deg)}}
.xg-msg{font:italic 500 clamp(25px,2.3vw,35px)/1.25 'XmasSerif','Cormorant Garamond',Georgia,serif;letter-spacing:.012em;color:#f3e9d4;
  text-shadow:0 1px 0 rgba(0,0,0,.35),0 0 18px rgba(236,188,92,.18);opacity:0;filter:blur(8px);transform:translateY(6px);animation:xgMsg 1.1s ease 2.05s forwards}
.xg-msg b{font-weight:600;color:#f4d488;text-shadow:0 0 16px rgba(242,207,127,.6)}
@keyframes xgMsg{to{opacity:1;filter:blur(0);transform:none}}
@keyframes xgIn{to{opacity:1}}
/* la entrada arranca cuando la página ha terminado de cargar (si no, en el móvil iría a saltos) */
.xmas-greet:not(.is-go),.xmas-greet:not(.is-go)::before,.xmas-greet:not(.is-go) *{animation-play-state:paused!important}
@media (max-width:520px){
  .xmas-greet .xg-t{font-size:min(13.6vw,66px)}
  .xg-pen svg{left:-15px;top:-15px;width:30px;height:30px}
  .xg-pen::before{left:-12px;top:-12px;width:24px;height:24px}
  .xmas-greet .xg-s{gap:10px}
  .xg-msg{font-size:21px}
}
@media (prefers-reduced-motion:reduce){
  .xmas-greet,.xmas-greet::before,.xmas-greet .xg-t,.xg-pen,.xg-pen svg,.xg-glit svg,.xg-rule i,.xg-rule svg,.xg-msg{animation:none!important}
  .xmas-greet::before,.xg-msg{opacity:1;filter:none;transform:none}
  .xmas-greet .xg-t{-webkit-mask-image:none;mask-image:none}
  .xg-rule i,.xg-rule svg{transform:none}
  .xg-pen{left:94%;top:22%}
}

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
@media (prefers-reduced-motion:reduce){.xmas-bulb,.xd-spark use,.xd-neon,html.navidad .sede-group-name::after,.xd-band::before,.xd-ring::after,html.navidad .scroll-line::after,html.navidad .eyebrow::after,html.navidad .main-nav a::before,html.navidad .viewer-tab::before,html.navidad .act::after,html.navidad .text-link::after,html.navidad .sede-route::after{animation:none}}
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
    const star = '<svg viewBox="0 0 100 100" focusable="false"><use href="#xd-star"/></svg>';
    g.innerHTML = '<div class="xg-row"><p class="xg-t">' + (EN ? 'Happy Holidays!' : '¡Felices Fiestas!') + '</p>'
      + '<span class="xg-pen" aria-hidden="true">' + star + '</span></div>'
      + '<p class="xg-s"><span class="xg-rule" aria-hidden="true"><i></i>' + star + '</span>'
      + '<span class="xg-msg">' + (EN ? 'Here’s to a <b>2027</b> full of energy' : 'Que <b>2027</b> llegue cargado de energía') + '</span></p>';
    // purpurina: destellos pequeños sobre las letras, cada uno a su ritmo
    const glit = document.createElement('span');
    glit.className = 'xg-glit';
    glit.setAttribute('aria-hidden', 'true');
    glit.innerHTML = [[9, 20, 13, 4.2, 0], [33, 64, 10, 5.0, -1.6], [52, 14, 14, 4.6, -3.1], [71, 60, 10, 5.4, -0.8]]
      .map(([x, y, sz, d, o]) => `<svg viewBox="0 0 100 100" style="--x:${x}%;--y:${y}%;--s:${sz}px;--d:${d}s;--o:${o}s"><use href="#xd-star"/></svg>`).join('');
    g.firstElementChild.appendChild(glit);
    heroCopy.insertBefore(g, heroCopy.firstElementChild);

    // el rótulo va en una sola línea: si no cabe en la columna se reduce lo justo
    const title = g.querySelector('.xg-t');
    const fit = () => {
      title.style.fontSize = '';
      const room = heroCopy.clientWidth, w = title.scrollWidth;
      if (w > room) title.style.fontSize = (parseFloat(getComputedStyle(title).fontSize) * room / w * 0.985).toFixed(1) + 'px';
    };
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    let ft = 0;
    window.addEventListener('resize', () => { clearTimeout(ft); ft = setTimeout(fit, 120); });

    // arranque de la animación de entrada: al terminar de cargar la página y con el navegador libre
    let went = false;
    const go = () => { if (went) return; went = true; g.classList.add('is-go'); g.dispatchEvent(new Event('xg-go')); };
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 900 }) : setTimeout(go, 150));
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
    setTimeout(go, 3500);

    // polvo de oro que cae de las letras (se para si no se ve o si se pide menos movimiento)
    if (!reduceMotion) {
      const row = g.firstElementChild;
      const dc = document.createElement('canvas');
      dc.className = 'xg-dust';
      dc.setAttribute('aria-hidden', 'true');
      row.appendChild(dc);
      const dx = dc.getContext('2d');
      const dot = document.createElement('canvas');
      dot.width = dot.height = 32;
      const dg = dot.getContext('2d'), rg = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
      rg.addColorStop(0, 'rgba(255,246,214,1)'); rg.addColorStop(0.25, 'rgba(246,210,122,.9)'); rg.addColorStop(1, 'rgba(246,210,122,0)');
      dg.fillStyle = rg; dg.fillRect(0, 0, 32, 32);
      let dw = 0, dh = 0, ddpr = 1, motes = [], dlast = 0, draf = 0, seen = true;
      let t0 = Infinity;   // empieza al terminar de escribirse el rótulo
      g.addEventListener('xg-go', () => { t0 = performance.now() + 2300; });
      const size = () => { ddpr = Math.min(window.devicePixelRatio || 1, 2); dw = dc.clientWidth; dh = dc.clientHeight; dc.width = Math.round(dw * ddpr); dc.height = Math.round(dh * ddpr); };
      size(); window.addEventListener('resize', size);
      const tick = (now) => {
        draf = requestAnimationFrame(tick);
        const dt = Math.min(0.05, (now - (dlast || now)) / 1000); dlast = now;
        if (now > t0 && motes.length < 46 && Math.random() < dt * 11) {
          const tw = row.querySelector('.xg-t').offsetWidth;
          motes.push({ x: 40 + Math.random() * tw * 0.92, y: 10 + row.offsetHeight * (0.35 + Math.random() * 0.5), vx: (Math.random() - 0.5) * 8,
            vy: 10 + Math.random() * 16, r: 1.4 + Math.random() * 2.6, life: 0, max: 1.8 + Math.random() * 1.8, p: Math.random() * 6.3 });
        }
        dx.setTransform(ddpr, 0, 0, ddpr, 0, 0);
        dx.clearRect(0, 0, dw, dh);
        dx.globalCompositeOperation = 'lighter';
        for (let i = motes.length - 1; i >= 0; i--) {
          const m = motes[i];
          m.life += dt; if (m.life > m.max) { motes.splice(i, 1); continue; }
          m.p += dt * 3; m.x += (m.vx + Math.sin(m.p) * 6) * dt; m.y += m.vy * dt;
          const k = m.life / m.max, a = Math.sin(Math.PI * Math.min(1, k * 1.25)) * (0.55 + 0.45 * Math.abs(Math.sin(m.p * 2.3)));
          dx.globalAlpha = Math.max(0, a);
          const d = m.r * 4;
          dx.drawImage(dot, m.x - d / 2, m.y - d / 2, d, d);
        }
        dx.globalAlpha = 1; dx.globalCompositeOperation = 'source-over';
      };
      const run = () => { if (!draf && seen && !document.hidden) { dlast = 0; draf = requestAnimationFrame(tick); } };
      const halt = () => { cancelAnimationFrame(draf); draf = 0; };
      if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? run() : halt(); }).observe(g);
      document.addEventListener('visibilitychange', () => (document.hidden ? halt() : run()));
      run();
    }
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
