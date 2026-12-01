/* ==========================================================================
   RT WebSpace — Estimate engine (no DOM, no network)
   --------------------------------------------------------------------------
   Pure functions shared by the Contact page, the review screen and the PDF.
   All maths happens in whole US dollars; other currencies are display only.

   HOW THE ESTIMATE IS CALCULATED (low and high ends separately)
     1. Base            = the project type's starting range.
     2. Extra pages     = pages beyond the package allowance × page rate
                          (standard or complex). Low end uses the smallest
                          page count of the chosen band, high end the largest.
                          "Not sure yet" adds no pages until reviewed.
     3. Features        = sum of the selected paid features.
     4. Development     = (1 + 2 + 3) × complexity multiplier (0 / 10 / 20 %).
     5. Services        = one-time optional services (content writing is
                          rate × pages to write). Complexity does not apply.
     6. One-time total  = 4 + 5.
     7. Recurring       = monthly services, always kept separate from 6.
     Custom-quotation items are listed but never priced.
     Domain registration and hosting subscriptions are never included.
   ========================================================================== */
(function (root) {
  'use strict';

  const byId = (list, id) => (list || []).find((x) => x.id === id) || null;
  const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  const clampInt = (v, min, max, fallback) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };

  /** Page range for the chosen band, and how many of them are extra. */
  function pagePlan(answers, pricing, type) {
    const band = byId(pricing.pageCounts, answers.pages);
    const included = type ? type.includedPages : 0;
    if (!band || band.unsure) {
      return { band, included, min: null, max: null, extraLow: 0, extraHigh: 0, unsure: !!(band && band.unsure) };
    }
    return {
      band, included, min: band.min, max: band.max, unsure: false, openEnded: !!band.openEnded,
      extraLow: Math.max(0, band.min - included),
      extraHigh: Math.max(0, band.max - included),
    };
  }

  /** Is this service offered for the chosen project type? */
  function serviceApplies(service, typeId) {
    return !service.onlyFor || service.onlyFor.includes(typeId);
  }

  function calculate(answers, pricing) {
    answers = answers || {};
    const type = byId(pricing.projectTypes, answers.type);
    const result = {
      ready: !!type, type, lines: [], notes: [], customQuote: [],
      subtotal: { low: 0, high: 0 }, complexity: null, development: { low: 0, high: 0 },
      services: { low: 0, high: 0 }, oneTime: { low: 0, high: 0, openEnded: false }, recurring: null,
      pages: null,
    };
    result.customQuote = asList(answers.customQuote).map((id) => byId(pricing.customQuote, id)).filter(Boolean);
    if (!type) return result;

    let openEnded = false;
    const add = (line) => { result.lines.push(line); if (line.openEnded) openEnded = true; return line; };

    // 1. Base
    add({ key: 'base', group: 'base', label: type.label, detail: `Includes up to ${type.includedPages} page${type.includedPages === 1 ? '' : 's'}`, low: type.range[0], high: type.range[1] });

    // 2. Extra pages
    const plan = pagePlan(answers, pricing, type);
    result.pages = plan;
    if (plan.extraHigh > 0) {
      const style = answers.pageStyle === 'complex' ? 'complex' : 'standard';
      const rate = pricing.extraPage[style];
      const count = plan.extraLow === plan.extraHigh ? `${plan.extraHigh}` : `${plan.extraLow}–${plan.extraHigh}`;
      add({
        key: 'pages', group: 'pages', label: `Additional pages (${count})`, detail: rate.label,
        low: plan.extraLow * rate.range[0], high: plan.extraHigh * rate.range[1], openEnded: !!plan.openEnded,
      });
    }
    if (plan.unsure) result.notes.push('Page count not decided yet: no extra pages are counted until it is reviewed.');
    if (plan.openEnded) result.notes.push('Pages beyond 8 are quoted after review.');

    // 3. Paid features
    asList(answers.features).forEach((id) => {
      const f = byId(pricing.features, id);
      if (f) add({ key: `feature:${id}`, group: 'feature', label: f.label, low: f.range[0], high: f.range[1], openEnded: !!f.openEnded });
    });

    result.subtotal = result.lines.reduce((s, l) => ({ low: s.low + l.low, high: s.high + l.high }), { low: 0, high: 0 });

    // 4. Complexity on the development subtotal
    const cx = byId(pricing.complexity, answers.complexity) || pricing.complexity[0];
    const cxLow = Math.round(result.subtotal.low * cx.pct / 100);
    const cxHigh = Math.round(result.subtotal.high * cx.pct / 100);
    result.complexity = { id: cx.id, label: cx.label, pct: cx.pct, low: cxLow, high: cxHigh };
    if (cx.pct > 0) add({ key: 'complexity', group: 'complexity', label: `${cx.label} complexity (+${cx.pct}%)`, detail: 'Applied to development', low: cxLow, high: cxHigh });
    result.development = { low: result.subtotal.low + cxLow, high: result.subtotal.high + cxHigh };

    // 5. Optional services (one-time) and 7. recurring
    let recurring = null;
    asList(answers.services).forEach((id) => {
      const s = byId(pricing.services, id);
      if (!s || !serviceApplies(s, type.id)) return;
      if (s.recurring) {
        add({ key: `service:${id}`, group: 'recurring', label: s.label, detail: `Per ${s.recurring}`, low: s.range[0], high: s.range[1], recurring: s.recurring });
        recurring = recurring || { low: 0, high: 0, period: s.recurring };
        recurring.low += s.range[0]; recurring.high += s.range[1];
        return;
      }
      if (s.per === 'page') {
        const fallback = plan.max || type.includedPages;
        const n = clampInt(answers.writingPages, 1, 100, fallback);
        add({ key: `service:${id}`, group: 'service', label: `${s.label} (${n} page${n === 1 ? '' : 's'})`, detail: `${s.range[0]}–${s.range[1]} USD per page`, low: n * s.range[0], high: n * s.range[1] });
        return;
      }
      add({ key: `service:${id}`, group: 'service', label: s.label, low: s.range[0], high: s.range[1] });
    });
    result.services = result.lines.filter((l) => l.group === 'service').reduce((s, l) => ({ low: s.low + l.low, high: s.high + l.high }), { low: 0, high: 0 });

    // 6. One-time total
    result.oneTime = { low: result.development.low + result.services.low, high: result.development.high + result.services.high, openEnded };
    result.recurring = recurring;
    return result;
  }

  /* ---------------------------------------------------- Currency */
  const USD_SNAPSHOT = Object.freeze({ base: 'USD', currency: 'USD', rate: 1, date: null, provider: null });

  function convert(usd, snapshot) {
    const rate = snapshot && snapshot.rate ? snapshot.rate : 1;
    return Math.round(usd * rate);
  }

  function formatMoney(amount, currency, opts) {
    const code = opts && opts.code;
    try {
      return new Intl.NumberFormat('en', {
        style: 'currency', currency, currencyDisplay: code ? 'code' : 'narrowSymbol',
        minimumFractionDigits: 0, maximumFractionDigits: 0,
      }).format(amount).replace(/\u00a0/g, ' ');
    } catch (e) {
      return `${currency} ${Math.round(amount).toLocaleString('en')}`;
    }
  }

  /** "€364 – €546", or "€364 – €546+" when the top end is open. */
  function formatRange(low, high, snapshot, opts) {
    const s = snapshot || USD_SNAPSHOT;
    const cur = s.currency;
    const lo = formatMoney(convert(low, s), cur, opts);
    const hi = formatMoney(convert(high, s), cur, opts);
    const plus = opts && opts.openEnded ? '+' : '';
    return low === high ? lo + plus : `${lo} – ${hi}${plus}`;
  }

  /* ---------------------------------------------------- Reference ID
     RTW-<year>-<6 random characters> from the browser's cryptographic
     random generator (Crockford alphabet: no I, L, O or U), so two
     visitors are very unlikely to ever get the same reference. */
  const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function makeReference(date, randomValues) {
    const year = (date || new Date()).getFullYear();
    const bytes = new Uint8Array(6);
    (randomValues || ((a) => root.crypto.getRandomValues(a)))(bytes);
    let id = '';
    bytes.forEach((b) => { id += ALPHABET[b % 32]; });           // 256 is a multiple of 32: no bias
    return `RTW-${year}-${id}`;
  }

  /* ---------------------------------------------------- Time zones */
  function tzOffsetMs(date, timeZone) {
    const parts = {};
    new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(date).forEach((p) => { parts[p.type] = p.value; });
    const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
    return asUtc - Math.floor(date.getTime() / 1000) * 1000;
  }

  /** Wall-clock date ("2026-11-25") and time ("10:00") in a time zone → Date. */
  function zonedToUtc(dateStr, timeStr, timeZone) {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    const [h, mi] = String(timeStr).split(':').map(Number);
    if (![y, m, d, h, mi].every(Number.isFinite)) return null;
    const guess = Date.UTC(y, m - 1, d, h, mi);
    const off1 = tzOffsetMs(new Date(guess), timeZone);
    let utc = guess - off1;
    const off2 = tzOffsetMs(new Date(utc), timeZone);
    if (off2 !== off1) utc = guess - off2;                       // daylight-saving edge
    return new Date(utc);
  }

  function formatInZone(date, timeZone) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true,
    }).format(date);
  }

  root.RTWEstimate = { calculate, pagePlan, serviceApplies, convert, formatMoney, formatRange, makeReference, zonedToUtc, formatInZone, USD_SNAPSHOT };
})(typeof window !== 'undefined' ? window : globalThis);
