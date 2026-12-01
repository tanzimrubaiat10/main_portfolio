/* Native FormSubmit handoff. No AJAX: robot verification and autoresponse stay enabled. */
(function (root) {
  'use strict';
  function resolveReturnUrl(config, currentUrl) {
    const configured = config.delivery.returnUrl;
    if (typeof configured !== 'string' || !configured.trim()) throw Error('Contact return address is not configured.');
    const url = new URL(configured);
    if (url.protocol !== 'https:' || url.username || url.password || url.origin !== new URL(currentUrl).origin) {
      throw Error('Contact return address must use HTTPS on this site’s own origin.');
    }
    return url;
  }
  function prepare(snapshot, config, currentUrl, token) {
    const url = resolveReturnUrl(config, currentUrl);
    url.search = '';
    url.hash = '';
    url.searchParams.set('receipt', token);
    const estimate = snapshot.estimate;
    const range = estimate ? root.RTWEstimate.formatRange(estimate.oneTime.low, estimate.oneTime.high, snapshot.rate, { code: true, openEnded: estimate.oneTime.openEnded }) : '';
    const summary = snapshot.summary;
    return {
      name: snapshot.answers.name,
      email: snapshot.answers.email,
      _subject: `RT WebSpace | ${snapshot.kind} | ${snapshot.reference}`,
      _next: url.href,
      _captcha: 'true',
      _template: 'table',
      _honey: snapshot.answers['_honey'] || '',
      _autoresponse: `Thank you for contacting RT WebSpace. Your inquiry has been received.\nReference: ${snapshot.reference}\n${summary}${range ? '\nIndicative estimate: ' + range : ''}\n${snapshot.kind === 'call' ? 'This is a call request, not a confirmed booking.\n' : ''}${config.delivery.responseTime ? 'Expected reply: ' + config.delivery.responseTime + '\n' : ''}Contact: ${config.contact.email}\nWhatsApp: +${config.contact.whatsapp}\nFinal pricing and scope are subject to review and confirmation.`,
      'Inquiry reference': snapshot.reference,
      'Inquiry type': snapshot.kind,
      'Submitted at (UTC)': snapshot.submittedAt,
      'Inquiry summary': summary,
      'Complete inquiry and estimate (JSON)': JSON.stringify(snapshot, null, 2),
    };
  }
  // A return URL alone never establishes success. The matching pending handoff
  // and FormSubmit browser referrer are required. This is not a signed receipt.
  function acceptReturn(pending, token, referrer, now) {
    if (!pending || pending.status !== 'pending' || pending.token !== token || !token) return false;
    const age = now - Date.parse(pending.snapshot.submittedAt);
    if (!Number.isFinite(age) || age < 0 || age > 24 * 60 * 60 * 1000) return false;
    try { return new URL(referrer).origin === 'https://formsubmit.co'; } catch (_) { return false; }
  }
  root.RTWDelivery = { prepare, acceptReturn, resolveReturnUrl };
})(typeof window !== 'undefined' ? window : globalThis);