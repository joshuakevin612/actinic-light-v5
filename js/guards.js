/* Shared by every version of the site. Load before main.js.

   1. hoverWatch(selector, onEnter, onLeave)
      Hover previews (an image or label that follows the mouse) must show only while
      the pointer is really over their target. Browsers do not reliably send
      pointerleave / mouseleave when the page scrolls under a still mouse, or when a
      pinned section moves content, so the preview used to stay stuck on screen.
      Instead of trusting enter/leave events, we ask the page what is under the
      pointer after every pointer move, every scroll and, while something is shown,
      every frame. onLeave(el, next) gets the element being entered next, or null.

   2. scrollMemory
      · A reload, or a fresh visit, always starts at the top.
      · Coming back with the browser's Back / Forward button returns to exactly
        where the visitor was (saved on pagehide, per page).
      main.js reads scrollMemory.y once its pinned sections are measured.

   3. followWithin and 4. handoff: see below. */
(() => {
  'use strict';

  window.hoverWatch = (selector, onEnter, onLeave) => {
    if (!matchMedia('(pointer: fine)').matches) return { check() {}, clear() {} };
    let cur = null, ptr = null, raf = 0;
    const check = () => {
      raf = 0;
      const hit = ptr ? document.elementFromPoint(ptr.x, ptr.y) : null;
      const t = hit ? hit.closest(selector) : null;
      if (t === cur) return;
      const prev = cur;
      cur = t;
      if (prev) onLeave(prev, t);
      if (t) onEnter(t, prev);
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(check); };
    addEventListener('pointermove', e => { ptr = { x: e.clientX, y: e.clientY }; queue(); }, { passive: true });
    addEventListener('scroll', queue, { passive: true });
    addEventListener('wheel', queue, { passive: true });
    const gone = () => { ptr = null; queue(); };
    document.documentElement.addEventListener('pointerleave', gone);
    addEventListener('blur', gone);
    document.addEventListener('visibilitychange', () => document.hidden && gone());
    (function loop() { if (cur) check(); requestAnimationFrame(loop); })();
    return { check: queue, clear() { const prev = cur; cur = null; if (prev) onLeave(prev, null); } };
  };

  /* 3. followWithin(el, bounds, { set, centred })
     A preview that sits right on the mouse but never shows outside its own section.
     The preview is centred on the pointer (set(x, y) moves it, usually gsap.quickTo;
     `centred: true` if its CSS already centres it on its x/y). Instead of pushing it
     away from the mouse near a section edge, it is placed in a full-screen layer that
     is clipped to the section's box, so any part crossing into the next section is
     simply cut off. */
  window.followWithin = (el, bounds, { set, centred = false }) => {
    const layer = document.createElement('div');
    layer.className = 'follow-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${getComputedStyle(el).zIndex || 40};`;
    el.parentNode.insertBefore(layer, el);
    layer.appendChild(el);
    el.style.position = 'absolute';
    let ptr = null;
    const clip = () => {
      const b = bounds.getBoundingClientRect();
      layer.style.clipPath = `inset(${Math.max(0, b.top)}px ${Math.max(0, innerWidth - b.right)}px ${Math.max(0, innerHeight - b.bottom)}px ${Math.max(0, b.left)}px)`;
    };
    const run = () => {
      clip();
      if (!ptr) return;
      const ox = centred ? 0 : el.offsetWidth / 2, oy = centred ? 0 : el.offsetHeight / 2;
      set(ptr.x - ox, ptr.y - oy, ptr);
    };
    addEventListener('pointermove', e => { ptr = { x: e.clientX, y: e.clientY }; run(); }, { passive: true });
    addEventListener('scroll', clip, { passive: true });
    addEventListener('resize', clip);
    clip();
    return run;
  };

  /* 4. handoff(sections)
     Section changes without a hard edge: the incoming section rises as a rounded
     panel and opens out to full width, while the section it covers sinks back into
     shadow. Styles are cleared once a section is in place,
     so pinned (position: fixed) content inside it is never disturbed. */
  window.handoff = list => {
    if (!window.gsap || !window.ScrollTrigger || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const secs = list.filter(Boolean);
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const bgOf = s => { const c = getComputedStyle(s).backgroundColor; return /rgba\(.*,\s*0\)$|transparent/.test(c) ? bodyBg : c; };
    secs.forEach((s, i) => {
      if (getComputedStyle(s).position === 'static') s.style.position = 'relative';
      s.style.isolation = 'isolate';
      // a section with no background of its own takes the page colour, so it reads as a panel
      if (bgOf(s) === bodyBg && getComputedStyle(s).backgroundImage === 'none') s.style.backgroundColor = bodyBg;
      const prev = secs[i - 1];
      if (!prev) return;
      let veil = prev.querySelector(':scope > .handoff-veil');
      if (!veil) {
        veil = document.createElement('div');
        veil.className = 'handoff-veil';
        veil.setAttribute('aria-hidden', 'true');
        veil.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2147483000;opacity:0;';
        prev.appendChild(veil);
      }
      veil.style.background = '#000';                       // the covered section sinks into shadow
      const side = innerWidth < 700 ? 3 : 6;
      // The strips beside the rising panel show the page behind it, so the page takes the
      // covered section's (darkening) colour for the length of the change.
      const rgb = (bgOf(prev).match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
      const shade = k => `rgb(${rgb.map(c => Math.round(c * (1 - k))).join(',')})`;
      ScrollTrigger.create({
        trigger: s, start: 'top bottom', end: 'top 12%', scrub: true,
        onUpdate: ({ progress: p }) => {
          const e = p * p * (3 - 2 * p);                        // smooth, so the panel shape stays readable
          s.style.clipPath = p >= 1 || p <= 0 ? '' :
            `inset(0% ${(side * (1 - e)).toFixed(2)}% 0% ${(side * (1 - e)).toFixed(2)}% round ${(48 * (1 - e)).toFixed(1)}px ${(48 * (1 - e)).toFixed(1)}px 0 0)`;
          veil.style.opacity = (p * .55).toFixed(3);
          document.body.style.backgroundColor = p > 0 && p < 1 ? shade(p * .55) : '';
        },
        onLeave: () => { s.style.clipPath = ''; veil.style.opacity = '.55'; document.body.style.backgroundColor = ''; },
        onLeaveBack: () => { s.style.clipPath = ''; veil.style.opacity = '0'; document.body.style.backgroundColor = ''; },
      });
    });
  };

  const KEY = 'scrollY:' + location.pathname;
  const nav = performance.getEntriesByType('navigation')[0];
  const back = nav ? nav.type === 'back_forward' : performance.navigation?.type === 2;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const reload = nav ? nav.type === 'reload' : performance.navigation?.type === 1;
  // On reload, a project left open in the address bar (#project-… / #work/…) is dropped,
  // so the page starts at the top. A shared link to a project still opens it.
  if (reload && /^#(project-|work\/)/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  const saved = back ? Number(sessionStorage.getItem(KEY)) || 0 : 0;
  if (!back) sessionStorage.removeItem(KEY);
  window.scrollTo(0, 0);
  // Some browsers still restore the old position on reload once the page has loaded;
  // undo that unless this visit came from Back / Forward.
  if (!back) addEventListener('load', () => { window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0)); });
  addEventListener('pagehide', () => sessionStorage.setItem(KEY, String(Math.round(scrollY))));
  window.scrollMemory = { y: saved, back };
})();
