/* ==========================================================================
   RT WebSpace — Projects page
   --------------------------------------------------------------------------
   Reads window.RTWS_PROJECTS (js/projects-data.js) and builds:
     1. The catalogue in the opening section.
     2. The exhibition:
        - Stage mode (tablet/desktop): one sticky stage with top niche filter
          tabs, cinematic transition cross-fades, and horizontal right-to-left
          3D slide movement on vertical scroll.
        - Chapter mode (phones, short screens): top niche filter tabs +
          stacked chapters that reveal smoothly as they enter the viewport.
     3. The quick view (a native <dialog>).
   Shared behaviour (header, menu, reveals, cursor, year) stays in main2.js.
   ========================================================================== */
(() => {
  'use strict';

  const projects = Array.isArray(window.RTWS_PROJECTS) ? window.RTWS_PROJECTS : [];
  const exhibit = document.querySelector('[data-pj-exhibit]');
  if (!exhibit || !projects.length) return;

  const doc = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stageQuery = window.matchMedia('(min-height: 28em)');
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const pad = (n) => String(n).padStart(2, '0');
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
  const host = (url) => { try { return new URL(url).host; } catch (e) { return ''; } };

  const allCount = projects.length;
  const allTotal = pad(allCount);
  const numberOf = (origIdx) => projects[origIdx].number || pad(origIdx + 1);
  const slug = (origIdx) => esc(projects[origIdx].id || 'project-' + (origIdx + 1));
  const isReduced = () => reduceMotion.matches;

  const categories = ['All', ...new Set(projects.map((p) => p.category).filter(Boolean))];
  const urlParams = new URLSearchParams(window.location.search);
  const reqCat = (urlParams.get('niche') || urlParams.get('category') || '').trim().toLowerCase();
  const initialCat = categories.find((c) => c.toLowerCase() === reqCat) || 'All';
  const reqProjectId = (urlParams.get('project') || '').trim().toLowerCase();
  const initialProjectIndex = reqProjectId
    ? projects.findIndex((p) => p.id.toLowerCase() === reqProjectId)
    : -1;
  const getFilteredEntries = (cat) =>
    projects
      .map((project, origIdx) => ({ project, origIdx }))
      .filter(({ project }) => cat === 'All' || project.category === cat);
  /* ------------------------------------------------ Shared markup pieces */
  const filterBarHTML = (activeCat) => `
    <div class="pj-filters" role="tablist" aria-label="Filter projects by category">
      ${categories.map((cat) => `
        <button type="button" class="pj-filter-btn" role="tab"
                aria-selected="${cat === activeCat ? 'true' : 'false'}"
                data-pj-filter="${esc(cat)}">
          ${esc(cat)}
        </button>`).join('')}
    </div>`;

  const metaHTML = (origIdx) => `
    <p class="pj-meta">
      <span class="pj-meta__num">${esc(numberOf(origIdx))}</span>
      <span class="pj-meta__rule" aria-hidden="true"></span>
      <span class="pj-meta__cat">${esc(projects[origIdx].category)}</span>
    </p>`;

  const specRows = (p, withStatus) => {
    const rows = [];
    if (p.projectType) rows.push(['Type', p.projectType]);
    if (Array.isArray(p.technologies) && p.technologies.length) rows.push(['Built with', p.technologies.join(' · ')]);
    if (withStatus && p.status) rows.push(['Status', p.status]);
    return rows;
  };

  const specsHTML = (p, cls, withStatus = false) => {
    const rows = specRows(p, withStatus);
    if (!rows.length) return '';
    return `<dl class="pj-specs ${cls}">${rows
      .map(([k, v]) => `<div class="pj-specs__row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
      .join('')}</dl>`;
  };

  const imgAttrs = (img) => {
    if (!img) return '';
    const size = img.width && img.height ? ` width="${+img.width}" height="${+img.height}"` : '';
    return `alt="${esc(img.alt || '')}"${size}`;
  };

  const browserBar = (p) => `
    <div class="browser__bar" aria-hidden="true"><i></i><i></i><i></i><span>${esc(host(p.liveUrl) || p.title)}</span></div>`;

  /* ------------------------------------------------ 1. Catalogue */
  const catalogue = $('[data-pj-catalogue]');
  if (catalogue) {
    catalogue.innerHTML = projects.map((p, i) => `
      <li>
        <button type="button" class="pj-catalogue__item" data-pj-jump="${i}">
          <span class="pj-catalogue__num">${esc(numberOf(i))}</span>
          <span class="pj-catalogue__title">${esc(p.title)}</span>
          <span class="pj-catalogue__cat">${esc(p.category)}</span>
        </button>
      </li>`).join('');
  }
  $$('[data-pj-total]').forEach((el) => { el.textContent = allTotal; });

  /* ------------------------------------------------ 2a. Stage mode */
  let jumpTo = () => {};

  function buildStage() {
    exhibit.classList.add('pj-exhibit--stage');

    let activeCat = initialCat;
    let entries = getFilteredEntries(activeCat);
    let active = 0;
    let inView = true;
    let ticking = false;
    let isSwitching = false;
    let switchTimer = 0;
    let settleTimer = 0;
    const leaveTimers = new Map();

    const wrap = document.createElement('div');
    wrap.className = 'pj-track';
    wrap.style.setProperty('--pj-count', entries.length);
    wrap.innerHTML = `
      <div class="pj-sticky">
        <div class="container pj-layout">
          ${filterBarHTML(activeCat)}
          <div class="pj-info"></div>
          <div class="pj-stage">
            <div class="browser pj-stage__frame">
              <div class="browser__bar" aria-hidden="true"><i></i><i></i><i></i><span class="pj-stage__url"></span></div>
              <div class="pj-stage__view"></div>
            </div>
            <p class="pj-stage__hint" aria-hidden="true">Select the preview to open the project</p>
          </div>
          <nav class="pj-index" aria-label="Jump to a project">
            <p class="pj-index__count" aria-hidden="true"><span class="pj-index__cur"></span><span class="pj-index__of"></span></p>
            <ol class="pj-index__list"></ol>
            <span class="pj-index__line" aria-hidden="true"><span class="pj-index__bar"></span></span>
          </nav>
        </div>
      </div>`;
    exhibit.appendChild(wrap);

    const layoutEl = $('.pj-layout', wrap);
    const infoEl = $('.pj-info', wrap);
    const viewEl = $('.pj-stage__view', wrap);
    const listEl = $('.pj-index__list', wrap);
    const curEl = $('.pj-index__cur', wrap);
    const ofEl = $('.pj-index__of', wrap);
    const urlEl = $('.pj-stage__url', wrap);
    const bar = $('.pj-index__bar', wrap);
    const filterBtns = $$('.pj-filter-btn', wrap);

    let panels = [];
    let slides = [];
    let btns = [];

    const renderFilteredStage = () => {
      const count = entries.length;
      const totalStr = pad(count);
      wrap.style.setProperty('--pj-count', count);
      active = 0;

      infoEl.innerHTML = entries.map(({ project: p, origIdx }, idx) => `
        <article class="pj-panel${idx === 0 ? ' is-active' : ''}" id="project-${slug(origIdx)}"
                 aria-labelledby="pj-title-${slug(origIdx)}"${idx === 0 ? '' : ' aria-hidden="true"'}>
          ${metaHTML(origIdx)}
          <h3 class="pj-panel__title" id="pj-title-${slug(origIdx)}">
            <button type="button" class="pj-panel__open" data-pj-open="${origIdx}">${esc(p.title)}</button>
          </h3>
          ${p.summary ? `<p class="pj-panel__desc">${esc(p.summary)}</p>` : ''}
          ${specsHTML(p, 'pj-panel__specs')}
          <button type="button" class="link-arrow pj-panel__cta" data-pj-open="${origIdx}">View project <span aria-hidden="true">→</span></button>
        </article>`).join('');

      viewEl.innerHTML = entries.map(({ project: p, origIdx }) => `
        <figure class="pj-slide" data-pj-open="${origIdx}" data-cursor="view">
          <img src="${esc(p.image && p.image.src)}" ${imgAttrs(p.image)} decoding="async">
        </figure>`).join('');

      listEl.innerHTML = entries.map(({ project: p, origIdx }, idx) => `
        <li><button type="button" class="pj-index__btn" data-pj-stage-jump="${idx}"${idx === 0 ? ' aria-current="true"' : ''}>
          <span class="visually-hidden">Show project </span>${esc(numberOf(origIdx))}<span class="visually-hidden">: ${esc(p.title)}</span>
        </button></li>`).join('');

      const first = entries[0];
      curEl.textContent = first ? numberOf(first.origIdx) : '00';
      ofEl.textContent = `/ ${totalStr}`;
      urlEl.textContent = first ? (host(first.project.liveUrl) || first.project.title) : '';

      panels = $$('.pj-panel', wrap);
      slides = $$('.pj-slide', wrap);
      btns = $$('.pj-index__btn', wrap);
    };

    const setActive = (next) => {
      if (next === active || !panels[next]) return;
      const prev = panels[active];
      const curr = panels[next];
      if (prev) {
        clearTimeout(leaveTimers.get(prev));
        prev.classList.remove('is-active');
        prev.classList.add('is-leaving');
        prev.setAttribute('aria-hidden', 'true');
        leaveTimers.set(prev, setTimeout(() => prev.classList.remove('is-leaving'), 600));
      }

      clearTimeout(leaveTimers.get(curr));
      curr.classList.remove('is-leaving');
      curr.removeAttribute('aria-hidden');
      void curr.offsetWidth;
      curr.classList.add('is-active');

      btns.forEach((b, i) => b.setAttribute('aria-current', i === next ? 'true' : 'false'));
      const entry = entries[next];
      if (entry) {
        curEl.textContent = numberOf(entry.origIdx);
        urlEl.textContent = host(entry.project.liveUrl) || entry.project.title;
        urlEl.classList.remove('is-swapping');
        void urlEl.offsetWidth;
        urlEl.classList.add('is-swapping');
      }
      active = next;
    };

    const position = () => {
      const count = entries.length;
      if (count <= 1) return 0;
      const span = wrap.offsetHeight - window.innerHeight;
      if (span <= 0) return 0;
      const raw = clamp(-wrap.getBoundingClientRect().top / span, 0, 1) * (count - 1);
      const base = Math.floor(raw);
      const frac = raw - base;
      const smooth = frac * frac * (3 - 2 * frac);
      return base + smooth;
    };

    const paint = () => {
      ticking = false;
      const count = entries.length;
      const pos = position();
      const current = clamp(Math.round(pos), 0, Math.max(0, count - 1));

      slides.forEach((slide, i) => {
        if (isReduced()) {
          slide.style.transform = '';
          slide.style.opacity = i === current ? '1' : '0';
          slide.style.visibility = i === current ? '' : 'hidden';
          return;
        }
        const d = i - pos;
        const ad = Math.min(Math.abs(d), 1);
        const xPct = d * 100;
        const scale = 1 - ad * 0.08;
        const rotY = d * 6;
        slide.style.transform = `perspective(1200px) translate3d(${xPct.toFixed(2)}%, 0, 0) scale(${scale.toFixed(4)}) rotateY(${rotY.toFixed(2)}deg)`;
        slide.style.opacity = Math.max(0, 1 - Math.pow(ad, 1.35) * 1.15).toFixed(3);
        slide.style.visibility = ad >= 0.98 ? 'hidden' : '';
      });

      bar.style.transform = `scaleY(${count > 1 ? (pos / (count - 1)).toFixed(4) : 1})`;
      setActive(current);
    };

    const settleToNearest = () => {
      const count = entries.length;
      if (isReduced() || !inView || count <= 1) return;
      const rect = wrap.getBoundingClientRect();
      const span = wrap.offsetHeight - window.innerHeight;
      if (span <= 0 || rect.top > 0 || rect.bottom < window.innerHeight) return;
      const raw = clamp(-rect.top / span, 0, 1) * (count - 1);
      const nearest = clamp(Math.round(raw), Math.max(0, active - 1), Math.min(count - 1, active + 1));
      if (Math.abs(raw - nearest) < 0.03) return;
      const wrapTop = wrap.getBoundingClientRect().top + window.scrollY;
      const target = wrapTop + (span * nearest) / (count - 1);
      window.scrollTo({ top: target, behavior: 'smooth' });
    };

    const request = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(paint);
      }
    };

    const scrollToStageIndex = (stageIdx, smooth = true) => {
      const count = entries.length;
      const wrapTop = wrap.getBoundingClientRect().top + window.scrollY;
      const span = wrap.offsetHeight - window.innerHeight;
      const target = count > 1 && span > 0 ? wrapTop + (span * stageIdx) / (count - 1) : wrapTop;
      window.scrollTo({ top: target, behavior: smooth && !isReduced() ? 'smooth' : 'auto' });
    };

    const applyFilter = (cat) => {
      if (cat === activeCat || isSwitching) return;
      const nextEntries = getFilteredEntries(cat);
      if (!nextEntries.length) return;

      activeCat = cat;
      filterBtns.forEach((btn) => {
        btn.setAttribute('aria-selected', btn.dataset.pjFilter === cat ? 'true' : 'false');
      });

      const performSwap = () => {
        leaveTimers.forEach((t) => clearTimeout(t));
        leaveTimers.clear();
        entries = nextEntries;
        renderFilteredStage();
        scrollToStageIndex(0, false);
        paint();
      };

      if (isReduced()) {
        performSwap();
        return;
      }

      isSwitching = true;
      clearTimeout(switchTimer);
      layoutEl.classList.add('is-filtering-out');

      switchTimer = setTimeout(() => {
        performSwap();
        layoutEl.classList.remove('is-filtering-out');
        layoutEl.classList.add('is-filtering-in');
        void layoutEl.offsetWidth;
        requestAnimationFrame(() => {
          layoutEl.classList.remove('is-filtering-in');
          isSwitching = false;
        });
      }, 280);
    };

    const onStageClick = (e) => {
      const filterBtn = e.target.closest('[data-pj-filter]');
      if (filterBtn) {
        applyFilter(filterBtn.dataset.pjFilter);
        return;
      }
      const stageJump = e.target.closest('[data-pj-stage-jump]');
      if (stageJump) {
        scrollToStageIndex(+stageJump.dataset.pjStageJump, true);
      }
    };

    const onScroll = () => {
      if (!inView) return;
      request();
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settleToNearest, 140);
    };

        // Horizontal touch-swipe navigation on the Selected Work stage (mobile/tablet)
    const stageEl = $('.pj-stage', wrap);
    let swipeX = 0;
    let swipeY = 0;

        const onTouchStart = (e) => {
      if (e.touches.length !== 1 || isSwitching) return;
      swipeX = e.touches[0].clientX;
      swipeY = e.touches[0].clientY;
    };

    const onTouchEnd = (e) => {
      if (!swipeX || e.changedTouches.length !== 1 || entries.length <= 1) return;
      const dx = e.changedTouches[0].clientX - swipeX;
      const dy = e.changedTouches[0].clientY - swipeY;

      // Require intentional horizontal swipe (42px+ and clearly wider than vertical drift)
      if (Math.abs(dx) < 42 || Math.abs(dx) <= Math.abs(dy) * 1.3) return;

      const dir = dx < 0 ? 1 : -1;
      const nextIdx = clamp(active + dir, 0, entries.length - 1);
      if (nextIdx !== active) {
        scrollToStageIndex(nextIdx, true);
      }
    };

    [stageEl, infoEl].forEach((el) => {
      if (!el) return;
      el.addEventListener('touchstart', onTouchStart, { passive: true });
      el.addEventListener('touchend', onTouchEnd, { passive: true });
    });

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) request();
    }, { rootMargin: '25% 0px 25% 0px' });
    io.observe(wrap);

    wrap.addEventListener('click', onStageClick);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', request, { passive: true });

    renderFilteredStage();
    paint();

        jumpTo = (origIdx, smooth = true) => {
      if (activeCat !== 'All') {
        activeCat = 'All';
        filterBtns.forEach((btn) => {
          btn.setAttribute('aria-selected', btn.dataset.pjFilter === 'All' ? 'true' : 'false');
        });
        entries = getFilteredEntries('All');
        renderFilteredStage();
        paint();
      }
      const stageIdx = entries.findIndex((item) => item.origIdx === origIdx);
      if (stageIdx >= 0) scrollToStageIndex(stageIdx, smooth);
    };

        return () => {
      io.disconnect();
      wrap.removeEventListener('click', onStageClick);
      [stageEl, infoEl].forEach((el) => {
        if (!el) return;
        el.removeEventListener('touchstart', onTouchStart);
        el.removeEventListener('touchend', onTouchEnd);
      });
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', request);
      clearTimeout(settleTimer);
      clearTimeout(switchTimer);
      leaveTimers.forEach((t) => clearTimeout(t));
      exhibit.classList.remove('pj-exhibit--stage');
      wrap.remove();
    };
  }

  /* ------------------------------------------------ 2b. Chapter mode */
  function buildChapters() {
    exhibit.classList.add('pj-exhibit--chapters');
    let activeCat = initialCat;
    let switchTimer = 0;

    const shell = document.createElement('div');
    shell.className = 'container pj-chapters-wrap';
    shell.innerHTML = `
      ${filterBarHTML(activeCat)}
      <ol class="pj-chapters"></ol>`;
    exhibit.appendChild(shell);

    const list = $('.pj-chapters', shell);
    const filterBtns = $$('.pj-filter-btn', shell);
    let io = null;

    const renderChapterList = (entries) => {
      if (io) io.disconnect();
      list.innerHTML = entries.map(({ project: p, origIdx }) => `
        <li class="pj-chapter" id="project-${slug(origIdx)}">
          <article aria-labelledby="pj-ch-title-${slug(origIdx)}">
            <figure class="browser pj-chapter__media" data-pj-open="${origIdx}">
              ${browserBar(p)}
              <div class="pj-chapter__view">
                <img src="${esc(p.image && p.image.src)}" ${imgAttrs(p.image)} loading="lazy" decoding="async">
              </div>
            </figure>
            <div class="pj-chapter__info">
              ${metaHTML(origIdx)}
              <h3 class="pj-panel__title" id="pj-ch-title-${slug(origIdx)}">
                <button type="button" class="pj-panel__open" data-pj-open="${origIdx}">${esc(p.title)}</button>
              </h3>
              ${p.summary ? `<p class="pj-panel__desc">${esc(p.summary)}</p>` : ''}
              ${specsHTML(p, 'pj-panel__specs')}
              <button type="button" class="link-arrow pj-panel__cta" data-pj-open="${origIdx}">View project <span aria-hidden="true">→</span></button>
            </div>
          </article>
        </li>`).join('');

      const chapters = $$('.pj-chapter', list);
      if (isReduced() || !('IntersectionObserver' in window)) {
        chapters.forEach((c) => c.classList.add('is-in'));
      } else {
        io = new IntersectionObserver((observed) => {
          observed.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('is-in');
              io.unobserve(e.target);
            }
          });
        }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
        chapters.forEach((c) => io.observe(c));
      }
      return chapters;
    };

    let currentChapters = renderChapterList(getFilteredEntries(activeCat));

    const applyChapterFilter = (cat) => {
      if (cat === activeCat) return;
      const nextEntries = getFilteredEntries(cat);
      if (!nextEntries.length) return;

      activeCat = cat;
      filterBtns.forEach((btn) => {
        btn.setAttribute('aria-selected', btn.dataset.pjFilter === cat ? 'true' : 'false');
      });

      if (isReduced()) {
        currentChapters = renderChapterList(nextEntries);
        return;
      }

      clearTimeout(switchTimer);
      list.classList.add('is-filtering-out');
      switchTimer = setTimeout(() => {
        currentChapters = renderChapterList(nextEntries);
        list.classList.remove('is-filtering-out');
        list.classList.add('is-filtering-in');
        void list.offsetWidth;
        requestAnimationFrame(() => list.classList.remove('is-filtering-in'));
      }, 260);
    };

    const onShellClick = (e) => {
      const btn = e.target.closest('[data-pj-filter]');
      if (btn) applyChapterFilter(btn.dataset.pjFilter);
    };
    shell.addEventListener('click', onShellClick);

        jumpTo = (origIdx, smooth = true) => {
      if (activeCat !== 'All') {
        activeCat = 'All';
        filterBtns.forEach((btn) => {
          btn.setAttribute('aria-selected', btn.dataset.pjFilter === 'All' ? 'true' : 'false');
        });
        entries = getFilteredEntries('All');
        renderFilteredStage();
        paint();
      }
      const stageIdx = entries.findIndex((item) => item.origIdx === origIdx);
      if (stageIdx >= 0) scrollToStageIndex(stageIdx, smooth);
    };

    return () => {
      if (io) io.disconnect();
      clearTimeout(switchTimer);
      shell.removeEventListener('click', onShellClick);
      exhibit.classList.remove('pj-exhibit--chapters');
      shell.remove();
    };
  }

  /* ------------------------------------------------ Mode switching */
  let teardown = null;
    const render = () => {
    if (teardown) teardown();
    teardown = stageQuery.matches ? buildStage() : buildChapters();
  };
  render();
  stageQuery.addEventListener('change', render);
  reduceMotion.addEventListener('change', render);

  // Deep-link from Home page (?project=<id>): jump to that project & open Quick View
  if (initialProjectIndex >= 0) {
    jumpTo(initialProjectIndex);
    requestAnimationFrame(() => {
      const focusTarget = $(`[data-pj-open="${initialProjectIndex}"]`, exhibit);
      openQuickView(initialProjectIndex, focusTarget);
    });
    history.replaceState(null, '', location.pathname);
  }

  /* ------------------------------------------------ 3. Quick view */
  const dialog = $('[data-pj-qv]');
  const canDialog = !!(dialog && typeof dialog.showModal === 'function');
  let trigger = null;
  let savedY = 0;
  let closing = false;

  const quickViewHTML = (i) => {
    const p = projects[i];
    const extra = Array.isArray(p.additionalImages) ? p.additionalImages.filter((img) => img && img.src) : [];
    const features = Array.isArray(p.features) ? p.features : [];
    return `
      <div class="pj-qv__scrim" data-pj-qv-scrim></div>
      <div class="pj-qv__panel">
        <div class="pj-qv__bar">
          ${metaHTML(i)}
          <button type="button" class="pj-qv__close" data-pj-qv-close>
            <span class="pj-qv__close-label">Close</span><span class="visually-hidden"> project details</span>
            <span class="pj-qv__close-icon" aria-hidden="true"></span>
          </button>
        </div>
        <div class="pj-qv__media">
          <figure class="browser pj-qv__frame">
            ${browserBar(p)}
            <img src="${esc(p.image && p.image.src)}" ${imgAttrs(p.image)} decoding="async">
          </figure>
          ${extra.map((img) => `
            <figure class="browser pj-qv__frame">
              ${browserBar(p)}
              <img src="${esc(img.src)}" ${imgAttrs(img)} loading="lazy" decoding="async">
            </figure>`).join('')}
        </div>
        <div class="pj-qv__info">
          <h2 class="pj-qv__title" id="pj-qv-title">${esc(p.title)}</h2>
          ${p.description || p.summary ? `<p class="pj-qv__desc">${esc(p.description || p.summary)}</p>` : ''}
          ${specsHTML(p, 'pj-qv__specs', true)}
          ${features.length ? `
            <h3 class="pj-qv__sub">Notable features</h3>
            <ul class="pj-qv__features">${features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
          ${p.liveUrl ? `
            <div class="pj-qv__actions">
              <a class="btn btn--solid" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer">
                Visit live website <span aria-hidden="true">↗</span><span class="visually-hidden"> (opens in a new tab)</span>
              </a>
            </div>` : ''}
        </div>
      </div>`;
  };

  const lockScroll = () => {
    savedY = window.scrollY;
    doc.style.setProperty('--pj-sbw', `${Math.max(0, window.innerWidth - doc.clientWidth)}px`);
    doc.classList.add('pj-locked');
  };

  const unlockScroll = () => {
    doc.classList.remove('pj-locked');
    doc.style.removeProperty('--pj-sbw');
    if (Math.abs(window.scrollY - savedY) > 1) {
      doc.style.scrollBehavior = 'auto';
      window.scrollTo(0, savedY);
      doc.style.scrollBehavior = '';
    }
  };

  const openQuickView = (i, from) => {
    const p = projects[i];
    if (!p) return;
    if (!canDialog) {
      if (p.liveUrl) window.open(p.liveUrl, '_blank', 'noopener');
      return;
    }
    if (dialog.open) return;
    trigger = from || null;
    dialog.innerHTML = quickViewHTML(i);
    lockScroll();
    dialog.showModal();
    const closeBtn = $('[data-pj-qv-close]', dialog);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
    requestAnimationFrame(() => requestAnimationFrame(() => dialog.classList.add('is-open')));
  };

  const closeQuickView = () => {
    if (!canDialog || !dialog.open || closing) return;
    closing = true;
    dialog.classList.remove('is-open');
    dialog.classList.add('is-closing');
    const finish = () => {
      dialog.classList.remove('is-closing');
      dialog.close();
      unlockScroll();
      const target = trigger && trigger.isConnected && !trigger.closest('[inert]') ? trigger : $('[data-pj-open]:not([aria-hidden] *)', exhibit);
      if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
      trigger = null;
      closing = false;
    };
    if (isReduced()) finish(); else setTimeout(finish, 420);
  };

  if (canDialog) {
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeQuickView(); });
    dialog.addEventListener('click', (e) => {
      if (e.target.closest('[data-pj-qv-close]') || e.target.hasAttribute('data-pj-qv-scrim')) closeQuickView();
    });
  }

  /* ------------------------------------------------ Delegated actions */
  document.addEventListener('click', (e) => {
    const jump = e.target.closest('[data-pj-jump]');
    if (jump) { jumpTo(+jump.dataset.pjJump); return; }
    const open = e.target.closest('[data-pj-open]');
    if (open && exhibit.contains(open)) {
      const focusable = open.matches('button') ? open : $('button[data-pj-open]', open.closest('.pj-chapter') || exhibit) || open;
      openQuickView(+open.dataset.pjOpen, focusable);
    }
  });
})();

/* Missing screenshot fallback: hide a broken <img> instead of showing the browser's broken-image icon. */
document.addEventListener('error', function (e) {
  var t = e.target;
  if (t && t.tagName === 'IMG' && t.closest('[data-pj-exhibit], [data-pj-qv]')) t.classList.add('is-missing');
}, true);
