// @ts-nocheck
/* ==========================================================================
   RT WebSpace — Digital Lab
   --------------------------------------------------------------------------
   Reads window.RTWS_LAB (js/lab-data.js) and runs:
     1. The stage: one sticky stage whose scenes are driven by scroll.
        Writes --e / --l / --k / --ks on each scene; CSS does the rest.
        Falls back to stacked sections for reduced motion / short screens.
     2. The HUD, step pagers and stage navigation.
     3. The demos: orbit nav, hold button, layout morph, ripple grid,
        Quiet Mode, brand book, memory atlas, composer, type field and
        mirror sketch.
     4. The detail view (Explore / Behind the idea) and the Experiment Index.
   Shared behaviour (header, menu, cursor, year) stays in main2.js.
   ========================================================================== */
(() => {
  'use strict';

  const theatre = document.querySelector('[data-dl-theatre]');
  if (!theatre) return;

  const data = Array.isArray(window.RTWS_LAB) ? window.RTWS_LAB : [];
  const doc = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tallQuery = window.matchMedia('(min-width: 64em) and (min-height: 47em)');
  const narrowQuery = window.matchMedia('(max-width: 47.99em)');   // phones
  const mediumQuery = window.matchMedia('(max-width: 63.99em)');   // phones + tablets
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const smooth = (x) => x * x * (3 - 2 * x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad = (n) => String(n).padStart(2, '0');
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
  const onChange = (mq, fn) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn));

  const stage = $('[data-dl-stage]', theatre);
  const scenes = $$('[data-dl-scene]', stage);
  const hud = $('[data-dl-hud]');
  const orb = $('[data-dl-orb]');
  const sceneById = (id) => scenes.find((s) => s.id === id);

  /* ======================================================== 1. THE STAGE */
  const T = 0.7;                       // length of a scene-to-scene transition (in screen heights)
  let staged = false;
  let stageH = 1, stageW = 1, top = 0, uMax = 0;
  let starts = [], spans = [];
  let current = -1;
  let ticking = false;
  const cache = scenes.map(() => ({}));
  const enterHooks = {};               // scene id -> function, run the first time it becomes current
  const seen = new Set();

  /* Where the travelling orb sits in each scene: centre (x, y as fractions
     of the stage), diameter s (fraction of the shorter side), fill f, opacity o. */
  const ORB_WIDE = {
    entrance: { x: 0.74, y: 0.42, s: 0.95, f: 0, o: 1 },
    visual: { x: 0.66, y: 0.5, s: 1.3, f: 0, o: 0.55 },
    interface: { x: 0.5, y: 0.62, s: 0.8, f: 0, o: 0.7 },
    motion: { x: 0.5, y: 0.6, s: 1.9, f: 0, o: 0.22 },
    vault: { x: 0.5, y: 0.52, s: 1.6, f: 0, o: 0.45 },
    playground: { x: 0.96, y: 0.14, s: 0.045, f: 1, o: 1 },
    closing: { x: 0.8, y: 0.42, s: 0.8, f: 0, o: 0.75 }
  };
  const ORB_NARROW = {
    entrance: { x: 0.8, y: 0.3, s: 1.05, f: 0, o: 1 },
    visual: { x: 0.5, y: 0.56, s: 1.3, f: 0, o: 0.45 },
    interface: { x: 0.5, y: 0.55, s: 0.95, f: 0, o: 0.6 },
    motion: { x: 0.985, y: 0.17, s: 0.1, f: 1, o: 1 },
    vault: { x: 0.5, y: 0.46, s: 1.5, f: 0, o: 0.35 },
    playground: { x: 0.985, y: 0.12, s: 0.08, f: 1, o: 1 },
    closing: { x: 0.82, y: 0.34, s: 0.75, f: 0, o: 0.6 }
  };
  let orbKeys = [];
  let orbD = 600;

  const stepsActive = (scene) => {
    if (!staged || !scene.dataset.steps) return false;
    const at = scene.dataset.stepsAt || 'all';
    return at === 'all' || (at === 'sm' && narrowQuery.matches) || (at === 'md' && mediumQuery.matches);
  };

  function measure() {
    stageH = stage.offsetHeight || window.innerHeight;
    stageW = stage.offsetWidth || window.innerWidth;
    const narrow = narrowQuery.matches;
    const stepping = (s) => stepsActive(s) && s.dataset.stepsAt !== 'all';
    spans = scenes.map((s) => parseFloat((stepping(s) && s.dataset.spanSm) || s.dataset.span) || 1);
    starts = [];
    let acc = 0;
    spans.forEach((sp) => { starts.push(acc); acc += sp; });
    uMax = starts[starts.length - 1] + T / 2 + 0.45;
    theatre.style.height = `${Math.round((uMax + 1) * stageH)}px`;
    top = theatre.getBoundingClientRect().top + window.scrollY;

    scenes.forEach((s) => {
      const on = stepsActive(s);
      s.toggleAttribute('data-stepping', on);
      if (!on) $$('[data-dl-step]', s).forEach((el) => { el.classList.add('is-step'); el.inert = false; });
    });
    cache.forEach((c) => { for (const key in c) delete c[key]; });

    const table = narrow ? ORB_NARROW : ORB_WIDE;
    orbKeys = scenes.map((s) => table[s.id] || table.entrance);
    orbD = Math.min(stageW, stageH) * 1.6;
    if (orb) orb.style.setProperty('--orb-d', `${Math.round(orbD)}px`);
  }

  const setVar = (scene, c, name, value) => {
    const v = Math.round(value * 1000) / 1000;
    if (c[name] === v) return;
    c[name] = v;
    scene.style.setProperty(name, v);
  };

  function setStep(scene, step) {
    $$('[data-dl-step]', scene).forEach((el) => {
      const on = Number(el.dataset.dlStep) === step;
      el.classList.toggle('is-step', on);
      el.inert = !on;
    });
    $$('[data-dl-pager] button', scene).forEach((b, i) => b.setAttribute('aria-current', i === step ? 'true' : 'false'));
  }

  function setCurrent(i) {
    if (i === current) return;
    current = i;
    scenes.forEach((s, j) => { s.classList.toggle('is-current', j === i); s.inert = j !== i; });
    $$('[data-dl-go]', hud).forEach((b) => (b.dataset.dlGo === scenes[i].id ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    const num = $('[data-dl-now-num]', hud);
    const name = $('[data-dl-now-name]', hud);
    if (num) num.textContent = scenes[i].dataset.number || pad(i);
    if (name) name.textContent = scenes[i].dataset.name || '';
    const id = scenes[i].id;
    if (!seen.has(id)) { seen.add(id); if (enterHooks[id]) enterHooks[id](); }
  }

  function update() {
    ticking = false;
    if (!staged) return;
    const u = clamp((window.scrollY - top) / stageH, 0, uMax);
    const n = scenes.length;
    const x = [];
    for (let b = 0; b < n - 1; b++) x[b] = smooth(clamp((u - (starts[b + 1] - T / 2)) / T, 0, 1));

    let cur = 0;
    scenes.forEach((s, i) => {
      const c = cache[i];
      const e = i === 0 ? 1 : x[i - 1];
      const l = i === n - 1 ? 0 : x[i];
      const visible = e > 0.001 && l < 0.999;
      if (c.visible !== visible) { c.visible = visible; s.classList.toggle('is-visible', visible); s.classList.toggle('is-live', visible); }
      if (e >= 0.5 && l < 0.5) cur = i;
      if (!visible) return;

      const begin = starts[i] + (i === 0 ? 0 : T / 2);
      const dwell = Math.max(0.05, spans[i] - (i === 0 ? T / 2 : T));
      const k = clamp((u - begin) / dwell, 0, 1);
      setVar(s, c, '--e', e);
      setVar(s, c, '--l', l);
      setVar(s, c, '--k', k);

      if (s.hasAttribute('data-stepping')) {
        const N = Number(s.dataset.steps) || 1;
        const f = k * N;
        const step = Math.min(N - 1, Math.floor(f));
        setVar(s, c, '--ks', clamp(f - step, 0, 1));
        if (c.step !== step) { c.step = step; setStep(s, step); }
      } else {
        setVar(s, c, '--ks', k);
      }
    });
    setCurrent(cur);

    // the orb glides from scene to scene
    if (orb && orbKeys.length) {
      const p = { ...orbKeys[0] };
      for (let b = 0; b < n - 1; b++) {
        const t = x[b];
        if (t <= 0) break;
        const next = orbKeys[b + 1];
        for (const key in p) p[key] = lerp(p[key], next[key], t);
      }
      const scale = (p.s * Math.min(stageW, stageH)) / orbD;
      const tx = p.x * stageW - (orbD * scale) / 2;
      const ty = p.y * stageH - (orbD * scale) / 2;
      orb.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      orb.style.opacity = p.o.toFixed(3);
      orb.style.setProperty('--orb-f', p.f.toFixed(3));
    }

    const bar = $('[data-dl-bar]', hud);
    if (bar) bar.style.setProperty('--p', (u / uMax).toFixed(4));
  }

  const requestUpdate = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  /* In stacked mode, CSS loops only run while their scene is on screen. */
  let liveObserver = null;
  const watchLive = (on) => {
    if (liveObserver) { liveObserver.disconnect(); liveObserver = null; }
    if (!on || !('IntersectionObserver' in window)) { scenes.forEach((s) => s.classList.add('is-live')); return; }
    liveObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        en.target.classList.toggle('is-live', en.isIntersecting);
        if (en.isIntersecting && !seen.has(en.target.id)) { seen.add(en.target.id); if (enterHooks[en.target.id]) enterHooks[en.target.id](); }
      });
    }, { rootMargin: '10% 0px' });
    scenes.forEach((s) => liveObserver.observe(s));
  };

  function setMode() {
    const want = !reduceMotion.matches && tallQuery.matches;
    staged = want;
    doc.classList.toggle('dl-staged', staged);
    if (hud) hud.hidden = !staged;
    current = -1;
    if (staged) {
      watchLive(false);
      scenes.forEach((s) => s.classList.remove('is-live'));
      measure();
      update();
    } else {
      theatre.style.height = '';
      scenes.forEach((s) => {
        s.classList.add('is-visible', 'is-current');
        s.inert = false;
        s.removeAttribute('data-stepping');
        ['--e', '--l', '--k', '--ks'].forEach((p) => s.style.removeProperty(p));
      });
      $$('[data-dl-step]', theatre).forEach((el) => { el.classList.add('is-step'); el.inert = false; });
      cache.forEach((c) => { for (const key in c) delete c[key]; });
      watchLive(!reduceMotion.matches);
    }
    theatre.classList.add('is-booted');
  }

  /* Scroll to a scene (and optionally one of its steps), then move focus to its heading. */
  function goTo(id, step, instant) {
    const i = scenes.findIndex((s) => s.id === id);
    if (i < 0) return;
    const scene = scenes[i];
    const behavior = instant || reduceMotion.matches ? 'instant' : 'smooth';
    let y;
    if (!staged) {
      y = scene.getBoundingClientRect().top + window.scrollY;
    } else {
      let u = i === 0 ? 0 : starts[i] + T / 2 + 0.02;
      if (step != null && scene.hasAttribute('data-stepping')) {
        const N = Number(scene.dataset.steps) || 1;
        const dwell = Math.max(0.05, spans[i] - T);
        u = starts[i] + T / 2 + dwell * ((step + 0.5) / N);
      }
      y = top + u * stageH;
    }
    try { window.scrollTo({ top: y, behavior }); } catch (e) { window.scrollTo(0, y); }

    const focusHeading = () => {
      update();
      const heading = $('[tabindex="-1"]', scene);
      if (heading) heading.focus({ preventScroll: true });
    };
    if (behavior === 'instant') { requestAnimationFrame(focusHeading); return; }
    if ('onscrollend' in window) {
      let done = false;
      const finish = () => { if (done) return; done = true; window.removeEventListener('scrollend', finish); focusHeading(); };
      window.addEventListener('scrollend', finish);
      setTimeout(finish, 2500);
    } else {
      setTimeout(focusHeading, 900);
    }
  }

  /* ================================================ 2. HUD & STEP PAGERS */
  function buildHud() {
    const list = $('[data-dl-hud-list]', hud);
    if (list) {
      list.innerHTML = scenes.map((s) => `
        <li><button type="button" data-dl-go="${esc(s.id)}" aria-label="${esc(s.dataset.number)} ${esc(s.dataset.name)}">
          <b>${esc(s.dataset.name)}</b><span>${esc(s.dataset.number)}</span><i aria-hidden="true"></i>
        </button></li>`).join('');
    }
    $$('[data-dl-pager]', theatre).forEach((pager) => {
      const scene = pager.closest('[data-dl-scene]');
      const N = Number(scene.dataset.steps) || 0;
      const label = pager.getAttribute('aria-label') || 'Step';
      pager.setAttribute('role', 'group');
      pager.innerHTML = Array.from({ length: N }, (_, j) =>
        `<button type="button" data-dl-page="${j}" aria-label="${esc(label)}: ${j + 1} of ${N}" aria-current="${j === 0 ? 'true' : 'false'}"></button>`).join('');
      pager.addEventListener('click', (e) => {
        const b = e.target.closest('[data-dl-page]');
        if (b) goTo(scene.id, Number(b.dataset.dlPage));
      });
    });
        hud && hud.addEventListener('click', (e) => {
      const b = e.target.closest('[data-dl-go]');
      if (b) goTo(b.dataset.dlGo);
    });

    // Mobile left/right touch-swipe navigation for [data-stepping] scenes
    let swipeX = 0;
    let swipeY = 0;

    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      // Ignore horizontal swipes started on range sliders or interactive canvases
      if (e.target.closest('input[type="range"], canvas, [data-dl-typefield]')) {
        swipeX = 0;
        return;
      }
            swipeX = e.touches[0].clientX;
      swipeY = e.touches[0].clientY;
    }, { passive: true });

    stage.addEventListener('touchend', (e) => {
      if (!swipeX || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - swipeX;
      const dy = e.changedTouches[0].clientY - swipeY;
      swipeX = 0;
      swipeY = 0;

      // Require intentional horizontal swipe (42px+ and clearly wider than vertical drift)
      if (Math.abs(dx) < 42 || Math.abs(dx) <= Math.abs(dy) * 1.3) return;

      const activeScene = scenes[current];
      if (!activeScene || !activeScene.hasAttribute('data-stepping')) return;

      const totalSteps = Number(activeScene.dataset.steps) || 1;
      const activeStep = cache[current] && typeof cache[current].step === 'number' ? cache[current].step : 0;
      const dir = dx < 0 ? 1 : -1;
      const nextStep = clamp(activeStep + dir, 0, totalSteps - 1);

      if (nextStep !== activeStep) {
        goTo(activeScene.id, nextStep);
      }
    }, { passive: true });
  }

  /* ============================================================ 3. DEMOS */
  function initOrbit() {
    $$('[data-dl-orbit]').forEach((root) => {
      const ring = $('.dl-orbit__ring', root);
      const items = $$('.dl-orbit__item', root);
      const title = $('[data-dl-orbit-title]', root);
      const line = $('[data-dl-orbit-line]', root);
      const step = 360 / items.length;
      ring.style.setProperty('--step', `${step}deg`);
      let turn = 0, active = 0;
      const select = (i, focus) => {
        let delta = ((active - i) * step) % 360;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        turn += delta;
        active = i;
        ring.style.setProperty('--turn', `${turn}deg`);
        items.forEach((b, j) => b.setAttribute('aria-pressed', j === i ? 'true' : 'false'));
        title.textContent = items[i].textContent;
        line.textContent = items[i].dataset.line || '';
        if (focus) items[i].focus();
      };
      items.forEach((b, i) => {
        b.addEventListener('click', () => select(i));
        b.addEventListener('keydown', (e) => {
          const n = items.length;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); select((active + 1) % n, true); }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); select((active - 1 + n) % n, true); }
        });
      });
    });
  }

  function initHold() {
    $$('[data-dl-hold]').forEach((btn) => {
      const label = $('[data-dl-hold-label]', btn);
      const hint = btn.parentElement.querySelector('[data-dl-hold-hint]');
      const DEFAULT_LABEL = label.textContent;
      const DEFAULT_HINT = hint ? hint.textContent : '';
      const DURATION = 1300;
      let timer = 0, resetTimer = 0, holding = false, done = false;

      const start = () => {
        if (done || holding) return;
        holding = true;
        btn.classList.add('is-holding');
        timer = setTimeout(complete, DURATION);
      };
      const cancel = () => {
        if (!holding || done) return;
        holding = false;
        clearTimeout(timer);
        btn.classList.remove('is-holding');
        if (hint) hint.textContent = 'Cancelled. Hold a little longer.';
      };
      const complete = () => {
        holding = false;
        done = true;
        btn.classList.remove('is-holding');
        btn.classList.add('is-done');
        label.textContent = 'Sent';
        if (hint) hint.textContent = 'Confirmed. It resets in a moment.';
        resetTimer = setTimeout(reset, 2600);
      };
      const reset = () => {
        clearTimeout(resetTimer);
        done = false;
        btn.classList.remove('is-done');
        label.textContent = DEFAULT_LABEL;
        if (hint) hint.textContent = DEFAULT_HINT;
      };

      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
        start();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, cancel));
      btn.addEventListener('keydown', (e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); }
        else if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
      });
      btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') cancel(); });
      btn.addEventListener('blur', cancel);
      btn.addEventListener('click', (e) => e.preventDefault());
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  function initMorph() {
    $$('[data-dl-morph]').forEach((root) => {
      const buttons = $$('[data-dl-layout]', root);
      buttons.forEach((b) => b.addEventListener('click', () => {
        root.dataset.layout = b.dataset.dlLayout;
        buttons.forEach((o) => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
      }));
    });
  }

  function initRipple() {
    $$('[data-dl-ripple]').forEach((grid) => {
      const cells = $$('.dl-ripple__cell', grid);
      const cols = 8;
      const rows = Math.ceil(cells.length / cols);
      const fire = (col, row) => {
        cells.forEach((c, idx) => {
          const d = Math.hypot((idx % cols) - col, Math.floor(idx / cols) - row);
          c.style.setProperty('--d', `${Math.round(d * 55)}ms`);
        });
        grid.classList.remove('is-rippling');
        void grid.offsetWidth;                 // restart the animation
        grid.classList.add('is-rippling');
      };
      grid.addEventListener('click', (e) => {
        if (e.detail === 0 || !e.clientX) { fire((cols - 1) / 2, (rows - 1) / 2); return; }
        const r = grid.getBoundingClientRect();
        fire(clamp(Math.floor(((e.clientX - r.left) / r.width) * cols), 0, cols - 1),
             clamp(Math.floor(((e.clientY - r.top) / r.height) * rows), 0, rows - 1));
      });
      if (!reduceMotion.matches) enterHooks.motion = () => setTimeout(() => fire(0, rows - 1), 500);
    });
  }

  function initQuiet() {
    $$('[data-dl-quiet]').forEach((root) => {
      const sw = $('[data-dl-quiet-switch]', root);
      sw.addEventListener('click', () => {
        const on = sw.getAttribute('aria-checked') !== 'true';
        sw.setAttribute('aria-checked', on ? 'true' : 'false');
        root.classList.toggle('is-quiet', on);
      });
    });
  }

  function initBrand() {
    $$('[data-dl-brand]').forEach((root) => {
      const range = $('[data-dl-brand-range]', root);
      const out = $('[data-dl-brand-hour]', root);
      const tone = $('[data-dl-brand-tone]', root);
      const TONES = { dawn: 'Dawn palette', day: 'Day palette', dusk: 'Dusk palette', night: 'Night palette' };
      const toneFor = (h) => (h >= 5 && h < 10 ? 'dawn' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night');
      const set = (h) => {
        const t = toneFor(h);
        root.dataset.tone = t;
        out.textContent = `${pad(h)}:00`;
        tone.textContent = TONES[t];
        range.setAttribute('aria-valuetext', `${pad(h)}:00, ${TONES[t]}`);
      };
      range.value = String(new Date().getHours());
      set(Number(range.value));
      range.addEventListener('input', () => set(Number(range.value)));
    });
  }

  function initAtlas() {
    $$('[data-dl-atlas]').forEach((root) => {
      const pins = $$('.dl-atlas__pin', root);
      const note = $('[data-dl-atlas-note]', root);
      pins.forEach((p, i) => {
        p.setAttribute('aria-label', `Memory ${i + 1}`);
        p.addEventListener('click', () => {
          pins.forEach((o) => o.setAttribute('aria-pressed', o === p ? 'true' : 'false'));
          note.textContent = p.dataset.note || '';
        });
      });
    });
  }
  function initJarvis() {
    $$('[data-dl-jarvis]').forEach((root) => {
      const cmds = $$('[data-dl-jarvis-cmd]', root);
      const out = $('[data-dl-jarvis-out]', root);
      if (!cmds.length || !out) return;
      let timer = 0;

      const typeLine = (prefix, text) => {
        clearInterval(timer);
        out.innerHTML = `<strong>${esc(prefix)}</strong> `;
        const span = document.createElement('span');
        out.appendChild(span);
        if (reduceMotion.matches) {
          span.textContent = text;
          return;
        }
        let idx = 0;
        timer = setInterval(() => {
          span.textContent += text.charAt(idx++);
          if (idx >= text.length) clearInterval(timer);
        }, 16);
      };

      cmds.forEach((btn) => {
        btn.addEventListener('click', () => {
          cmds.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
          typeLine(btn.dataset.prefix || '> JARVIS:', btn.dataset.reply || '');
        });
      });
    });
  }
  /* Playground tabs */
  const tabApi = {};
  function initTabs() {
    $$('[data-dl-tabs]').forEach((list) => {
      const tabs = $$('[role="tab"]', list);
      const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
      const select = (i, focus) => {
        tabs.forEach((t, j) => {
          const on = j === i;
          t.setAttribute('aria-selected', on ? 'true' : 'false');
          t.tabIndex = on ? 0 : -1;
          panels[j].hidden = !on;
        });
        if (focus) tabs[i].focus();
        const name = panels[i].dataset.dlPanel;
        if (tabApi.onShow) tabApi.onShow(name);
      };
      tabs.forEach((t, i) => {
        t.addEventListener('click', () => select(i));
        t.addEventListener('keydown', (e) => {
          const n = tabs.length;
          let next = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % n;
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + n) % n;
          if (e.key === 'Home') next = 0;
          if (e.key === 'End') next = n - 1;
          if (next !== null) { e.preventDefault(); select(next, true); }
        });
      });
      tabApi.select = (name) => {
        const i = panels.findIndex((p) => p.dataset.dlPanel === name);
        if (i >= 0) select(i);
      };
      select(0);
    });
  }

  /* Tidelines generator (used by the Composer) */
  const mulberry = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const smoothPath = (pts) => {
    let d = `M${pts[0][0]} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      d += `Q${x0} ${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(0)} ${((y0 + y1) / 2).toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    return `${d}L${last[0]} ${last[1].toFixed(1)}`;
  };
  function tideSVG({ lines, wave, sun, palette, seed }) {
    const rand = mulberry(seed);
    const S = 400;
    const r = 26 + sun * 1.1;
    const cx = 110 + rand() * 180;
    const cy = 100 + rand() * 150;
    const amp = wave * 0.16;
    const accent = Math.floor(lines * 0.62);
    let paths = '';
    for (let i = 0; i < lines; i++) {
      const by = 26 + i * ((S - 52) / Math.max(1, lines - 1));
      const ph = rand() * 6.28;
      const pts = [];
      for (let x = -20; x <= 420; x += 20) {
        const dx = (x - cx) / S, dy = (by - cy) / S;
        const bump = Math.exp(-(dx * dx + dy * dy) * 12) * (16 + wave * 0.34 + sun * 0.12);
        const y = by + Math.sin(x * 0.016 + ph + i * 0.3) * amp + Math.sin(x * 0.034 - i * 0.5) * amp * 0.45 - bump;
        pts.push([x, y]);
      }
      const cls = i === accent ? ` class="dl-c-accent${palette === 'sapphire' ? ' is-bronze' : ''}"` : '';
      paths += `<path${cls} d="${smoothPath(pts)}"/>`;
    }
    return `
      <defs><clipPath id="dl-comp-clip"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"/></clipPath></defs>
      <rect class="dl-c-ground" width="${S}" height="${S}"/>
      <circle class="dl-c-sun is-${palette}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"/>
      <g class="dl-c-lines">${paths}</g>
      <g class="dl-c-inked" clip-path="url(#dl-comp-clip)">${paths}</g>`;
  }

  function initComposer() {
    const form = $('[data-dl-composer]');
    const svg = $('[data-dl-composer-svg]');
    if (!form || !svg) return;
    const DEFAULT_SEED = 7;
    let seed = DEFAULT_SEED;
    let queued = false;
    const read = () => ({
      lines: Number(form.elements.lines.value),
      wave: Number(form.elements.wave.value),
      sun: Number(form.elements.sun.value),
      palette: form.elements.palette.value || 'bronze',
      seed
    });
    const draw = () => {
      queued = false;
      const v = read();
      svg.innerHTML = tideSVG(v);
      $$('output[data-out]', form).forEach((o) => { o.textContent = v[o.dataset.out]; });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    form.addEventListener('input', queue);
    form.addEventListener('change', queue);
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('reset', () => { seed = DEFAULT_SEED; setTimeout(draw, 0); });
        $('[data-dl-composer-shuffle]', form).addEventListener('click', () => { seed = Math.floor(Math.random() * 1e6); draw(); });

        const saveComposerBtn = $('[data-dl-composer-save]', form);
    if (saveComposerBtn) {
      saveComposerBtn.addEventListener('click', () => {
        const v = read();
        const S = 800;
        const scale = S / 400;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = S;
        outCanvas.height = S;
        const ctx = outCanvas.getContext('2d');

        // 1. Ground background
        ctx.fillStyle = '#191d20';
        ctx.fillRect(0, 0, S, S);

        // 2. Recompute exact Tidelines geometry
        const rand = mulberry(v.seed);
        const r = (26 + v.sun * 1.1) * scale;
        const cx = (110 + rand() * 180) * scale;
        const cy = (100 + rand() * 150) * scale;
        const amp = v.wave * 0.16 * scale;
        const accent = Math.floor(v.lines * 0.62);

        const allPaths = [];
        for (let i = 0; i < v.lines; i++) {
          const by = (26 + i * ((400 - 52) / Math.max(1, v.lines - 1))) * scale;
          const ph = rand() * 6.28;
          const pts = [];
          for (let x = -20; x <= 420; x += 20) {
            const dx = (x - cx / scale) / 400;
            const dy = (by / scale - cy / scale) / 400;
            const bump = Math.exp(-(dx * dx + dy * dy) * 12) * (16 + v.wave * 0.34 + v.sun * 0.12) * scale;
            const y = by + Math.sin(x * 0.016 + ph + i * 0.3) * amp + Math.sin(x * 0.034 - i * 0.5) * amp * 0.45 - bump;
            pts.push([x * scale, y]);
          }
          allPaths.push(pts);
        }

        const strokeWaves = (isInked) => {
          allPaths.forEach((pts, i) => {
            ctx.beginPath();
            ctx.moveTo(pts[0][0], pts[0][1]);
            for (let j = 1; j < pts.length - 1; j++) {
              const [x0, y0] = pts[j];
              const [x1, y1] = pts[j + 1];
              ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
            }
            const last = pts[pts.length - 1];
            ctx.lineTo(last[0], last[1]);

            if (i === accent) {
              ctx.strokeStyle = v.palette === 'sapphire' ? '#b89562' : '#527daf';
              ctx.lineWidth = 1.8 * scale;
            } else {
              ctx.strokeStyle = isInked ? '#111416' : 'rgba(243, 233, 213, 0.34)';
              ctx.lineWidth = (isInked ? 1.6 : 1.1) * scale;
            }
            ctx.stroke();
          });
        };

        // 3. Base lines
        strokeWaves(false);

        // 4. Sun disc + clipped charcoal ink lines inside the sun
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = v.palette === 'sapphire' ? '#527daf' : v.palette === 'ivory' ? '#f3e9d5' : '#b89562';
        ctx.fill();
        ctx.clip();
        strokeWaves(true);
        ctx.restore();

        // 5. Instant synchronous download (preserves mobile gesture)
        const a = document.createElement('a');
        a.download = `rtws-tidelines-${Date.now()}.png`;
        a.href = outCanvas.toDataURL('image/png');
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
    }

    draw();
  }

  function initTypeField() {
    const field = $('[data-dl-typefield]');
    const word = $('[data-dl-type-word]');
    const form = $('[data-dl-type-form]');
    if (!field || !word || !form) return;
    const input = $('[data-dl-type-input]', form);
    const focusRange = $('[data-dl-type-focus]', form);
    const focusOut = $('output[data-out="focus"]', form);
    const FALLBACK = 'imagine';
    let letters = [], centers = [], wordLeft = 0, wordWidth = 1, fontPx = 64, raf = 0, pointerX = null;

    const measureLetters = () => {
      letters.forEach((l) => l.style.setProperty('--n', 0));
      const wr = word.getBoundingClientRect();
      wordLeft = wr.left; wordWidth = wr.width || 1;
      fontPx = parseFloat(getComputedStyle(word).fontSize) || 64;
      centers = letters.map((l) => { const r = l.getBoundingClientRect(); return r.left - wr.left + r.width / 2; });
    };
    const apply = (x) => {
      const radius = fontPx * 1.6;
      letters.forEach((l, i) => {
        const d = Math.abs(centers[i] - x) / radius;
        const n = d >= 1 ? 0 : smooth(1 - d);
        l.style.setProperty('--n', n.toFixed(3));
      });
    };
    const applyRest = () => apply((Number(focusRange.value) / 100) * wordWidth);
    const render = () => {
      const text = (input.value || '').trim().slice(0, 10) || FALLBACK;
      word.style.setProperty('--len', Math.max(4, text.length));
      word.innerHTML = Array.from(text).map((ch) => `<span class="dl-tf__l">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
      letters = $$('.dl-tf__l', word);
      measureLetters();
      applyRest();
    };

    field.addEventListener('pointermove', (e) => {
      pointerX = e.clientX;
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; if (pointerX !== null) apply(pointerX - wordLeft); });
    });
    field.addEventListener('pointerenter', () => { const wr = word.getBoundingClientRect(); wordLeft = wr.left; });
    field.addEventListener('pointerdown', (e) => { const wr = word.getBoundingClientRect(); wordLeft = wr.left; apply(e.clientX - wordLeft); });
    field.addEventListener('pointerleave', () => { pointerX = null; applyRest(); });
    input.addEventListener('input', render);
    focusRange.addEventListener('input', () => { focusOut.textContent = focusRange.value; applyRest(); });
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('reset', () => setTimeout(() => { focusOut.textContent = focusRange.value; render(); }, 0));
    window.addEventListener('resize', () => { measureLetters(); applyRest(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
    tabApi.typeShown = render;
    render();
  }

  function initMirror() {
    const canvas = $('[data-dl-mirror-canvas]');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const guides = $('[data-dl-mirror-guides]');
    const hint = $('[data-dl-mirror-hint]');
    const seg = $('[data-dl-mirror-seg]');
    const COLORS = ['#b89562', '#f3e9d5', '#527daf'];
    const MAX_POINTS = 6000;
    let n = 6, strokes = [], drawing = null, size = 0, dpr = 1, colorIdx = 0;

    const drawGuides = () => {
      let s = '<circle cx="0" cy="0" r="0.96"/><circle cx="0" cy="0" r="0.5"/>';
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        s += `<line x1="0" y1="0" x2="${Math.cos(a).toFixed(3)}" y2="${Math.sin(a).toFixed(3)}"/>`;
      }
      guides.innerHTML = s;
    };
    const segment = (a, b, color) => {
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        const cos = Math.cos(ang), sin = Math.sin(ang);
        for (const m of [1, -1]) {
          const ax = a[0], ay = a[1] * m, bx = b[0], by = b[1] * m;
          ctx.moveTo(ax * cos - ay * sin, ax * sin + ay * cos);
          ctx.lineTo(bx * cos - by * sin, bx * sin + by * cos);
        }
      }
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    const clear = () => {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore();
    };
    const redraw = () => {
      clear();
      strokes.forEach((s) => { for (let i = 1; i < s.pts.length; i++) segment(s.pts[i - 1], s.pts[i], s.color); });
    };
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = r.width;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform((canvas.width / 2), 0, 0, (canvas.height / 2), canvas.width / 2, canvas.height / 2);
      ctx.lineWidth = (1.6 * 2) / r.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      redraw();
    };
    const toPoint = (e) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1];
    };
    const trim = () => {
      let total = strokes.reduce((sum, s) => sum + s.pts.length, 0);
      while (total > MAX_POINTS && strokes.length > 1) total -= strokes.shift().pts.length;
    };
    const begin = (color) => {
      drawing = { color, pts: [] };
      strokes.push(drawing);
      if (hint) hint.classList.add('is-hidden');
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
      begin(COLORS[colorIdx++ % COLORS.length]);
      drawing.pts.push(toPoint(e));
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = toPoint(e);
      const last = drawing.pts[drawing.pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.006) return;
      drawing.pts.push(p);
      segment(last, p, drawing.color);
    });
    const end = () => { if (drawing) { drawing = null; trim(); } };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => canvas.addEventListener(ev, end));

    seg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-n]');
      if (!b) return;
      n = Number(b.dataset.n);
      $$('[data-n]', seg).forEach((o) => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
      drawGuides();
      redraw();
    });
    $('[data-dl-mirror-clear]').addEventListener('click', () => {
      strokes = []; clear();
      if (hint) hint.classList.remove('is-hidden');
    });
    $('[data-dl-mirror-auto]').addEventListener('click', () => {
      const turns = 1 + Math.random() * 2.5;
      const wobble = 4 + Math.floor(Math.random() * 8);
      const phase = Math.random() * 6.28;
      begin(COLORS[colorIdx++ % COLORS.length]);
      for (let i = 0; i <= 140; i++) {
        const t = i / 140;
        const rr = 0.12 + t * 0.78 + Math.sin(t * wobble * 3 + phase) * 0.06;
        const a = t * turns * Math.PI * 0.5 + Math.sin(t * wobble + phase) * 0.35;
        drawing.pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.6]);
      }
      const s = drawing;
      for (let i = 1; i < s.pts.length; i++) segment(s.pts[i - 1], s.pts[i], s.color);
      end();
    });
    const saveMirrorBtn = $('[data-dl-mirror-save]');
    if (saveMirrorBtn) {
      saveMirrorBtn.addEventListener('click', () => {
        const out = document.createElement('canvas');
        out.width = canvas.width || 800;
        out.height = canvas.height || 800;
        const octx = out.getContext('2d');

        octx.fillStyle = '#111416';
        octx.fillRect(0, 0, out.width, out.height);
        octx.beginPath();
        octx.arc(out.width / 2, out.height / 2, out.width / 2, 0, Math.PI * 2);
        octx.fillStyle = '#191d20';
        octx.fill();
        octx.drawImage(canvas, 0, 0);

        const a = document.createElement('a');
        a.download = `rtws-mirror-sketch-${Date.now()}.png`;
        a.href = out.toDataURL('image/png');
        a.click();
      });
    }

    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    drawGuides();
    resize();
    tabApi.mirrorShown = resize;
  }

  /* ============================================ 4. DETAIL VIEW & INDEX */
  const detail = $('[data-dl-detail]');
  const archive = $('[data-dl-archive]');
  const byId = new Map(data.map((d) => [d.id, d]));
  let returnFocus = null;

  const stageLabel = (id) => {
    const s = sceneById(id);
    return s ? `${s.dataset.number} · ${s.dataset.name}` : '';
  };

  const lockCount = () => [detail, archive].filter((d) => d && d.open).length;
  const openDialog = (dialog) => {
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    }
    doc.classList.add('dl-locked');
    requestAnimationFrame(() => dialog.classList.add('is-open'));
  };
  const closeDialog = (dialog, keepFocus) => new Promise((resolve) => {
    if (!dialog.open) { resolve(); return; }
    dialog.classList.remove('is-open');
    setTimeout(() => {
      if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
      if (!lockCount()) doc.classList.remove('dl-locked');
      if (!keepFocus && returnFocus && document.contains(returnFocus) && !returnFocus.closest('[inert]')) returnFocus.focus({ preventScroll: true });
      resolve();
    }, reduceMotion.matches ? 0 : 260);
  });

  const closeBar = (label) => `
    <button type="button" class="dl-close" data-dl-close>
      <span>Close</span><span class="visually-hidden"> ${esc(label)}</span><span class="dl-close__x" aria-hidden="true"></span>
    </button>`;

  function visualFor(item) {
    if (item.preview) {
      const src = $(`[data-dl-scene] [data-dl-art="${item.id}"]`);
      if (src) {
        const clone = src.cloneNode(true);
        clone.removeAttribute('data-dl-art');
        clone.removeAttribute('data-cursor');
        $$('[id]', clone).forEach((el) => el.removeAttribute('id'));
        return clone.outerHTML;
      }
    }
    return `<div class="dl-poster" aria-hidden="true"><span class="dl-poster__num">${esc(item.number)}</span><span class="dl-poster__kind">${esc(item.kind)}</span></div>`;
  }

  function renderDetail(item) {
    const idx = data.indexOf(item);
    const tags = (item.techniques || []).map((t) => `<li>${esc(t)}</li>`).join('');
    detail.innerHTML = `
      <div class="dl-dialog__panel">
        <div class="dl-dialog__bar">
          <p class="dl-dialog__kicker">${esc(stageLabel(item.stage))}</p>
          <div class="dl-dialog__nav">
            <button type="button" class="dl-icon-btn" data-dl-step-detail="-1" aria-label="Previous experiment"><span aria-hidden="true">←</span></button>
            <span class="dl-dialog__count">${pad(idx + 1)} / ${pad(data.length)}</span>
            <button type="button" class="dl-icon-btn" data-dl-step-detail="1" aria-label="Next experiment"><span aria-hidden="true">→</span></button>
          </div>
          ${closeBar('experiment details')}
        </div>
        <div class="dl-detail__visual">${visualFor(item)}</div>
        <div class="dl-detail__info">
          <p class="dl-badge${item.concept ? '' : ' dl-badge--live'}">${item.concept ? 'Concept · not a real product' : `${esc(item.number)} · ${esc(item.kind)}`}</p>
          <h2 class="dl-detail__title" id="dl-detail-title">${esc(item.title)}</h2>
          <p class="dl-detail__summary">${esc(item.summary)}</p>
          <section class="dl-detail__sec"><h3>Behind the idea</h3><p>${esc(item.behind)}</p></section>
          ${item.experience ? `<section class="dl-detail__sec"><h3>Imagined experience</h3><p>${esc(item.experience)}</p></section>` : ''}
          <section class="dl-detail__sec"><h3>Principle</h3><p>${esc(item.principle)}</p></section>
          ${tags ? `<ul class="dl-detail__tags" aria-label="Techniques">${tags}</ul>` : ''}
          <div class="dl-detail__actions">
            <button type="button" class="btn btn--solid" data-dl-goto="${esc(item.id)}">${item.panel ? 'Try it' : 'See it on the stage'} <span aria-hidden="true">→</span></button>
            <button type="button" class="link-arrow" data-dl-to-index>Experiment index <span aria-hidden="true">→</span></button>
          </div>
        </div>
      </div>`;
  }

  function openDetail(id, opener) {
    const item = byId.get(id);
    if (!item || !detail) return;
    if (opener) returnFocus = opener;
    const show = () => {
      renderDetail(item);
      openDialog(detail);
      const panel = $('.dl-dialog__panel', detail);
      if (panel) panel.scrollTop = 0;
      const close = $('[data-dl-close]', detail);
      if (close) close.focus();
    };
    if (archive && archive.open) closeDialog(archive, true).then(show); else show();
  }

  function renderArchive() {
    const groups = scenes.filter((s) => data.some((d) => d.stage === s.id));
    archive.innerHTML = `
      <div class="dl-dialog__panel">
        <div class="dl-dialog__bar">
          <p class="dl-dialog__kicker">Digital Lab · ${pad(data.length)} experiments</p>
          <div class="dl-dialog__nav"></div>
          ${closeBar('experiment index')}
        </div>
        <div class="dl-archive__head">
          <h2 class="dl-archive__title" id="dl-archive-title">Experiment <em>Index</em></h2>
          <p>Every study, demo and concept in the Lab, without replaying the whole journey. Open one for a closer look and the idea behind it.</p>
        </div>
        <div class="dl-archive__groups">
          ${groups.map((s) => `
            <section class="dl-archive__group" aria-labelledby="dl-ag-${esc(s.id)}">
              <h3 id="dl-ag-${esc(s.id)}"><span>${esc(s.dataset.number)}</span> ${esc(s.dataset.name)}
                <button type="button" class="dl-archive__go" data-dl-archive-go="${esc(s.id)}">Go to stage <span aria-hidden="true">→</span></button>
              </h3>
              <ul class="dl-archive__list">
                ${data.filter((d) => d.stage === s.id).map((d) => `
                  <li><button type="button" class="dl-archive__row" data-dl-open="${esc(d.id)}">
                    <span class="dl-archive__num">${esc(d.number)}</span>
                    <span class="dl-archive__name">${esc(d.title)}</span>
                    <span class="dl-archive__kind">${d.concept ? 'Concept' : esc(d.kind)}</span>
                  </button></li>`).join('')}
              </ul>
            </section>`).join('')}
        </div>
      </div>`;
  }

  function openArchive(opener) {
    if (!archive) return;
    if (opener) returnFocus = opener;
    const show = () => {
      openDialog(archive);
      const close = $('[data-dl-close]', archive);
      if (close) close.focus();
    };
    if (detail && detail.open) closeDialog(detail, true).then(show); else show();
  }

  const goToItem = (item) => {
    if (item.panel && tabApi.select) tabApi.select(item.panel);
    goTo(item.stage, item.step);
  };

  function initDialogs() {
    if (!detail || !archive) return;
    renderArchive();
    $$('[data-dl-archive-open]').forEach((b) => { b.hidden = false; });
    $$('[data-dl-count]').forEach((el) => { el.textContent = pad(data.length); });

    document.addEventListener('click', (e) => {
      const opener = e.target.closest('[data-dl-open]');
      if (opener) { openDetail(opener.dataset.dlOpen, archive.open ? returnFocus : opener); return; }
      const arch = e.target.closest('[data-dl-archive-open]');
      if (arch) { openArchive(arch); return; }
      const art = e.target.closest('[data-dl-scene] [data-dl-art]');
      if (art) { openDetail(art.dataset.dlArt, art); }
    });

    [detail, archive].forEach((dialog) => {
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog || e.target.closest('[data-dl-close]')) { closeDialog(dialog); return; }
        const stepBtn = e.target.closest('[data-dl-step-detail]');
        if (stepBtn) {
          const current = data.findIndex((d) => d.id === ($('[data-dl-goto]', detail) || {}).dataset?.dlGoto);
          const next = data[(current + Number(stepBtn.dataset.dlStepDetail) + data.length) % data.length];
          renderDetail(next);
          const btn = $(`[data-dl-step-detail="${stepBtn.dataset.dlStepDetail}"]`, detail);
          if (btn) btn.focus();
          return;
        }
        const go = e.target.closest('[data-dl-goto]');
        if (go) { const item = byId.get(go.dataset.dlGoto); closeDialog(detail, true).then(() => goToItem(item)); return; }
        if (e.target.closest('[data-dl-to-index]')) { openArchive(); return; }
        const ago = e.target.closest('[data-dl-archive-go]');
        if (ago) closeDialog(archive, true).then(() => goTo(ago.dataset.dlArchiveGo));
      });
      dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(dialog); });
    });
  }

  /* ============================================================ BOOT */
  const boot = () => {
    buildHud();
    initOrbit();
    initHold();
    initMorph();
    initRipple();
    initQuiet();
    initBrand();
    initAtlas();
    initJarvis();
    initComposer();
    initTypeField();
    initMirror();
    tabApi.onShow = (name) => {
      if (name === 'mirror' && tabApi.mirrorShown) requestAnimationFrame(tabApi.mirrorShown);
      if (name === 'type' && tabApi.typeShown) requestAnimationFrame(tabApi.typeShown);
    };
    initTabs();
    initDialogs();

    setMode();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', () => { if (staged) { measure(); requestUpdate(); } });
    if ('ResizeObserver' in window) new ResizeObserver(() => { if (staged) { measure(); requestUpdate(); } }).observe(stage);
    window.addEventListener('load', () => { if (staged) { measure(); update(); } });
    [reduceMotion, tallQuery, narrowQuery, mediumQuery].forEach((mq) => onChange(mq, setMode));

        // Deep links such as lab.html#playground or lab.html#c-jarvis land on the right scene & step
    const routeHash = (instant) => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      if (sceneById(id)) {
        goTo(id, null, instant);
        return;
      }
      const item = byId.get(id);
      if (item) {
        if (item.panel && tabApi.select) tabApi.select(item.panel);
        goTo(item.stage, item.step, instant);
      }
    };
    if (location.hash) requestAnimationFrame(() => routeHash(true));
    window.addEventListener('hashchange', () => routeHash(false));
  };

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
