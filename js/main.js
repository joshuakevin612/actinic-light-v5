/* Actinic Light — V5 "Aperture"
   One iris, many jobs:
   · loader: closed at ƒ/22, opens as the pictures load;
   · hero: scroll closes and reopens the iris on four lead pictures, with a live exposure HUD;
   · menu and project pages: the iris closes on the page and reopens on the new one;
   · contact: the iris stops down around "Let's make light."
   In between: a zoom through the letter I of LIGHT, a 3D fly-through of the work,
   a fields accordion and a split-flap board of clients.
   Navigation: a lens focus scale (∞ → 0.7 m) that slides under a fixed index mark. */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const P = window.PROJECTS || [];
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  const src = (id, f) => `assets/work/${id}/${f}.webp`;
  const pad = n => String(n).padStart(2, '0');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const lerp = (a, b, t) => a + (b - a) * t;

  gsap.registerPlugin(ScrollTrigger);

  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: .09 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  const scrollTo = (y, d = 1.8) => (lenis ? lenis.scrollTo(y, { duration: d, easing: t => 1 - Math.pow(1 - t, 4) }) : window.scrollTo(0, typeof y === 'number' ? y : $(y).offsetTop));

  /* ───────── The iris ───────── */
  const N = 8;
  const irisSvg = $('.iris'), blades = $('.iris__blades'), edgesG = $('.iris__edges');
  const NS = 'http://www.w3.org/2000/svg';
  const edges = Array.from({ length: N }, (_, i) => { const p = document.createElementNS(NS, 'path'); if (i % 2) p.classList.add('hi'); edgesG.append(p); return p; });
  let W = innerWidth, H = innerHeight;
  const S = { r: 0, rot: 0 };                     // driven by scroll
  const O = { on: true, r: 0, cx: .5, cy: .5 };   // driven by transitions (starts on: the loader)
  const maxR = (cx, cy) => Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)) / Math.cos(Math.PI / N) + 4;
  let lastKey = '';
  const drawIris = () => {
    const cx = (O.on ? O.cx : .5) * W, cy = (O.on ? O.cy : .5) * H;
    const R = maxR(cx, cy);
    const r = Math.max(0, Math.min(O.on ? O.r * R : S.r * R, R));
    const key = `${cx}|${cy}|${r.toFixed(1)}|${W}|${H}`;
    if (key === lastKey) return;
    lastKey = key;
    if (r >= R - .5) { irisSvg.classList.add('is-open'); return; }
    irisSvg.classList.remove('is-open');
    const rot = -Math.PI / 2 + (1 - r / R) * 1.25;
    const pts = Array.from({ length: N }, (_, i) => { const a = rot + i * 2 * Math.PI / N; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
    blades.setAttribute('d', `M-20 -20H${W + 20}V${H + 20}H-20Z M${pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L')}Z`);
    const L = (W + H) * 1.5;
    pts.forEach(([x, y], i) => {
      const d = rot + i * 2 * Math.PI / N - Math.PI / N + Math.PI / 2;
      edges[i].setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + L * Math.cos(d)).toFixed(1)} ${(y + L * Math.sin(d)).toFixed(1)}`);
    });
  };
  const sizeIris = () => { W = innerWidth; H = innerHeight; irisSvg.setAttribute('viewBox', `0 0 ${W} ${H}`); lastKey = ''; drawIris(); };
  sizeIris();
  addEventListener('resize', sizeIris);

  // Close on the page, run a swap, open on the new state.
  let busy = false;
  const irisSwap = (swap, at) => new Promise(res => {
    if (busy) return res();
    busy = true;
    lenis?.stop();
    Object.assign(O, { on: true, r: 1, cx: at ? at[0] / W : .5, cy: at ? at[1] / H : .5 });
    gsap.timeline({ onUpdate: drawIris, onComplete: () => { O.on = false; busy = false; lastKey = ''; drawIris(); res(); } })
      .to(O, { r: 0, duration: .75, ease: 'power3.in', onUpdate: drawIris })
      .add(() => swap())
      .to(O, { cx: .5, cy: .5, duration: .01 })
      .to(O, { r: 1, duration: 1.05, ease: 'expo.out', onUpdate: drawIris }, '+=.12');
  });

  // Small aperture icon on the menu button
  $('.ap__b').innerHTML = Array.from({ length: 6 }, (_, i) => {
    const a = i * Math.PI / 3, r = 7, x = 20 + r * Math.cos(a), y = 20 + r * Math.sin(a), d = a + Math.PI / 2 + Math.PI / 6;
    return `<path d="M${x.toFixed(2)} ${y.toFixed(2)}L${(x + 14 * Math.cos(d)).toFixed(2)} ${(y + 14 * Math.sin(d)).toFixed(2)}" />`;
  }).join('');

  /* ───────── HUD ───────── */
  const STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
  const hud = $('.hud');
  const hudF = $('[data-f]');
  const hudFrame = $('[data-hud-frame]'), hudTitle = $('[data-hud-title]'), hudMeta = $('[data-hud-meta]');
  const setF = open => { // open: 0 closed … 1 open
    const f = 1.4 / Math.max(.064, open);
    hudF.textContent = STOPS.reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a));
  };

  /* ───────── 1 Aperture sequence ───────── */
  const LEAD = [
    { id: 'mari', f: '07' },
    { id: 'mahaveer', f: '04' },
    { id: 'fishermen', f: '02' },
    { id: 'pijja', f: '04' },
  ];
  const K = LEAD.length;
  const leadWrap = $('.aperture__imgs');
  leadWrap.innerHTML = LEAD.map((l, i) => `<img src="${src(l.id, l.f)}" alt="${byId[l.id].title}, ${byId[l.id].cat.toLowerCase()}" ${i ? '' : 'fetchpriority="high" class="is-on"'} />`).join('');
  const leadImgs = $$('img', leadWrap);
  let leadIdx = -1;
  const setLead = i => {
    if (i === leadIdx) return;
    leadIdx = i;
    leadImgs.forEach((im, k) => im.classList.toggle('is-on', k === i));
    const l = LEAD[i], p = byId[l.id];
    hudFrame.textContent = `${pad(i + 1)} / ${pad(K)}`;
    hudTitle.textContent = p.title;
    hudMeta.textContent = `${p.cat} · ${p.client}`;
  };
  const WIN = .085;
  const heroOpen = p => {
    let open = 1;
    for (let j = 1; j < K; j++) {
      const t = (p - j / K) / WIN;
      if (Math.abs(t) < 1) open = Math.min(open, Math.pow(Math.abs(t), 1.35));
    }
    return open;
  };
  const heroST = ScrollTrigger.create({
    trigger: '.aperture', start: 'top top', end: `+=${K * 85}%`, pin: '.aperture__pin', scrub: true,
    onUpdate: self => {
      const p = self.progress;
      setLead(Math.min(K - 1, Math.floor(p * K + (p * K % 1 > .999 ? 1 : 0))));
      setF(heroOpen(p));
      leadImgs.forEach((im, k) => {
        const local = gsap.utils.clamp(0, 1, p * K - k);
        im.style.transform = `scale(${1.14 - local * .14})`;
      });
    },
    onLeave: () => gsap.to(hud, { autoAlpha: 0, duration: .4 }),
    onEnterBack: () => gsap.to(hud, { autoAlpha: 1, duration: .4 }),
  });
  gsap.to('.aperture__title .aperture__row > span', {
    yPercent: 110, stagger: .06, ease: 'power2.in',
    scrollTrigger: { trigger: '.aperture', start: 'top top', end: `+=${K * 85 * .18}%`, scrub: true },
  });
  gsap.to('.aperture__sub', { autoAlpha: 0, y: -30, ease: 'none', scrollTrigger: { trigger: '.aperture', start: 'top top', end: '+=40%', scrub: true } });

  /* ───────── 2 Through the I ───────── */
  const word = $('.through__word'), letterI = $('.through__i');
  // Layout offsets ignore transforms, so the origin stays on the stem of the I mid-zoom.
  const originI = () => `${letterI.offsetLeft + letterI.offsetWidth / 2}px ${letterI.offsetTop + letterI.offsetHeight * .5}px`; // offsetParent is the word itself
  gsap.set(word, { transformOrigin: originI() });
  ScrollTrigger.addEventListener('refreshInit', () => { gsap.set(word, { scale: 1 }); gsap.set(word, { transformOrigin: originI() }); });
  // The pin runs 100% longer than the animation: in that last stretch the water picture holds still
  // while the work section slides up over it (see the frosted glass below). The final hold keeps the
  // zoom and the water at the same scroll distances as before (they fill 230 of the 330%).
  gsap.timeline({ scrollTrigger: { trigger: '.through', start: 'top top', end: '+=330%', pin: '.through__pin', scrub: 1 } })
    .to(word, { scale: 70, duration: .58, ease: 'power4.in' }, .02)
    .to('.through__next', { clipPath: 'circle(75% at 50% 50%)', duration: .26, ease: 'power2.inOut' }, .6)
    .fromTo('.through__next img', { scale: 1.35 }, { scale: 1, duration: .4, ease: 'none' }, .6)
    .fromTo('.through__q', { y: 80, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .2, ease: 'power3.out' }, .72)
    .to({}, { duration: .5435 });
  gsap.from(word, { yPercent: 40, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.through', start: 'top 70%' } });

  /* Water → work: the water picture stays where it is; the work section comes up from the bottom
     over it as frosted glass (the water shows through, blurred), then turns solid as it lands.
     The section is pulled up by one screen (CSS) so it rises during the last stretch of the water pin. */
  const frost = $('.frost'), tunnelPin = $('.tunnel__pin');
  const frostState = { p: 1 };
  const paintFrost = () => {
    const p = frostState.p;
    const solid = gsap.utils.clamp(0, 1, (p - .55) / .45);            // glass until halfway, then fills in
    frost.style.setProperty('--solid', (.18 + .82 * solid * solid).toFixed(3));
    frost.style.setProperty('--blur', (p >= 1 ? 0 : 26 * (1 - solid * .6)).toFixed(1) + 'px');
    frost.style.setProperty('--round', (28 * (1 - p)).toFixed(1) + 'px');
    frost.style.setProperty('--edge', (.35 * (1 - solid)).toFixed(3));
    tunnelPin.style.opacity = (.35 + .65 * gsap.utils.clamp(0, 1, (p - .35) / .65)).toFixed(3);
  };
  gsap.to(frostState, { p: 1, ease: 'none', onUpdate: paintFrost, immediateRender: false,
    startAt: { p: 0 },
    scrollTrigger: { trigger: '.tunnel', start: 'top bottom', end: 'top top', scrub: true,
      onLeaveBack: () => { frostState.p = 0; paintFrost(); } } });
  paintFrost();

  /* ───────── 3 Tunnel ───────── */
  const featured = P.filter(p => p.featured);
  const world = $('.tunnel__world');
  const GAP = 1100;
  const slides = featured.map((p, i) => {
    const [f, w, h] = p.img[0];
    const el = document.createElement('div');
    el.className = 'slide';
    el.innerHTML = `<button data-open="${p.id}" aria-label="Open ${p.title}"><img src="${src(p.id, f)}" alt="${p.title}" loading="lazy" /></button><span class="mono">${pad(i + 1)} — ${p.title}</span>`;
    world.append(el);
    const side = i % 2 ? 1 : -1;
    return { el, p, ratio: h / w, side, jitter: gsap.utils.random(-.08, .08), z: -i * GAP };
  });
  $('[data-tunnel-total]').textContent = pad(featured.length);
  const layoutSlides = () => {
    const base = Math.min(W * .3, 460);
    slides.forEach(s => {
      const w = s.ratio > 1.1 ? base * .78 : base;
      s.w = w; s.h = w * s.ratio;
      s.x = s.side * W * (W < 860 ? .12 : .2) - w / 2;
      s.y = s.jitter * H - s.h / 2;
      Object.assign(s.el.style, { width: w + 'px', height: s.h + 'px' });
    });
  };
  layoutSlides();
  addEventListener('resize', layoutSlides);
  const tTitle = $('[data-tunnel-title]'), tMeta = $('[data-tunnel-meta]'), tN = $('[data-tunnel-n]');
  let tIdx = 0;
  const setTunnel = i => {
    if (i === tIdx) return;
    const dir = i > tIdx ? 1 : -1; tIdx = i;
    const p = featured[i];
    gsap.timeline()
      .to([tTitle, tMeta], { yPercent: -60 * dir, autoAlpha: 0, duration: .18, ease: 'power2.in' })
      .add(() => { tTitle.textContent = p.title; tMeta.textContent = `${p.cat} · ${p.year}`; tN.textContent = pad(i + 1); })
      .fromTo([tTitle, tMeta], { yPercent: 60 * dir, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: .4, ease: 'expo.out', stagger: .04 });
  };
  const renderTunnel = p => {
    const cam = 700 + p * (slides.length - 1) * GAP;
    slides.forEach(s => {
      const z = s.z + cam - 700;
      let o = 1;
      if (z > 200) o = 1 - (z - 200) / 500;
      else if (z < -3800) o = 0;
      else if (z < -2400) o = 1 - (-2400 - z) / 1400;
      s.el.style.opacity = Math.max(0, Math.min(1, o));
      s.el.style.visibility = o <= 0 ? 'hidden' : 'visible';
      s.el.style.transform = `translate3d(${s.x}px, ${s.y}px, ${z}px)`;
      s.el.style.pointerEvents = z > -900 && z < 300 ? 'auto' : 'none';
    });
    setTunnel(Math.min(slides.length - 1, Math.max(0, Math.round(p * (slides.length - 1)))));
  };
  renderTunnel(0);
  ScrollTrigger.create({
    trigger: '.tunnel', start: 'top top', end: `+=${slides.length * 55}%`, pin: '.tunnel__pin', scrub: true,
    onUpdate: self => renderTunnel(self.progress),
  });
  if (fine) {
    const space = $('.tunnel__space');
    $('.tunnel__pin').addEventListener('pointermove', e => {
      gsap.to(space, { perspectiveOrigin: `${50 + (e.clientX / W - .5) * -16}% ${50 + (e.clientY / H - .5) * -16}%`, duration: 1.2, ease: 'power3' });
    });
  }

  /* ───────── 4 Fields accordion ───────── */
  const FIELDS = [
    ['Portrait', 'vairamuthu', '01', 'Poets, directors and leaders in controlled studio light.', 'Vairamuthu · Mari Selvaraj'],
    ['Campaign', 'campa', '01', 'Ajith Kumar for Campa Energy, on the track at Sepang, Malaysia.', 'Campa · Reliance'],
    ['Fashion', 'mahaveer', '01', 'Silk in rich interiors and garden daylight; menswear with an edge.', 'Mahaveers · WIV'],
    ['Food', 'pijja', '03', 'Fire, spice and the cheese pull, each dish on its own set.', 'Pijja · Radisson Blu'],
    ['Product', 'vkf', '02', 'Seals, rings and gaskets with the precision of a catalogue still life.', 'VK Fasteners · Fleur Colonie'],
    ['Hospitality', 'grt', '01', 'Lobbies and lounges, photographed for how they feel to walk into.', 'GRT Hotels & Resorts'],
    ['Industrial', 'insaplex', '07', 'Machines, test labs and the people who run them.', 'Insaplex'],
  ];
  const row = $('.fields__row');
  row.innerHTML = FIELDS.map(([n, id, f, t, who], i) => `
    <button class="fold${i === 0 ? ' is-open' : ''}" data-fold="${id}" aria-expanded="${i === 0}">
      <img src="${src(id, f)}" alt="" loading="lazy" />
      <span class="fold__n mono">${pad(i + 1)}</span>
      <span class="fold__v">${n}</span>
      <span class="fold__body"><h3>${n}</h3><p>${t}</p><p class="mono">${who} — open ↗</p></span>
    </button>`).join('');
  const folds = $$('.fold', row);
  const openFold = f => folds.forEach(x => { x.classList.toggle('is-open', x === f); x.setAttribute('aria-expanded', x === f); });
  folds.forEach(f => {
    if (fine) f.addEventListener('pointerenter', () => openFold(f));
    f.addEventListener('focus', () => openFold(f));
    f.addEventListener('click', e => {
      if (!f.classList.contains('is-open')) { openFold(f); return; }
      openProject(f.dataset.fold, [e.clientX, e.clientY]);
    });
  });
  gsap.from(folds, { yPercent: 30, autoAlpha: 0, duration: 1.2, stagger: .07, ease: 'expo.out', scrollTrigger: { trigger: row, start: 'top 80%' } });

  /* ───────── 5 Split-flap board ───────── */
  const C = window.CLIENTS || [];
  $('[data-client-list]').innerHTML = C.map(c => `<li>${c}</li>`).join('');
  const ROWS = W < 860 ? 8 : 10, CH = W < 860 ? 14 : 24;
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&·';
  const rowsWrap = $('.board__rows');
  rowsWrap.innerHTML = Array.from({ length: ROWS }, () => `
    <div class="brow"><span class="brow__no">--</span><span class="flaps">${'<span class="flap"></span>'.repeat(CH)}</span></div>`).join('');
  const brows = $$('.brow', rowsWrap);
  const flapTo = (cell, target, delay) => {
    let n = 4 + Math.floor(Math.random() * 6);
    setTimeout(function step() {
      cell.classList.remove('is-flip'); void cell.offsetWidth; cell.classList.add('is-flip');
      if (n-- > 0) { cell.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]; setTimeout(step, 55); }
      else cell.textContent = target === ' ' ? '' : target;
    }, delay);
  };
  let page = 0;
  const showPage = () => {
    brows.forEach((r, k) => {
      const idx = (page * ROWS + k) % C.length;
      const name = C[idx].toUpperCase().replace(/[’']/g, '').slice(0, CH).padEnd(CH, ' ');
      $('.brow__no', r).textContent = pad(idx + 1);
      $$('.flap', r).forEach((cell, c) => flapTo(cell, name[c], k * 70 + c * 22));
    });
    page = (page + 1) % Math.ceil(C.length / ROWS);
  };
  let boardTimer = null;
  ScrollTrigger.create({
    trigger: '.board', start: 'top 70%', end: 'bottom top',
    onToggle: self => {
      clearInterval(boardTimer);
      if (self.isActive) { showPage(); boardTimer = setInterval(showPage, 4200); }
    },
  });

  /* ───────── 6 About: the portrait opens like an aperture ───────── */
  const pic = $('.about__pic img');
  const oct = { r: 0, rot: 0 };
  const octPoly = () => {
    const pts = Array.from({ length: 8 }, (_, i) => { const a = oct.rot + i * Math.PI / 4; return `${(50 + oct.r * Math.cos(a)).toFixed(2)}% ${(50 + oct.r * Math.sin(a)).toFixed(2)}%`; });
    pic.style.clipPath = `polygon(${pts.join(',')})`;
  };
  gsap.timeline({ scrollTrigger: { trigger: '.about', start: 'top 75%', end: 'center 55%', scrub: 1 }, onUpdate: octPoly })
    .fromTo(oct, { r: 0, rot: 1.2 }, { r: 78, rot: 0, ease: 'power2.out', onUpdate: octPoly }, 0)
    .fromTo(pic, { scale: 1.3, filter: 'grayscale(1) contrast(1.08)' }, { scale: 1, filter: 'grayscale(0) contrast(1)', ease: 'none' }, 0);

  /* ───────── 7 Contact: stop down ───────── */
  const contactST = ScrollTrigger.create({ trigger: '.contact', start: 'top top', end: '+=120%', pin: '.contact__pin', scrub: true });
  gsap.from('.contact__h span', { yPercent: 100, autoAlpha: 0, stagger: .08, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.contact', start: 'top 40%' } });

  // Scroll-driven iris state, read every frame
  gsap.ticker.add(() => {
    const hp = heroST.progress;
    const heroLive = hp > 0 && hp < 1;
    let open = heroLive ? heroOpen(hp) : 1;
    const cp = contactST.progress;
    if (cp > 0) {
      const target = (Math.min(W, H) * (W < 860 ? .62 : .5)) / maxR(W / 2, H / 2);
      open = Math.min(open, lerp(1, target, gsap.parseEase('power2.out')(cp)));
    }
    S.r = document.body.classList.contains('is-overlay') ? 1 : open; // menu/project: scroll iris stays out of the way
    if (!O.on) drawIris();
  });

  /* ───────── Focus-scale navigation ───────── */
  const secs = $$('[data-stop]');
  const SP = W < 860 ? 120 : 180;
  const marks = $('.scale__marks');
  marks.innerHTML = secs.map((s, i) => `<li style="left:${i * SP}px"><button data-go="${i}"><b>${s.dataset.stop}${s.dataset.stop === '∞' ? '' : '<small style="font-size:.55em"> m</small>'}</b><span class="mono">${s.dataset.name}</span></button></li>`).join('');
  Object.assign($('.scale__ticks').style, { width: (secs.length - 1) * SP + 400 + 'px' });
  const ruler = $('.scale__ruler');
  let tops = [];
  const measureTops = () => { tops = secs.map(s => s.getBoundingClientRect().top + scrollY); };
  ScrollTrigger.addEventListener('refresh', measureTops);
  measureTops();
  let lastOn = -1;
  const rulerX = gsap.quickTo(ruler, 'x', { duration: .6, ease: 'power3' });
  gsap.ticker.add(() => {
    const y = scrollY + H * .35;
    let idx = 0;
    for (let j = 0; j < tops.length; j++) {
      if (y >= tops[j]) {
        const next = tops[j + 1] ?? (document.documentElement.scrollHeight);
        idx = j + Math.min(1, (y - tops[j]) / Math.max(1, next - tops[j]));
      }
    }
    idx = Math.min(secs.length - 1, idx);
    rulerX(-idx * SP);
    const on = Math.round(idx);
    if (on !== lastOn) { lastOn = on; $$('li', marks).forEach((li, k) => li.classList.toggle('is-on', k === on)); }
  });
  marks.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) scrollTo(tops[+b.dataset.go] + (b.dataset.go === '0' ? 0 : 2)); });

  // The contact frame sits above the iris; hide it while the menu or a project covers the page.
  const syncOverlay = () => document.body.classList.toggle('is-overlay', menuOpen || !!projOpen);

  /* ───────── Menu ───────── */
  const menu = $('.menu'), menuBtn = $('.top__menu');
  $('.menu__list').innerHTML = secs.map((s, i) => `<li><a href="#" data-go="${i}"><span class="f">${s.dataset.stop}${s.dataset.stop === '∞' ? '' : ' m'}</span><span class="n">${s.dataset.name}</span><span class="arr">↗</span></a></li>`).join('');
  let menuOpen = false;
  const setMenu = open => {
    menuOpen = open;
    menuBtn.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-hidden', !open);
    $('.top__menu-t').textContent = open ? 'Close' : 'Menu';
    menu.style.visibility = open ? 'visible' : 'hidden';
    syncOverlay();
    if (open) gsap.fromTo('.menu__list .n', { yPercent: 100 }, { yPercent: 0, duration: 1.1, stagger: .05, ease: 'expo.out', delay: .2 });
  };
  const btnCenter = () => { const r = $('.ap').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  menuBtn.addEventListener('click', () => {
    const to = !menuOpen;
    irisSwap(() => setMenu(to), btnCenter()).then(() => { if (!to && !projOpen) lenis?.start(); if (to) $('.menu__list a')?.focus({ preventScroll: true }); });
  });
  $('.menu__list').addEventListener('click', e => {
    const a = e.target.closest('[data-go]'); if (!a) return;
    e.preventDefault();
    const i = +a.dataset.go;
    irisSwap(() => { setMenu(false); lenis ? lenis.scrollTo(tops[i] + (i ? 2 : 0), { immediate: true, force: true }) : window.scrollTo(0, tops[i]); }, [e.clientX, e.clientY]).then(() => lenis?.start());
  });
  $('.top__brand').addEventListener('click', e => { e.preventDefault(); scrollTo(0, 2.4); });

  /* ───────── Project ───────── */
  const proj = $('.project');
  let projOpen = null, lastFocus = null;
  const fill = p => {
    const i = P.indexOf(p);
    $('.project__hero img').src = src(p.id, p.img[0][0]);
    $('.project__hero img').alt = p.title;
    $('.project__k').textContent = `${pad(i + 1)} / ${pad(P.length)} — ${p.cat}${p.place ? ' · ' + p.place : ''}`;
    $('.project__title').textContent = p.title;
    $('.project__note').textContent = p.note;
    $('.project__meta').innerHTML = [['Client', p.client], ['Field', p.cat], ['Year', p.year], ['Frames', pad(p.img.length)]].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    $('.project__frames').innerHTML = p.img.slice(1).map(([f, w, h], k) => `<img src="${src(p.id, f)}" width="${w}" height="${h}" alt="${p.title}, frame ${k + 2}" loading="lazy" />`).join('');
    const nx = P[(i + 1) % P.length];
    $('.project__next').dataset.open = nx.id;
    $('.project__next b').textContent = nx.title;
    $('.project__scroll').scrollTop = 0;
  };
  function openProject(id, at) {
    const p = byId[id]; if (!p) return;
    if (!projOpen) lastFocus = document.activeElement;
    // Back closes the project instead of leaving the site; "Next" replaces the entry.
    if (projOpen) history.replaceState({ p: id }, '', '#project-' + id);
    else history.pushState({ p: id }, '', '#project-' + id);
    irisSwap(() => {
      fill(p); projOpen = id;
      proj.style.visibility = 'visible'; proj.setAttribute('aria-hidden', 'false'); syncOverlay();
      gsap.fromTo('.project__hero img', { scale: 1.25 }, { scale: 1, duration: 1.8, ease: 'expo.out', delay: .1 });
      gsap.fromTo('.project__title', { yPercent: 40, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.2, ease: 'expo.out', delay: .3 });
    }, at).then(() => $('.project__close').focus({ preventScroll: true }));
  }
  const closeProject = () => {
    if (!projOpen) return;
    if (history.state?.p) history.replaceState(null, '', location.pathname + location.search);
    irisSwap(() => { projOpen = null; proj.style.visibility = 'hidden'; proj.setAttribute('aria-hidden', 'true'); syncOverlay(); })
      .then(() => { if (!menuOpen) lenis?.start(); lastFocus?.focus?.({ preventScroll: true }); });
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-open]'); if (!t) return;
    e.preventDefault();
    openProject(t.dataset.open, [e.clientX || W / 2, e.clientY || H / 2]);
  });
  const requestClose = () => (history.state?.p ? history.back() : closeProject());
  addEventListener('popstate', () => { if (projOpen && !history.state?.p) closeProject(); });
  $('.project__close').addEventListener('click', requestClose);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || busy) return;
    if (projOpen) requestClose();
    else if (menuOpen) menuBtn.click();
  });
  $('[data-year]').textContent = new Date().getFullYear();

  /* ───────── Loader: ƒ/22 → open ───────── */
  const lead0 = leadImgs[0];
  gsap.set(hud, { autoAlpha: 1 });
  gsap.set('.aperture__title .aperture__row > span', { yPercent: 110 });
  gsap.set('.aperture__sub', { autoAlpha: 0 });
  gsap.set(['.top', '.scale'], { autoAlpha: 0 });
  hudF.textContent = 22;
  const loadOne = img => (img.complete && img.naturalWidth ? Promise.resolve() : new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }));
  let stepI = STOPS.length - 1;
  const stepper = setInterval(() => { if (stepI > 4) hudF.textContent = STOPS[--stepI]; }, 260);
  Promise.race([Promise.all([loadOne(lead0), document.fonts?.ready]), new Promise(r => setTimeout(r, 4500))]).then(() => {
    clearInterval(stepper);
    setLead(0);
    ScrollTrigger.refresh();
    measureTops();
    O.r = .02;
    const tl = gsap.timeline({ delay: .4 });
    tl.to(O, { r: .16, duration: .5, ease: 'power2.out', onUpdate: () => { drawIris(); setF(O.r); } })
      .to(O, { r: 1, duration: 1.7, ease: 'expo.inOut', onUpdate: () => { drawIris(); setF(O.r); } }, '+=.25')
      .fromTo(lead0, { scale: 1.45 }, { scale: 1.14, duration: 2.4, ease: 'expo.out' }, '<.2')
      .to('.aperture__title .aperture__row > span', { yPercent: 0, duration: 1.4, stagger: .1, ease: 'expo.out' }, '-=1.4')
      .to('.aperture__sub', { autoAlpha: 1, duration: 1 }, '-=1')
      .to(['.top', '.scale'], { autoAlpha: 1, duration: .8 }, '-=1')
      .add(() => {
        O.on = false; lastKey = ''; drawIris();
        document.body.classList.remove('is-loading');
        lenis?.start();
        const y = window.scrollMemory?.y;   // Back button: return to where the visitor was
        if (y) { ScrollTrigger.refresh(); measureTops(); lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y); ScrollTrigger.update(); }
      });
  });
  addEventListener('load', () => { ScrollTrigger.refresh(); measureTops(); });
  document.fonts?.ready.then(() => { ScrollTrigger.refresh(); measureTops(); });
})();

/* Section changes: each section rises over the last one (handoff, js/guards.js). */
handoff(['.fields', '.board', '.about'].map(s => document.querySelector(s)));   // the work section has its own frosted-glass entrance

