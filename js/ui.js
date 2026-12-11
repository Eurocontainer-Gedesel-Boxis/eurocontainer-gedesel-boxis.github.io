/* Interfaz de la página: progreso de scroll, aparición suave, inclinación 3D,
   navegación activa, galería (pase de fotos, selector de vídeos y pantalla completa)
   y descarga de tarjetas de contacto (vCard). */
(() => {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  /* Idioma de la página: la misma interfaz sirve para la versión en español y en inglés */
  const EN = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const T = (es, en) => (EN ? en : es);

  /* ---------- Barra de progreso ---------- */
  const line = document.getElementById('scrollLine');
  let ticking = false;
  const updateScroll = () => {
    ticking = false;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (line) line.style.width = Math.min(100, (window.scrollY / max) * 100) + '%';
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(updateScroll); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateScroll();

  /* ---------- Aparición al hacer scroll ---------- */
  const reveals = [...document.querySelectorAll('.reveal')];
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Navegación activa ---------- */
  const navLinks = [...document.querySelectorAll('.main-nav a[href^="#"]')];
  const targets = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && targets.length) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => a.removeAttribute('aria-current'));
        const link = navLinks.find((a) => a.getAttribute('href') === '#' + entry.target.id);
        if (link) link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    targets.forEach((t) => navObserver.observe(t));
  }

  /* ---------- Inclinación 3D con inercia ---------- */
  if (finePointer && !reduceMotion) {
    const MAX_X = 4.2;   // grados
    const MAX_Y = 5.4;
    document.querySelectorAll('[data-depth]').forEach((el) => el.style.setProperty('--z', el.dataset.depth));

    document.querySelectorAll('[data-tilt]').forEach((el) => {
      const state = { rx: 0, ry: 0, tx: 0, ty: 0, raf: 0, active: false };
      const step = () => {
        state.rx += (state.tx - state.rx) * 0.14;
        state.ry += (state.ty - state.ry) * 0.14;
        el.style.setProperty('--rx', state.rx.toFixed(3) + 'deg');
        el.style.setProperty('--ry', state.ry.toFixed(3) + 'deg');
        const settled = Math.abs(state.rx - state.tx) < 0.01 && Math.abs(state.ry - state.ty) < 0.01;
        if (!state.active && settled) {
          el.classList.remove('is-tilting');
          el.style.removeProperty('--rx'); el.style.removeProperty('--ry');
          state.raf = 0; return;
        }
        state.raf = requestAnimationFrame(step);
      };
      const kick = () => { if (!state.raf) state.raf = requestAnimationFrame(step); };

      el.addEventListener('pointerenter', () => { state.active = true; el.classList.add('is-tilting'); kick(); });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        state.ty = (x - 0.5) * 2 * MAX_Y;
        state.tx = (0.5 - y) * 2 * MAX_X;
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        kick();
      });
      el.addEventListener('pointerleave', () => { state.active = false; state.tx = 0; state.ty = 0; kick(); });
    });
  }

  /* ---------- Galería: pase de fotos de Remolinos y fotos a pantalla completa ---------- */
  const icon = (id) => '<svg class="ico" aria-hidden="true"><use href="#' + id + '"/></svg>';
  const pad = (v) => String(v).padStart(2, '0');
  const lb = { open: false };   // estado compartido con el visor a pantalla completa
  const sliders = [];

  /* Deslizar con el dedo (horizontal); devuelve -1, 1 o 0 */
  const swipeOn = (el, onSwipe) => {
    let sx = 0, sy = 0, sid = null;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sid = e.pointerId; sx = e.clientX; sy = e.clientY; });
    el.addEventListener('pointerup', (e) => {
      if (e.pointerId !== sid) return;
      sid = null;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { el.dataset.swiped = String(Date.now()); onSwipe(dx < 0 ? 1 : -1); }
    });
    el.addEventListener('pointercancel', () => { sid = null; });
  };
  const justSwiped = (el) => Date.now() - Number(el.dataset.swiped || 0) < 450;

  /* Pase automático cada 3 s y en bucle; miniaturas dentro de la foto al pasar el ratón */
  document.querySelectorAll('[data-slider]').forEach((fig) => {
    const shot = fig.querySelector('.shot');
    const slides = [...fig.querySelectorAll('.slide')];
    const n = slides.length;
    if (!shot || n < 2) return;

    const INTERVAL = 3000;   // pase automático
    const HOLD = 8000;       // tiempo que se queda una foto elegida a mano antes de seguir

    const badge = document.createElement('span');
    badge.className = 'slide-count';
    badge.setAttribute('aria-hidden', 'true');
    const strip = document.createElement('div');
    strip.className = 'slider-strip';
    const thumbs = slides.map((img, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'thumb';
      b.style.setProperty('--i', i);
      b.setAttribute('aria-label', T('Ver foto ', 'View photo ') + (i + 1) + T(' de ', ' of ') + n + ': ' + img.alt);
      const t = document.createElement('img');
      t.src = img.dataset.thumb || img.getAttribute('src');
      t.alt = '';
      t.width = 320; t.height = 180;
      t.decoding = 'async';
      b.appendChild(t);
      b.addEventListener('click', () => go(i, true));
      strip.appendChild(b);
      return b;
    });
    shot.append(badge, strip);

    let index = 0, elapsed = 0, duration = INTERVAL, last = 0, raf = 0;
    let inView = !('IntersectionObserver' in window), hovering = false, keyFocus = false;
    const running = () => !lb.open && inView && !hovering && !keyFocus && !document.hidden;

    const render = () => {
      slides.forEach((s, i) => {
        const on = i === index;
        s.classList.toggle('is-active', on);
        s.setAttribute('aria-hidden', on ? 'false' : 'true');
      });
      thumbs.forEach((b, i) => { if (i === index) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      badge.innerHTML = '<b>' + pad(index + 1) + '</b> / ' + pad(n);
    };
    const go = (i, manual) => {
      index = (i + n) % n;
      elapsed = 0;
      duration = manual ? HOLD : INTERVAL;
      render();
    };
    const tick = (now) => {
      raf = 0;
      if (!running()) { last = 0; return; }
      if (last) elapsed += Math.min(now - last, 100);
      last = now;
      if (elapsed >= duration) go(index + 1, false);
      raf = requestAnimationFrame(tick);
    };
    const update = () => {
      const on = running();
      if (on && !raf) { last = 0; raf = requestAnimationFrame(tick); }
      if (!on && raf) { cancelAnimationFrame(raf); raf = 0; last = 0; }
    };

    /* Ratón encima: se detiene mientras se eligen fotos */
    fig.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovering = true; update(); } });
    fig.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hovering = false; update(); } });

    /* Teclado: se detiene con el foco dentro y las flechas cambian de foto */
    const viaKeyboard = (el) => { try { return el.matches(':focus-visible'); } catch (_) { return false; } };
    fig.addEventListener('focusin', (e) => { keyFocus = viaKeyboard(e.target); update(); });
    fig.addEventListener('focusout', (e) => { if (!fig.contains(e.relatedTarget)) { keyFocus = false; update(); } });
    fig.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1, true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1, true); }
    });

    swipeOn(shot, (dir) => go(index + dir, true));
    document.addEventListener('visibilitychange', update);

    /* Arranca cuando la foto está en pantalla (y entonces se cargan todas) */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (inView) slides.forEach((s) => { s.loading = 'eager'; });
        update();
      }, { threshold: 0 }).observe(fig);
    }

    render();
    update();
    sliders.push({ slides, show: (i) => go(i, true), update });
  });

  /* ---------- Vídeos del montaje: botón de reproducción sobre el póster y selector
     con el mismo contador y las mismas miniaturas que el pase de fotos ---------- */
  document.querySelectorAll('.shot--video').forEach((box) => {
    const videos = [...box.querySelectorAll('video')];
    if (!videos.length) return;
    const fig = box.closest('figure');
    const n = videos.length;
    let index = Math.max(0, videos.findIndex((v) => v.classList.contains('is-active')));
    const started = new Set();
    const active = () => videos[index];
    const titleOf = (v) => v.dataset.title || v.getAttribute('aria-label') || '';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'video-play';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10-6.4a.6.6 0 0 0 0-1l-10-6.4A.6.6 0 0 0 8 5.6Z" fill="currentColor"/></svg>';
    videos.forEach((v) => v.removeAttribute('controls'));
    box.appendChild(btn);

    const syncState = () => {
      const v = active();
      box.classList.toggle('is-started', started.has(v));
      box.classList.toggle('is-playing', !v.paused && !v.ended);
    };
    const markStarted = (v) => { started.add(v); v.setAttribute('controls', ''); syncState(); };
    btn.addEventListener('click', () => {
      const v = active();
      markStarted(v);
      const p = v.play(); if (p && p.catch) p.catch(() => {});
      v.focus({ preventScroll: true });
    });

    videos.forEach((v) => {
      v.addEventListener('play', () => { if (v !== active()) { v.pause(); return; } markStarted(v); });
      v.addEventListener('pause', syncState);
      v.addEventListener('ended', syncState);

      /* Al pasar a pantalla completa se carga la versión 4K, conservando el punto de reproducción */
      const hires = v.dataset.hires;
      if (!hires) return;
      const saveData = !!(navigator.connection && navigator.connection.saveData);
      let hiLoaded = false;
      const swapToHires = () => {
        if (hiLoaded || saveData) return;
        hiLoaded = true;
        const t = v.currentTime, playing = !v.paused;
        v.removeAttribute('poster');
        v.src = hires;
        v.addEventListener('loadedmetadata', () => {
          try { v.currentTime = t; } catch (_) { /* sin punto de reproducción */ }
          if (playing) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
        }, { once: true });
        v.load();
      };
      const onFullscreen = () => { if ((document.fullscreenElement || document.webkitFullscreenElement) === v) swapToHires(); };
      document.addEventListener('fullscreenchange', onFullscreen);
      document.addEventListener('webkitfullscreenchange', onFullscreen);
      v.addEventListener('webkitbeginfullscreen', swapToHires);
    });

    if (n < 2) {
      btn.setAttribute('aria-label', T('Reproducir el vídeo: ', 'Play video: ') + titleOf(videos[0]));
      return;
    }

    /* Selector: contador arriba a la derecha y miniaturas dentro del vídeo, como en las fotos */
    box.classList.add('is-multi');
    const badge = document.createElement('span');
    badge.className = 'slide-count';
    badge.setAttribute('aria-hidden', 'true');
    const strip = document.createElement('div');
    strip.className = 'slider-strip';
    const thumbs = videos.map((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'thumb thumb--video';
      b.style.setProperty('--i', i);
      b.setAttribute('aria-label', T('Ver vídeo ', 'View video ') + (i + 1) + T(' de ', ' of ') + n + ': ' + titleOf(v));
      const t = document.createElement('img');
      t.src = v.dataset.thumb || v.getAttribute('poster') || '';
      t.alt = '';
      t.width = 320; t.height = 180;
      t.decoding = 'async';
      b.appendChild(t);
      b.insertAdjacentHTML('beforeend', '<svg class="thumb-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10-6.4a.6.6 0 0 0 0-1l-10-6.4A.6.6 0 0 0 8 5.6Z" fill="currentColor"/></svg>');
      b.addEventListener('click', () => go(i));
      strip.appendChild(b);
      return b;
    });
    box.append(badge, strip);

    /* Móvil y tableta: selector siempre visible debajo del vídeo, también mientras se reproduce
       (allí las miniaturas superpuestas no se pueden usar porque el reproductor se queda con los toques) */
    const sw = document.createElement('div');
    sw.className = 'video-switch';
    sw.setAttribute('role', 'group');
    sw.setAttribute('aria-label', T('Elegir vídeo', 'Choose video'));
    const swBtns = videos.map((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vs-btn';
      const im = document.createElement('img');
      im.src = v.dataset.thumb || v.getAttribute('poster') || '';
      im.alt = ''; im.width = 96; im.height = 54; im.decoding = 'async';
      const tx = document.createElement('span');
      const num = document.createElement('b');
      num.textContent = pad(i + 1);
      tx.append(num, document.createTextNode(titleOf(v)));
      b.append(im, tx);
      b.addEventListener('click', () => {
        if (i === index) return;
        const prev = active();
        const wasPlaying = !prev.paused && !prev.ended;
        go(i);
        if (wasPlaying) { const nv = active(); markStarted(nv); const p = nv.play(); if (p && p.catch) p.catch(() => {}); }
      });
      sw.appendChild(b);
      return b;
    });
    box.after(sw);

    const capT = fig && fig.querySelector('figcaption strong');
    const capS = fig && fig.querySelector('figcaption span');
    const render = () => {
      videos.forEach((v, i) => {
        const on = i === index;
        v.classList.toggle('is-active', on);
        v.setAttribute('aria-hidden', on ? 'false' : 'true');
        v.inert = !on;
      });
      thumbs.forEach((b, i) => { if (i === index) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      swBtns.forEach((b, i) => { if (i === index) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      badge.innerHTML = '<b>' + pad(index + 1) + '</b> / ' + pad(n);
      const v = active();
      if (v.preload === 'none') v.preload = 'metadata';
      btn.setAttribute('aria-label', T('Reproducir el vídeo: ', 'Play video: ') + titleOf(v));
      if (capT && v.dataset.title) capT.textContent = v.dataset.title;
      if (capS && v.dataset.text) capS.textContent = v.dataset.text;
      syncState();
    };
    const go = (i) => {
      const prev = active();
      index = (i + n) % n;
      if (prev !== active() && !prev.paused) prev.pause();
      render();
    };

    /* Teclado: flechas para cambiar de vídeo (dentro del reproductor las flechas avanzan y retroceden) */
    fig.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'VIDEO') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
    });

    /* Dedo: deslizar cambia de vídeo con el vídeo parado, salvo sobre la barra de controles */
    let sx = 0, sy = 0, sid = null;
    box.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || box.classList.contains('is-playing')) return;
      const r = box.getBoundingClientRect();
      if (started.has(active()) && e.clientY > r.bottom - r.height * 0.3) return;
      sid = e.pointerId; sx = e.clientX; sy = e.clientY;
    });
    box.addEventListener('pointerup', (e) => {
      if (e.pointerId !== sid) return;
      sid = null;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) go(index + (dx < 0 ? 1 : -1));
    });
    box.addEventListener('pointercancel', () => { sid = null; });

    render();
  });

  /* Visor a pantalla completa: todas las fotos de la galería (el vídeo tiene el suyo) */
  if (typeof HTMLDialogElement === 'function') {
    const items = [];
    let openViewer = null;
    document.querySelectorAll('.gallery figure').forEach((fig) => {
      const shot = fig.querySelector('.shot');
      if (!shot || fig.querySelector('video')) return;
      const title = (fig.querySelector('figcaption strong') || {}).textContent || '';
      const text = (fig.querySelector('figcaption span') || {}).textContent || '';
      const isSlider = fig.hasAttribute('data-slider');
      const imgs = [...fig.querySelectorAll(isSlider ? '.slide' : '.shot img')];
      imgs.forEach((img) => items.push({ img, title, text: isSlider ? img.alt : text, src: img.dataset.full || img.getAttribute('src') }));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shot-zoom';
      btn.setAttribute('aria-label', T('Ver a pantalla completa: ', 'View full screen: ') + title);
      btn.innerHTML = '<span class="zoom-chip">' + icon('i-expand') + '</span>';
      /* El clic se recoge en toda la foto (no solo en el botón): con la inclinación 3D
         de las tarjetas, la imagen puede quedar por delante del botón al pasar el ratón */
      shot.classList.add('is-zoomable');
      shot.addEventListener('click', (e) => {
        if (e.target.closest('.slider-strip') || justSwiped(shot)) return;
        const current = isSlider ? (fig.querySelector('.slide.is-active') || imgs[0]) : imgs[0];
        if (openViewer) openViewer(items.findIndex((it) => it.img === current), btn);
      });
      shot.insertBefore(btn, shot.querySelector('.slide-count, .slider-strip'));
    });

    if (items.length) {
      const dlg = document.createElement('dialog');
      dlg.className = 'lightbox';
      dlg.setAttribute('aria-label', T('Foto a pantalla completa', 'Full-screen photo'));
      dlg.innerHTML =
        '<div class="lb-inner">' +
          '<div class="lb-top"><span class="lb-count" aria-live="polite"></span>' +
          '<button type="button" class="lb-btn lb-close" aria-label="' + T('Cerrar', 'Close') + '">' + icon('i-close') + '</button></div>' +
          '<div class="lb-stage"><img class="lb-img" alt="" decoding="async">' +
          '<button type="button" class="lb-btn lb-nav lb-prev" aria-label="' + T('Foto anterior', 'Previous photo') + '">' + icon('i-prev') + '</button>' +
          '<button type="button" class="lb-btn lb-nav lb-next" aria-label="' + T('Foto siguiente', 'Next photo') + '">' + icon('i-next') + '</button></div>' +
          '<p class="lb-cap"><strong></strong><span></span></p>' +
        '</div>';
      document.body.appendChild(dlg);
      const $ = (sel) => dlg.querySelector(sel);
      const img = $('.lb-img'), count = $('.lb-count'), capT = $('.lb-cap strong'), capS = $('.lb-cap span'), stage = $('.lb-stage');
      let cur = 0, opener = null;
      const N = items.length;

      const preload = (i) => { const it = items[(i + N) % N]; const p = new Image(); p.src = it.src; };
      const show = (i) => {
        cur = (i + N) % N;
        const it = items[cur];
        img.classList.remove('is-in');
        img.onload = () => img.classList.add('is-in');
        img.src = it.src;
        img.alt = it.img.alt;
        if (img.complete && img.naturalWidth) img.classList.add('is-in');
        count.innerHTML = '<b>' + pad(cur + 1) + '</b> / ' + pad(N);
        capT.textContent = it.title;
        capS.textContent = it.text;
        preload(cur + 1); preload(cur - 1);
      };
      openViewer = (i, from) => {
        opener = from || null;
        lb.open = true;
        sliders.forEach((s) => s.update());
        document.documentElement.classList.add('lb-lock');
        show(Math.max(0, i));
        dlg.showModal();
        requestAnimationFrame(() => dlg.classList.add('is-shown'));
        $('.lb-close').focus({ preventScroll: true });
      };
      const close = () => { if (dlg.open) dlg.close(); };
      dlg.addEventListener('close', () => {
        dlg.classList.remove('is-shown');
        document.documentElement.classList.remove('lb-lock');
        lb.open = false;
        /* Si se cierra en una foto de Remolinos, el pase continúa desde esa foto */
        const it = items[cur];
        sliders.forEach((s) => { const k = s.slides.indexOf(it.img); if (k >= 0) s.show(k); s.update(); });
        if (opener) opener.focus({ preventScroll: true });
      });
      $('.lb-close').addEventListener('click', close);
      $('.lb-prev').addEventListener('click', () => show(cur - 1));
      $('.lb-next').addEventListener('click', () => show(cur + 1));
      dlg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); }
      });
      /* Pulsar fuera de la foto cierra */
      dlg.addEventListener('click', (e) => {
        if (justSwiped(stage)) return;
        if (e.target === dlg || e.target === stage || e.target.classList.contains('lb-inner') || e.target.classList.contains('lb-top')) close();
      });
      swipeOn(stage, (dir) => { if (!window.visualViewport || window.visualViewport.scale <= 1.01) show(cur + dir); });
    }
  }

  /* ---------- Dónde estamos: al pulsar una sede, el mapa se mueve a ella ---------- */
  const sedeMap = document.getElementById('sedeMap');
  const sedeBtns = [...document.querySelectorAll('button[data-sede]')];
  if (sedeMap && sedeBtns.length) {
    sedeBtns.forEach((btn) => btn.addEventListener('click', () => {
      sedeMap.src = 'https://maps.google.com/maps?q=' + encodeURIComponent(btn.dataset.sede) + '&hl=' + T('es', 'en') + '&z=16&t=k&output=embed';
      sedeMap.title = T('Mapa: ', 'Map: ') + btn.dataset.sedeName;
      sedeBtns.forEach((b) => {
        const on = b.dataset.sede === btn.dataset.sede;   /* Remolinos aparece en Eurocontainer y en BOX */
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.closest('.sede').classList.toggle('is-active', on);
      });
      /* En el móvil el mapa queda arriba: se lleva a la vista si no se ve */
      const r = sedeMap.getBoundingClientRect();
      const top = (document.querySelector('.site-header') || { offsetHeight: 0 }).offsetHeight;
      if (r.top < top || r.bottom > window.innerHeight) {
        sedeMap.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }
    }));
  }

  /* ---------- «Otras sedes»: se cierra al pulsar fuera o con Esc, y solo una abierta ---------- */
  const sedesMore = [...document.querySelectorAll('.sedes-more')];
  if (sedesMore.length) {
    sedesMore.forEach((d) => d.addEventListener('toggle', () => {
      if (d.open) sedesMore.forEach((o) => { if (o !== d) o.open = false; });
      const sec = d.closest('section');
      if (sec) sec.classList.toggle('has-pop', sedesMore.some((o) => o.open && sec.contains(o)));
    }));
    document.addEventListener('click', (e) => {
      sedesMore.forEach((d) => { if (d.open && !d.contains(e.target)) d.open = false; });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      sedesMore.forEach((d) => { if (d.open) { d.open = false; d.querySelector('summary').focus(); } });
    });
  }

  /* ---------- vCard ---------- */
  const team = {
    jose:      { first: 'José Luis', last: 'Herrando',    full: 'José Luis Herrando',  role: 'Director de proyecto',           phone: '+34 659 481 773', email: 'jlherrando@boxis.es', hours: 'Lunes a viernes, 08:30–16:30' },
    alejandro: { first: 'Alejandro', last: 'Ballestín',   full: 'Alejandro Ballestín', role: 'Director de proyecto',           phone: '+34 683 223 203', email: 'aballestin@boxis.es', hours: 'Lunes a viernes, 08:30–16:30' },
    ruben:     { first: 'Rubén',     last: 'Ruiz Cañón',  full: 'Rubén Ruiz Cañón',    role: 'Delineante de diseño eléctrico y técnico de calidad', phone: '+34 659 341 288', email: 'rruiz@boxis.es',    hours: 'Lunes a viernes, 08:00–16:00' },
    elias:     { first: 'Elias',     last: 'El Gharib',   full: 'Elias El Gharib',     role: 'Delineante de diseño eléctrico y técnico de calidad', phone: '+34 686 672 707', email: 'egharib@boxis.es',  hours: 'Lunes a viernes, 08:00–16:00' },
    daniel:    { first: 'Daniel',    last: 'Errasti',     full: 'Daniel Errasti',      role: 'Delineante de diseño mecánico',                       phone: '+34 636 349 090', email: 'derrasti@boxis.es', hours: 'Lunes a viernes, 08:00–16:00' }
  };
  const ROLE_EN = {
    'Director de proyecto': 'Project Director',
    'Delineante de diseño eléctrico y técnico de calidad': 'Electrical Design Drafter & Quality Technician',
    'Delineante de diseño mecánico': 'Mechanical Design Drafter'
  };
  const esc = (v) => String(v || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

  document.querySelectorAll('[data-contact-id]').forEach((button) => {
    button.addEventListener('click', () => {
      const p0 = team[button.dataset.contactId];
      if (!p0) return;
      const p = EN ? { ...p0, role: ROLE_EN[p0.role] || p0.role, hours: p0.hours.replace('Lunes a viernes', 'Monday to Friday') } : p0;
      const lines = [
        'BEGIN:VCARD', 'VERSION:3.0',
        'N:' + esc(p.last) + ';' + esc(p.first) + ';;;',
        'FN:' + esc(p.full), 'ORG:BOX Integration Systems', 'TITLE:' + esc(p.role)
      ];
      lines.push(
        'TEL;TYPE=CELL:' + p.phone,
        'EMAIL;TYPE=WORK:' + p.email,
        'ADR;TYPE=WORK:;;Carretera Alagón–Tudela (A-126) km 44\\,900;Remolinos;Zaragoza;50637;' + T('España', 'Spain'),
        'URL:https://boxis.es/',
        'NOTE:' + esc(p.hours),
        'END:VCARD'
      );
      const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = p.full.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-') + '.vcf';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 1500);
    });
  });
})();
