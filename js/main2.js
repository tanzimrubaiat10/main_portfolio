/* ==========================================================================
   RT WebSpace — Shared script
   --------------------------------------------------------------------------
   Every module checks for its own markup, so this one file can be loaded
   on every page. Page-specific modules simply do nothing when absent.
   ========================================================================== */
(() => {
  'use strict';

  const doc = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------------------------------------------------------------- Intro
     First visit on Home: handwritten HELLO draws (skippable), then RT mark + loading bar.
     Subsequent page loads / subpages: skips HELLO, shows unskippable RT loading bar. */
  function initIntro() {
    const intro = $('#intro');
    const markReady = () => document.body.classList.add('is-ready');
    if (!intro) { markReady(); return; }

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      try { sessionStorage.setItem('rtws_visited', '1'); } catch (e) {}
      intro.classList.add('is-leaving');
      intro.setAttribute('aria-hidden', 'true');
      doc.classList.remove('intro-active');
      markReady();
      setTimeout(() => intro.classList.add('is-done'), reduceMotion.matches ? 0 : 1100);
    };

    if (reduceMotion.matches) {
      intro.classList.add('is-done');
      intro.setAttribute('aria-hidden', 'true');
      markReady();
      return;
    }

    const hello = $('[data-intro-hello]', intro);
    const mark = $('[data-intro-mark]', intro);
    const progress = $('[data-intro-progress]', intro);
    const bar = progress ? progress.firstElementChild : null;
    const skipBtn = $('[data-intro-skip]', intro);

    let hasVisited = false;
    try { hasVisited = sessionStorage.getItem('rtws_visited') === '1'; } catch (e) {}

    // Play the cursive HELLO + allow skipping only on the very first visit to Home
    const isHome = !!hello && !hasVisited;

    doc.classList.add('intro-active');

    if (isHome) {
      if (skipBtn) skipBtn.addEventListener('click', finish);
      document.addEventListener('keydown', function onKey(e) {
        if (e.key === 'Escape') { finish(); document.removeEventListener('keydown', onKey); }
      });
    } else {
      if (skipBtn) skipBtn.style.display = 'none';
    }

    setTimeout(finish, isHome ? 7500 : 2500);

    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    const pageLoaded = document.readyState === 'complete'
      ? Promise.resolve()
      : new Promise((r) => window.addEventListener('load', r, { once: true }));

    const run = async () => {
      if (isHome) {
        await wait(120);
        hello.classList.add('is-drawing');
        await wait(2000);
        if (finished) return;

        hello.classList.add('is-out');
        await wait(450);
      } else if (hello) {
        hello.style.display = 'none';
      }

      if (mark) mark.classList.add('is-in');
      if (progress) progress.classList.add('is-in');
      await wait(60);

      if (bar) bar.style.transform = 'scaleX(0.45)';
      await Promise.all([fontsReady, wait(isHome ? 420 : 180)]);

      if (bar) bar.style.transform = 'scaleX(0.85)';
      await Promise.all([pageLoaded, wait(isHome ? 450 : 180)]);

      if (bar) bar.style.transform = 'scaleX(1)';
      await wait(isHome ? 550 : 240);
      finish();
    };
    run();
  }
  /* ------------------------------------------------------------ Header */
  function initHeader() {
    const header = $('[data-header]');
    if (!header) return;
    const update = () => header.classList.toggle('is-solid', window.scrollY > 40);
    update();
    window.addEventListener('scroll', update, { passive: true });
  }

  /* ------------------------------------------------------- Mobile menu */
  function initMenu() {
    const toggle = $('[data-menu-toggle]');
    const menu = $('[data-mobile-menu]');
    if (!toggle || !menu) return;
    const label = $('.menu-toggle__label', toggle);

    const focusables = () => $$('a, button', menu).concat(toggle);

    const open = () => {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('is-open'));
      toggle.setAttribute('aria-expanded', 'true');
      label.textContent = 'Close';
      document.body.classList.add('menu-open');
      $('a', menu).focus();
    };
    const close = (returnFocus = true) => {
      menu.classList.remove('is-open');
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      label.textContent = 'Menu';
      document.body.classList.remove('menu-open');
      if (returnFocus) toggle.focus();
    };
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

    toggle.addEventListener('click', () => (isOpen() ? close() : open()));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) close(false); });
    document.addEventListener('keydown', (e) => {
      if (!isOpen()) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {                         // keep focus inside the open menu
        const items = focusables();
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    window.matchMedia('(min-width: 64em)').addEventListener('change', (e) => { if (e.matches && isOpen()) close(false); });
  }

  /* ------------------------------------------------- Rotating identity */
  function initIdentity() {
    const el = $('[data-identity]');
    if (!el) return;
    const roles = (el.dataset.roles || '').split('|').filter(Boolean);
    if (roles.length < 2 || reduceMotion.matches) return;

    let i = 0;
    const type = async (text) => {
      for (let n = el.textContent.length; n > 0; n--) { el.textContent = el.textContent.slice(0, -1); await wait(28); }
      for (let n = 1; n <= text.length; n++) { el.textContent = text.slice(0, n); await wait(55); }
    };
    const loop = async () => {
      await wait(2600);
      if (!document.hidden) { i = (i + 1) % roles.length; await type(roles[i]); }
      loop();
    };
    loop();
  }

  /* -------------------------------------------------- Scroll reveals */
  function initReveals() {
    const items = $$('[data-reveal]');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    items.forEach((el) => io.observe(el));
  }

  /* ------------------------------------- Manifesto word-by-word light */
  function initWords() {
    const el = $('[data-words]');
    if (!el) return;
    const accents = new Set(['creativity', 'design', 'technology', 'function', 'place:']);
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => {
      const accent = accents.has(w.toLowerCase().replace(/[^a-z:]/g, '')) ? ' word--accent' : '';
      return `<span class="word${accent}">${w}</span>`;
    }).join(' ');
    const spans = $$('.word', el);
    if (reduceMotion.matches) { spans.forEach((s) => s.classList.add('is-lit')); return; }

    let ticking = false;
    const update = () => {
      ticking = false;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const progress = Math.min(1, Math.max(0, (vh * 0.85 - rect.top) / (rect.height + vh * 0.35)));
      const lit = Math.round(progress * spans.length);
      spans.forEach((s, idx) => s.classList.toggle('is-lit', idx < lit));
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ------------------------------------------ Hero contour artwork
     Lightweight canvas: topographic lines drifting slowly, reacting
     gently to the pointer. Pauses off-screen and when the tab is hidden. */
  function initContour() {
    const canvas = $('[data-contour]');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, t = 0, running = false, raf = 0;
    const pointer = { x: 0.6, y: 0.4, tx: 0.6, ty: 0.4 };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const lines = 26;
      const step = Math.max(6, w / 60);
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      for (let i = 0; i < lines; i++) {
        const baseY = (h / (lines - 1)) * i;
        ctx.beginPath();
        for (let x = -step; x <= w + step; x += step) {
          const nx = x / w, ny = baseY / h;
          const dx = nx - pointer.x, dy = ny - pointer.y;
          const bump = Math.exp(-(dx * dx + dy * dy) * 9) * h * 0.09;
          const y = baseY
            + Math.sin(nx * 5 + t * 0.6 + i * 0.35) * h * 0.012
            + Math.sin(nx * 11 - t * 0.4 + i * 0.12) * h * 0.006
            - bump;
          x === -step ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        const accent = i === 9;
        ctx.strokeStyle = accent ? 'rgba(82,125,175,0.85)' : (i % 5 === 0 ? 'rgba(184,149,98,0.55)' : 'rgba(243,233,213,0.16)');
        ctx.lineWidth = accent ? 1.2 : 1;
        ctx.stroke();
      }
    };

    const loop = () => { t += 0.012; draw(); raf = requestAnimationFrame(loop); };
    const start = () => { if (!running && !reduceMotion.matches) { running = true; raf = requestAnimationFrame(loop); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(canvas);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    if (finePointer.matches) {
      canvas.parentElement.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        pointer.tx = (e.clientX - r.left) / r.width;
        pointer.ty = (e.clientY - r.top) / r.height;
      });
    }
  }

  /* --------------------------------------------- Project tilt (desktop) */
  function initTilt() {
    if (!finePointer.matches || reduceMotion.matches) return;
    $$('[data-tilt]').forEach((card) => {
      const frame = $('.browser', card);
      if (!frame) return;
      card.addEventListener('pointermove', (e) => {
        const r = frame.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        frame.style.transform = `perspective(1200px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg)`;
      });
      card.addEventListener('pointerleave', () => { frame.style.transform = ''; });
    });
  }

  /* ---------------------------------------------- Custom cursor (desktop) */
  function initCursor() {
    const cursor = $('[data-cursor-el]');
    if (!cursor || !finePointer.matches || reduceMotion.matches) return;
    document.body.classList.add('has-cursor');
    let x = -100, y = -100, cx = x, cy = y;

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      const view = e.target.closest('[data-cursor="view"]');
      const link = !view && e.target.closest('a, button, [role="button"]');
      cursor.classList.toggle('is-view', !!view);
      cursor.classList.toggle('is-link', !!link);
      cursor.classList.remove('is-hidden');
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));

    const render = () => {
      cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      requestAnimationFrame(render);
    };
    render();
  }

  /* ------------------------------------------ Gentle parallax
     [data-parallax="0.08"] drifts an element by a fraction of its
     distance from the viewport centre. Skipped for reduced motion. */
  function initParallax() {
    const items = $$('[data-parallax]');
    if (!items.length || reduceMotion.matches) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const vh = window.innerHeight;
      items.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        const offset = (r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.parallax || 0);
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      });
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ------------------------------------------ Scroll progress (timelines)
     Sets --progress (0 to 1) on [data-progress] as it scrolls through the
     viewport, and marks [data-progress-step] children as "is-reached". */
  function initProgress() {
    $$('[data-progress]').forEach((el) => {
      const steps = $$('[data-progress-step]', el);
      const set = (p) => {
        el.style.setProperty('--progress', p.toFixed(3));
        steps.forEach((s, i) => s.classList.toggle('is-reached', p >= i / steps.length + 0.02 || p >= 0.999));
      };
      if (reduceMotion.matches) { set(1); return; }
      let ticking = false;
      const update = () => {
        ticking = false;
        const r = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const start = vh * 0.8;                      // begins when the top reaches 80% of the viewport
        const span = r.height + vh * 0.25;
        set(Math.min(1, Math.max(0, (start - r.top) / span)));
      };
      window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
      window.addEventListener('resize', update);
      update();
    });
  }

  /* -------------------------------------------- Small utilities */
  function initMisc() {
    $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
    // Placeholder links (no destination yet) should not jump to the top.
    $$('[data-placeholder-link]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
  }

  /* -------------------------------------------- Boot */
  const boot = () => {
    initIntro();
    initHeader();
    initMenu();
    initIdentity();
    initReveals();
    initWords();
    initContour();
    initParallax();
    initProgress();
    initTilt();
    initCursor();
    initMisc();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
(() => {
  // 1. Mobile Exclusive Accordion Drawer for "How I Work"
  const accordion = document.querySelector('[data-hw-accordion]');
  if (accordion) {
    const items = Array.from(accordion.querySelectorAll('.hw-step'));
    items.forEach((item) => {
      const btn = item.querySelector('.hw-step__trigger');
      btn.addEventListener('click', () => {
        if (window.innerWidth >= 1024) return; // Desktop stays expanded
        const isAlreadyOpen = item.classList.contains('is-open');

        // Close all steps
        items.forEach((el) => {
          el.classList.remove('is-open');
          el.querySelector('.hw-step__trigger').setAttribute('aria-expanded', 'false');
        });

        // Open clicked step if it wasn't already open
        if (!isAlreadyOpen) {
          item.classList.add('is-open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  // 2. Cursor-Tracking Bronze Spotlight on Transparency Cards
  const spotlightGroup = document.querySelector('[data-hw-spotlight]');
  if (spotlightGroup) {
    const cards = spotlightGroup.querySelectorAll('.hw-card');
    cards.forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    });
  }
    // 5. Interactive About Journey Timeline
  const timeline = document.querySelector('[data-ab-timeline]');
  if (timeline) {
    const nodes = Array.from(timeline.querySelectorAll('[data-ab-step]'));
    const panels = Array.from(timeline.querySelectorAll('[data-ab-panel]'));
    const progress = timeline.querySelector('[data-ab-progress]');
    const ratios = [0.1, 0.32, 0.55, 0.78, 1];

    nodes.forEach((node) => {
      node.addEventListener('click', () => {
        const idx = Number(node.getAttribute('data-ab-step'));

        nodes.forEach((n, i) => {
          const active = i === idx;
          n.classList.toggle('is-active', active);
          n.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        panels.forEach((p, i) => {
          if (i === idx) {
            p.hidden = false;
            p.classList.remove('is-active');
            void p.offsetWidth;
            p.classList.add('is-active');
          } else {
            p.hidden = true;
            p.classList.remove('is-active');
          }
        });

        if (progress) {
          progress.style.transform = `scaleX(${ratios[idx] ?? 1})`;
        }
      });
    });
  }
    // Interactive Skill Row -> Synced Badge & Footer Caption
  document.querySelectorAll('.ab-skillset').forEach((card) => {
    const items = Array.from(card.querySelectorAll('li[data-skill-key]'));
    const badges = Array.from(card.querySelectorAll('.ab-badge[data-badge-key]'));
    const readout = card.querySelector('[data-skill-readout]');
    if (!items.length || !readout) return;

    const activate = (li) => {
      const key = li.getAttribute('data-skill-key');
      const note = li.getAttribute('data-skill-note') || '';

      items.forEach((el) => el.classList.toggle('is-active', el === li));
      badges.forEach((b) => b.classList.toggle('is-linked', b.getAttribute('data-badge-key') === key));

      readout.textContent = note;
      readout.classList.add('is-active');
    };
    const defaultNote = readout.textContent;
    const clear = () => {
      items.forEach((el) => el.classList.remove('is-active'));
      badges.forEach((b) => b.classList.remove('is-linked'));
      readout.textContent = defaultNote;
      readout.classList.remove('is-active');
    };

    items.forEach((li) => {
      li.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') activate(li);
      });
      li.addEventListener('click', () => activate(li));
    });
    card.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') clear();
    });
  });
})();
/* ============ Resume dialog ============ */
(function () {
  function initResumeDialog() {
    var dlg = document.getElementById('resume-dialog');
    if (!dlg) return;
    var opener = null;
    document.querySelectorAll('[data-resume-open]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        opener = e.currentTarget;
        if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
        document.documentElement.style.overflow = 'hidden';
      });
    });
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
    document.querySelectorAll('[data-resume-close]').forEach(function (b) { b.addEventListener('click', close); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('close', function () {
      document.documentElement.style.overflow = '';
      if (opener) opener.focus();
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initResumeDialog);
  } else {
    initResumeDialog();
  }
})();
