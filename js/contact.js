/* RT WebSpace — Contact planner. Shared site scripts are never modified. */
(function () {
  'use strict';
  const C = window.RTW_CONTACT, E = window.RTWEstimate, D = window.RTWDelivery;
  if (!C || !E || !D) return;
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => [...scope.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const storage = { get(key, session = false) { try { return JSON.parse((session ? sessionStorage : localStorage).getItem(key)); } catch (_) { return null; } }, set(key, value, session = false) { try { (session ? sessionStorage : localStorage).setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; } }, remove(key, session = false) { try { (session ? sessionStorage : localStorage).removeItem(key); } catch (_) {} } };
  const draftKey = 'rtw-contact-draft-v1', pendingKey = 'rtw-contact-handoff-v1', receiptKey = 'rtw-contact-receipt-v1';
  const wizard = $('[data-ct-wizard]');
  let step = 1, editing = false, sending = false, rate = {...E.USD_SNAPSHOT}, receipt = null;
  const lists = { ...C.pricing, budgets: C.budgets, pageStyles: Object.entries(C.pricing.extraPage).map(([id, v]) => ({id, label: v.label, range: v.range})) };
  const names = {projectTypes:'type',pageCounts:'pages',pageStyles:'pageStyle',features:'features',complexity:'complexity',services:'services',customQuote:'customQuote',budgets:'budget'};
  const multiples = ['features','services','customQuote'];
  $$('[data-ct-options]').forEach(el => {
    const key = el.dataset.ctOptions, name = names[key];
    el.innerHTML = lists[key].map(item => {
      const cls = el.classList.contains('ct-chips') ? 'ct-chip' : multiples.includes(name) ? 'ct-check' : 'ct-card';
      const note = item.note || (item.includedPages ? `Includes up to ${item.includedPages} pages` : '');
      const price = item.range ? `${E.formatRange(...item.range, rate, {openEnded:item.openEnded})}${item.recurring ? ' / month' : item.per ? ' / page' : ''}` : item.pct !== undefined ? `+${item.pct}% development` : '';
      if (cls === 'ct-chip') return `<label class="ct-chip"><input type="radio" name="${name}" value="${esc(item.id)}"><span>${esc(item.label)}</span></label>`;
      return `<label class="${cls}"${item.onlyFor ? ' data-only-for="'+esc(item.onlyFor.join(','))+'"' : ''}><input type="${multiples.includes(name)?'checkbox':'radio'}" name="${name}" value="${esc(item.id)}"><span><span class="ct-card__label">${esc(item.label)}</span>${note?'<span class="ct-card__note">'+esc(note)+'</span>':''}${price?'<span class="ct-check__range" data-price-group="'+key+'" data-price-id="'+esc(item.id)+'">'+esc(price)+'</span>':''}</span></label>`;
    }).join('');
  });
  $('[data-ct-included]').innerHTML = C.pricing.included.map(t=>`<li>${esc(t)}</li>`).join('');
  function answers(form) {
    const out = {};
    $$('input,select,textarea', form).forEach(el => {
      if (!el.name || el.closest('.ct-cond[hidden]') || el.closest('[data-only-for][hidden]')) return;
      if (el.type === 'checkbox') { out[el.name] ||= []; if(el.checked) out[el.name].push(el.value); }
      else if (el.type !== 'radio' || el.checked) out[el.name] = el.value.trim();
    });
    return out;
  }
  function allAnswers(form) {
    const out = {};
    $$('input,select,textarea',form).forEach(el=>{
      if(!el.name) return;
      if(el.type==='checkbox') {out[el.name] ||= []; if(el.checked) out[el.name].push(el.value);}
      else if(el.type!=='radio'||el.checked) out[el.name]=el.value;
    });
    return out;
  }
  function restore(form, data) {
    $$('input,select,textarea',form).forEach(el=>{
      const value=data[el.name]; if(value===undefined) return;
      if(el.type==='checkbox') el.checked=Array.isArray(value)&&value.includes(el.value);
      else if(el.type==='radio') el.checked=value===el.value;
      else el.value=value;
    });
  }
  function save() {
    const a=allAnswers(wizard); delete a.phone; delete a._honey;
    const ok=storage.set(draftKey,{step,answers:a});
    $('[data-ct-saved] span').textContent=ok?'Progress is saved in this browser on this device only.':'Browser storage is unavailable. Keep this tab open to retain your answers.';
  }
  function conditions() {
    const a=allAnswers(wizard);
    $$('[data-when]',wizard).forEach(el=>{
      const text=el.dataset.when, op=text.includes('~')?'~':'=', [key,value]=text.split(op);
      const allowed=value.split('|');
      el.hidden=op==='~'?!allowed.some(v=>(a[key]||[]).includes(v)):!allowed.includes(a[key]);
    });
    $$('[data-only-for]',wizard).forEach(el=>el.hidden=!el.dataset.onlyFor.split(',').includes(a.type));
    const estimate=E.calculate(answers(wizard),C.pricing);
    $('[data-ct-pagestyle]').hidden=!estimate.pages || estimate.pages.extraHigh===0;
    $('[data-ct-pagehint]').textContent=estimate.type?`${estimate.type.label} includes up to ${estimate.type.includedPages} page${estimate.type.includedPages===1?'':'s'}. Only additional pages are charged.`:'';
    $('#f-url').required=a.type==='redesign'; $('[data-ct-urlflag]').textContent=a.type==='redesign'?'Required':'Optional';
    $('#f-phone').required=['WhatsApp','Phone call'].includes(a.method); $('[data-ct-phoneflag]').textContent=$('#f-phone').required?'Required':'Optional';
    $('[data-ct-quote-note]').hidden=!estimate.customQuote.length;
  }
  function estimateHTML(r,snapshot=rate) {
    if(!r.ready) return '<p class="ct-est__empty">A starting point for your next website.</p>';
    const money=(lo,hi,openEnded)=>E.formatRange(lo,hi,snapshot,{code:true,openEnded});
    return `<div class="ct-est__lines">${r.lines.map(l=>`<div class="ct-est__line"><span>${esc(l.label)}</span><span>${esc(money(l.low,l.high,l.openEnded))}${l.recurring?' / month':''}</span>${l.detail?'<small>'+esc(l.detail)+'</small>':''}</div>`).join('')}</div><div class="ct-est__total"><p class="ct-label">One-time estimate</p><p class="ct-est__amount">${esc(money(r.oneTime.low,r.oneTime.high,r.oneTime.openEnded))}</p>${r.recurring?'<p class="ct-est__monthly">'+esc(money(r.recurring.low,r.recurring.high))+' / month<span>Recurring maintenance — separate from the one-time total</span></p>':''}</div>${r.notes.map(n=>'<p class="ct-est__note">'+esc(n)+'</p>').join('')}${r.customQuote.length?'<p class="ct-est__note">Custom quotation required: '+esc(r.customQuote.map(x=>x.label).join(', '))+'. Not included in the automatic total.</p>':''}`;
  }
  function renderEstimate() {
    const r=E.calculate(answers(wizard),C.pricing);
    $('[data-ct-est-lines]').innerHTML=estimateHTML(r);
    $('[data-ct-mini]').textContent=r.ready?E.formatRange(r.oneTime.low,r.oneTime.high,rate,{openEnded:r.oneTime.openEnded}):'Choose a project type';
    $$('[data-price-group]').forEach(el=>{
      const item=lists[el.dataset.priceGroup].find(x=>x.id===el.dataset.priceId);
      if(item?.range) el.textContent=E.formatRange(...item.range,rate,{openEnded:item.openEnded})+(item.recurring?' / month':item.per?' / page':'');
    });
  }
  const labels={type:'Project type',pages:'Page count',projectName:'Project name',siteUrl:'Existing website',bizServices:'Services offered',bizArea:'Service area',landingGoal:'Page goal',landingAction:'Visitor action',pfWork:'Work type',pfSamples:'Samples',pfStyle:'Presentation',customDoes:'Website purpose',sells:'Online sales',shopProducts:'Product count',shopCart:'Cart needs',shopPayments:'Payment needs',rdProblems:'Current problems',rdImprove:'Desired improvements',description:'Description',pageStyle:'Additional page type',features:'Paid features',cfFields:'Contact form fields',cfTo:'Notification email',galleryCount:'Gallery size',calcWhat:'Calculator requirements',filterWhat:'Filtering requirements',integrationsWhat:'Integration requirements',complexity:'Complexity',services:'Optional services',writingPages:'Writing pages',writingLanguages:'Writing languages',analyticsPlatform:'Analytics',domain:'Domain and hosting',customQuote:'Custom quotation',budget:'Budget (informational)',deadline:'Deadline',deadlineDate:'Deadline date',priority:'Priority',notes:'Notes',name:'Client name',business:'Business name',email:'Email',phone:'Phone',method:'Communication',details:'Additional details',date:'Preferred date',time:'Preferred time',timezone:'Client time zone',reason:'Reason for call',subject:'Subject',message:'Message',ownerTime:'Bangladesh time'};
  function displayValue(key,value) {
    const group=Object.keys(names).find(k=>names[k]===key);
    const list=group?lists[group]:null;
    const translate=v=>list?.find(x=>x.id===v)?.label||({have:'Already owned',need:'Needed',unsure:'Not sure',date:'Specific date'}[v])||v;
    return Array.isArray(value)?value.map(translate).join(', '):translate(value);
  }
  function detailsHTML(a,keys) {
    return keys.filter(k=>a[k]!==undefined && String(a[k]).length && k!=='_honey').map(k=>`<div><dt>${esc(labels[k]||k)}</dt><dd>${esc(displayValue(k,a[k]))}</dd></div>`).join('');
  }
  const groups=[['Project basics',1,['type','pages','projectName','siteUrl','bizServices','bizArea','landingGoal','landingAction','pfWork','pfSamples','pfStyle','customDoes','sells','shopProducts','shopCart','shopPayments','rdProblems','rdImprove','description']],['Features and services',2,['pageStyle','features','cfFields','cfTo','galleryCount','calcWhat','filterWhat','integrationsWhat','complexity','services','writingPages','writingLanguages','analyticsPlatform','domain','customQuote']],['Budget and timeline',3,['budget','deadline','deadlineDate','priority','notes']],['Contact details',4,['name','business','email','phone','method','details']]];
  function review() {
    const a=answers(wizard),r=E.calculate(a,C.pricing);
    $('[data-ct-review]').innerHTML=groups.map(([title,n,keys])=>`<section class="ct-review__block"><div class="ct-review__head"><h3>${title}</h3><button class="ct-textbtn" type="button" data-ct-edit="${n}">Edit ${title.toLowerCase()}</button></div><dl>${detailsHTML(a,keys)}</dl></section>`).join('')+`<section class="ct-review__block"><h3>Estimate · ${esc(rate.currency)}</h3><p class="ct-hint">${esc(rateText())}</p>${estimateHTML(r)}</section>`;
  }
  function rateText(){return rate.currency==='USD'?'Prices in USD.':`1 USD = ${rate.rate} ${rate.currency} · ${rate.date} · Frankfurter daily reference rate.`;}
  const titles=['Project basics','Features & functionality','Budget & timeline','Your contact details','Review your inquiry'];
  function showStep(n,focus=true) {
    step=n; $$('[data-step]',wizard).forEach(el=>el.hidden=Number(el.dataset.step)!==step);
    $$('[data-ct-steps] li').forEach(el=>{const num=Number(el.dataset.step);el.classList.toggle('is-done',num<step);if(num===step) el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
    $('[data-ct-steptitle]').innerHTML=`<small>${step===5?'Final review':`Step ${step} of 4`}</small>${titles[step-1]}`;
    $('[data-ct-back]').hidden=step===1; $('[data-ct-next]').hidden=step===5; $('[data-ct-submit]').hidden=step!==5; $('[data-ct-toreview]').hidden=!editing||step===5;
    if(step===5) {editing=false; review();} save();
    if(focus) $('[data-ct-steptitle]').focus();
  }
  function validate(scope) {
    let first=null;
    $$('[data-err-for]',scope).forEach(el=>el.textContent='');
    $$('input,select,textarea',scope).forEach(el=>{
      el.removeAttribute('aria-invalid');
      if(el.closest('.ct-cond[hidden]')||el.closest('[data-only-for][hidden]')||el.type==='radio'||el.type==='checkbox')return;
      let msg='';
      if(el.required&&!el.value.trim())msg='Please complete this field.';
      else if(el.value && !el.checkValidity())msg=el.type==='email'?'Enter a valid email address.':el.type==='url'?'Enter a full website URL, starting with https://.':'Check this value.';
      if(el.type==='url'&&el.value) {try {if(!['http:','https:'].includes(new URL(el.value).protocol))msg='Use an http:// or https:// website URL.';}catch(_){msg='Enter a full website URL.';}}
      if(el.type==='date'&&el.value&&el.value<new Date().toLocaleDateString('en-CA'))msg='Choose today or a future date.';
      if(el.name==='phone'&&el.value&&!/^\+?[\d\s().-]{7,30}$/.test(el.value))msg='Enter a phone number with its country code.';
      if(msg){el.setAttribute('aria-invalid','true');const err=$(`[data-err-for="${el.name}"]`,scope);if(err){err.textContent=msg;err.id=el.id+'-error';el.setAttribute('aria-describedby',err.id);}first ||= el;}
    });
    $$('[data-group]',scope).forEach(el=>{
      if(!$('input:checked',el)){const err=$('[data-err-for]',el);if(err)err.textContent='Choose an option.';first ||= $('input',el);}
    });
    if(first){first.focus();return false;}return true;
  }
  function validateAll(){for(let n=1;n<=4;n++){const field=$(`[data-step="${n}"]`,wizard);if(!validate(field)){showStep(n);validate(field);return false;}}return true;}
  function change(){conditions();renderEstimate();save();if(step===5)review();}
  wizard.addEventListener('input',change);wizard.addEventListener('change',change);
  wizard.addEventListener('submit',e=>{e.preventDefault();if(step<5){if(validate($(`[data-step="${step}"]`,wizard)))showStep(step+1);}else submit('project',wizard);});
  $('[data-ct-next]').addEventListener('click',()=>{if(validate($(`[data-step="${step}"]`,wizard)))showStep(step+1);});
  $('[data-ct-back]').addEventListener('click',()=>showStep(Math.max(1,step-1)));
  $('[data-ct-toreview]').addEventListener('click',()=>{if(validateAll())showStep(5);});
  wizard.addEventListener('click',e=>{const b=e.target.closest('[data-ct-edit]');if(b){editing=true;showStep(Number(b.dataset.ctEdit));}});
  $('[data-ct-submit]').addEventListener('click',()=>submit('project',wizard));
  $('[data-ct-est-toggle]').addEventListener('click',e=>{const b=e.currentTarget;const expanded=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(expanded));$('[data-ct-est]').classList.toggle('is-expanded',expanded);});
    let activePath = null;
  let lastTabToggle = 0;

  function path(kind, reveal = true, scroll = true) {
    activePath = reveal ? kind : null;

    $$('[data-ct-tab], [data-ct-path-link]').forEach(el => {
      const targetKind = el.dataset.ctTab || el.dataset.ctPathLink;
      const isSelected = reveal && targetKind === kind;
      el.setAttribute('aria-selected', String(isSelected));
      if (el.hasAttribute('data-ct-tab')) {
        el.tabIndex = isSelected ? 0 : -1;
      }
    });

    const inquirySection = $('.ct-work') || document.getElementById('inquiry');
    if (inquirySection) {
      inquirySection.hidden = !reveal;
      inquirySection.style.display = reveal ? '' : 'none';
    }

    let targetPanel = null;
    $$('[data-ct-panel]').forEach(el => {
      const show = reveal && el.dataset.ctPanel === kind;
      el.hidden = !show;
      el.style.display = show ? '' : 'none';
      if (show) targetPanel = el;
    });

    if (!reveal && (location.hash === '#inquiry' || location.hash === '#call')) {
      history.replaceState(null, '', location.pathname + location.search);
    }

    if (reveal && scroll) {
      const scrollTarget = inquirySection || targetPanel;
      if (scrollTarget) {
        requestAnimationFrame(() => scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      }
    }
  }

  $$('[data-ct-tab], [data-ct-path-link]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const kind = el.dataset.ctTab || el.dataset.ctPathLink;
      const now = Date.now();

      if (activePath === kind) {
        if (now - lastTabToggle < 400) return;
        lastTabToggle = now;
        path(kind, false, false);
        return;
      }

      lastTabToggle = now;
      path(kind, true, true);
    });

    if (el.hasAttribute('data-ct-tab')) {
      el.addEventListener('keydown', (e) => {
        if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          const kind = e.key === 'Home' ? 'project' : e.key === 'End' ? 'call' : el.dataset.ctTab === 'project' ? 'call' : 'project';
          lastTabToggle = Date.now();
          path(kind, true, true);
          $(`[data-ct-tab="${kind}"]`).focus();
        }
      });
    }
  });
  const cur=$('[data-ct-currency]');cur.innerHTML=C.rates.currencies.map(c=>`<option value="${c.code}">${c.code}</option>`).join('');
  let currencyRequest=0;
  cur.addEventListener('change',async()=>{
    const seq=++currencyRequest,currency=cur.value;
    if(currency==='USD'){rate={...E.USD_SNAPSHOT};$('[data-ct-rate]').textContent=rateText();renderEstimate();if(step===5)review();return;}
    // Do not leave an old currency selected while awaiting a new rate.
    rate={...E.USD_SNAPSHOT};renderEstimate();if(step===5)review();$('[data-ct-rate]').textContent='Checking the daily reference rate…';
    try {
      let cached=storage.get('rtw-contact-rates-v1');
      if(!cached || Date.now()-cached.fetchedAt>C.rates.cacheHours*3600000 || cached.fetchedAt>Date.now()){
        const response=await fetch(C.rates.url+'?base=USD&quotes='+C.rates.currencies.filter(c=>c.code!=='USD').map(c=>c.code).join(','),{signal:AbortSignal.timeout(10000)});
        if(!response.ok)throw Error('rates');const rows=await response.json();if(!Array.isArray(rows))throw Error('rates');cached={rows,fetchedAt:Date.now()};storage.set('rtw-contact-rates-v1',cached);
      }
      const row=cached.rows.find(x=>x.base==='USD'&&x.quote===currency);
      const age=Date.now()-Date.parse(row?.date+'T00:00:00Z');
      if(!row||!Number.isFinite(row.rate)||row.rate<=0||!Number.isFinite(age)||age<0||age>4*86400000)throw Error('unsupported');
      if(seq!==currencyRequest)return;
      rate={base:'USD',currency,rate:row.rate,date:row.date,provider:C.rates.provider};$('[data-ct-rate]').textContent=rateText();
    }catch(_){if(seq!==currencyRequest)return;rate={...E.USD_SNAPSHOT};cur.value='USD';$('[data-ct-rate]').textContent='Exchange rates are unavailable. You can continue with USD.';}
    renderEstimate();if(step===5)review();
  });
  const tz=$('[data-ct-tz]');let zones;try{zones=Intl.supportedValuesOf('timeZone');}catch(_){zones=['Asia/Dhaka','UTC','America/New_York','Europe/London','Asia/Dubai'];}
  const detected=Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Dhaka';if(!zones.includes(detected))zones.push(detected);tz.innerHTML=zones.map(z=>`<option value="${esc(z)}">${esc(z.replace(/_/g,' '))}</option>`).join('');tz.value=detected;
  function callTime(){const a=answers($('[data-ct-form="call"]'));try{const d=E.zonedToUtc(a.date,a.time,a.timezone);$('[data-ct-bd]').textContent=d&&!Number.isNaN(d.getTime())?E.formatInZone(d,C.contact.ownerTimezone):'Pick a date and time to see it here.';}catch(_){$('[data-ct-bd]').textContent='Check the date, time and time zone.';}}
  $('[data-ct-form="call"]').addEventListener('input',callTime);$('[data-ct-form="call"]').addEventListener('change',callTime);
  $$('[data-ct-form]').forEach(form=>form.addEventListener('submit',e=>{e.preventDefault();submit(form.dataset.ctForm,form);}));
  function status(form,text,error=false){const el=$('[data-ct-status], [data-ct-form-status]',form);el.textContent=text;el.dataset.kind=error?'error':'';}
  function summary(kind,a,r){if(kind==='project')return `${a.projectName} · ${r.type.label} · ${displayValue('pages',a.pages)}`;if(kind==='call')return `Call request · ${a.date} ${a.time} (${a.timezone}) · ${a.reason}`;return `${a.subject}\n${a.message}`;}
  function unlock(){sending=false;$$('[data-ct-submit], [data-ct-form] button[type="submit"]').forEach(el=>el.disabled=false);}
  function submit(kind,form){
    if(sending)return;
    if(kind==='project'?!validateAll():!validate(form))return;
    const a=answers(form);
    if(kind==='call'){
      try {const when=E.zonedToUtc(a.date,a.time,a.timezone);if(!when||when.getTime()<=Date.now()){status(form,'Choose a future call time.',true);return;}a.ownerTime=E.formatInZone(when,C.contact.ownerTimezone);a.requestedUtc=when.toISOString();}catch(_){status(form,'Check your requested time and time zone.',true);return;}
      if(['WhatsApp call','Phone call'].includes(a.method)&&!a.phone){status(form,'Add a phone number for your requested call method.',true);$('#c-phone').focus();return;}
    }
    if(a._honey){status(form,'Your request could not be sent. Please contact me directly.',true);return;}
    const estimate=kind==='project'?E.calculate(a,C.pricing):null;
    const snapshot=JSON.parse(JSON.stringify({kind,answers:a,estimate,rate:{...rate},reference:E.makeReference(),submittedAt:new Date().toISOString(),summary:summary(kind,a,estimate)}));
    const token=crypto.randomUUID();
    let fields;
    try {fields=D.prepare(snapshot,C,location.href,token);}catch(_){status(form,'Online sending is not available yet. Your answers are retained. Please use email or WhatsApp to contact me.',true);return;}
    if(!storage.set(pendingKey,{token,status:'pending',snapshot},true)){status(form,'This browser cannot retain your inquiry during robot verification. Enable storage, or contact me directly; your answers remain here.',true);return;}
    const post=document.createElement('form');post.method='POST';post.action=C.delivery.endpoint;post.hidden=true;
    Object.entries(fields).forEach(([name,value])=>{const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;post.append(input);});
    document.body.append(post);sending=true;$$('[data-ct-submit], [data-ct-form] button[type="submit"]').forEach(el=>el.disabled=true);
    status(form,'Continue through FormSubmit’s robot check. If sending fails, return to this page; your answers are retained.');
    try{HTMLFormElement.prototype.submit.call(post);}catch(_){post.remove();unlock();status(form,'Sending could not start. Your answers are retained; please try again.',true);}
  }
  function success(snapshot){
    if(snapshot.kind==='project')storage.remove(draftKey);
    receipt=snapshot;path('project');wizard.hidden=true;$('[data-ct-success]').hidden=false;$('[data-ct-est]').hidden=true;$('.ct-wiz-head').hidden=true;
    $('[data-ct-success-ref]').textContent=snapshot.reference;
    $('#ct-success-title').innerHTML=snapshot.kind==='project'?'Thank you. Your inquiry <em>is in.</em>':'Thank you. Your request <em>is in.</em>';
    $('[data-ct-success-text]').textContent=snapshot.kind==='call'?'Your call request has been submitted. It is not a confirmed booking.':snapshot.kind==='general'?'Your question has been submitted. Thank you for getting in touch.':'Your project inquiry has been submitted through FormSubmit. Thank you for sharing your idea.';
    const rows=[['Reference',snapshot.reference],['Summary',snapshot.summary]];
    if(snapshot.estimate)rows.push(['One-time indicative estimate',E.formatRange(snapshot.estimate.oneTime.low,snapshot.estimate.oneTime.high,snapshot.rate,{code:true,openEnded:snapshot.estimate.oneTime.openEnded})]);
    if(snapshot.estimate?.recurring)rows.push(['Recurring maintenance',E.formatRange(snapshot.estimate.recurring.low,snapshot.estimate.recurring.high,snapshot.rate,{code:true})+' / month']);
    $('[data-ct-success-sum]').innerHTML=rows.map(([key,value])=>`<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('');
    $('[data-ct-next-steps]').textContent=(C.delivery.responseTime?'I normally reply '+C.delivery.responseTime+'. ':'')+'An acknowledgment is handled by FormSubmit. Check your inbox and spam folder; contact me with your reference if it does not arrive.';
    $('[data-ct-pdf]').hidden=snapshot.kind!=='project';$('#ct-success-title').focus({preventScroll:true});$('#inquiry').scrollIntoView({block:'start'});
  }
  const params=new URLSearchParams(location.search),token=params.get('receipt'),pending=storage.get(pendingKey,true);
  const draft=storage.get(draftKey);if(draft?.answers)restore(wizard,draft.answers);
  if(pending?.status==='pending'){
    const form=pending.snapshot.kind==='project'?wizard:$(`[data-ct-form="${pending.snapshot.kind}"]`);
    if(form)restore(form,pending.snapshot.answers);
  }
  conditions();renderEstimate();showStep(Math.min(5,Math.max(1,Number(draft?.step)||1)),false);
  // Start with Start a Project & Request a Call collapsed unless returning from submission or deep-linked
  const initialHash = location.hash.replace('#', '');
  if (!token && !pending) {
    if (initialHash === 'call') path('call', true);
    else if (initialHash === 'inquiry') path('project', true);
    else path('project', false);
  }
  if(token){
    if(D.acceptReturn(pending,token,document.referrer,Date.now())){
      storage.set(receiptKey,{token,snapshot:pending.snapshot},true);storage.remove(pendingKey,true);if(pending.snapshot.kind==='project')storage.remove(draftKey);success(pending.snapshot);
    }else{
      const saved=storage.get(receiptKey,true);
      if(saved?.token===token)success(saved.snapshot);
      else {path(pending?.snapshot.kind==='call'?'call':'project');const form=pending?.snapshot.kind==='general'?$('[data-ct-form="general"]'):pending?.snapshot.kind==='call'?$('[data-ct-form="call"]'):wizard;status(form,'We could not verify a successful return from FormSubmit. No success has been recorded. Your answers are retained; check your acknowledgment before retrying to avoid a duplicate.',true);if(form===wizard)showStep(5,false);}
    }
  }else if(pending){path(pending.snapshot.kind==='call'?'call':'project');const form=pending.snapshot.kind==='project'?wizard:$(`[data-ct-form="${pending.snapshot.kind}"]`);if(form)status(form,'Your previous submission is not confirmed here. Answers were restored. Check your inbox before retrying.',true);}
  window.addEventListener('pageshow',unlock);
  const confirm=$('[data-ct-confirm]');$('[data-ct-clear]').addEventListener('click',()=>confirm.showModal());$('[data-ct-confirm-no]').addEventListener('click',()=>confirm.close());$('[data-ct-confirm-yes]').addEventListener('click',()=>{storage.remove(draftKey);storage.remove(pendingKey,true);wizard.reset();conditions();renderEstimate();editing=false;showStep(1);storage.remove(draftKey);confirm.close();});
  const wa=$('[data-ct-wa]');wa.href=`https://wa.me/${C.contact.whatsapp}?text=${encodeURIComponent(C.contact.whatsappMessage)}`;$('[data-ct-link="whatsapp"]').href=wa.href;$('[data-ct-link="email"]').href='mailto:'+C.contact.email;
    const instagram = $('[data-ct-instagram]');
  if (instagram) {
    if (C.contact.instagram && C.contact.instagram.trim()) {
      instagram.hidden = false;
      const igLink = $('[data-ct-link="instagram"]', instagram) || instagram;
      igLink.href = C.contact.instagram.trim();
    } else {
      instagram.hidden = true;
    }
  }
  function clock(){$('[data-ct-clock]').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:C.contact.ownerTimezone,hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date());}clock();setInterval(clock,60000);
  function hideWa(){const mobile=matchMedia('(max-width: 63.99em)').matches;const focused=document.activeElement?.matches('input,textarea,select');const nearControls=$$('.ct-nav,.ct-form__foot').some(el=>{const r=el.getBoundingClientRect();return r.top<innerHeight&&r.bottom>innerHeight-130;});wa.classList.toggle('is-hidden',mobile&&(focused||nearControls));}
  window.addEventListener('scroll',hideWa,{passive:true});document.addEventListener('focusin',hideWa);document.addEventListener('focusout',()=>setTimeout(hideWa,0));hideWa();
  let pdfLoading;
  function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('PDF file unavailable'));};document.head.append(s);});}
  $('[data-ct-pdf]').addEventListener('click',async e=>{
    if(!receipt||receipt.kind!=='project')return;
    const b=e.currentTarget,out=$('[data-ct-pdf-status]');b.disabled=true;out.textContent='Preparing your PDF estimate…';
    try {pdfLoading ||= (async()=>{if(!window.jspdf)await loadScript('js/vendor/jspdf.umd.min.js');if(!window.RTWContactPDF)await loadScript('js/contact-pdf.js');})();await pdfLoading;await window.RTWContactPDF.download(receipt,C,labels,displayValue);out.textContent='Your PDF estimate is ready.';out.dataset.kind='ok';}
    catch(_){pdfLoading=null;out.textContent='The PDF could not be generated. Your inquiry is unaffected. Select Download PDF Estimate to retry.';out.dataset.kind='error';}finally{b.disabled=false;}
  });
})();
