/* Loaded only after a confirmed provider return and a PDF request. */
(function(root){
  'use strict';
  let fonts;
  const disclaimer='This document provides an indicative project estimate based on the information submitted. It is not a final binding quotation. Final pricing and scope are subject to review and confirmation by RT WebSpace.';
  async function fontData(file){const r=await fetch('Assets/Fonts/pdf/'+file);if(!r.ok)throw Error('Font unavailable');const bytes=new Uint8Array(await r.arrayBuffer());let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
  async function download(snapshot,config,labels,displayValue){
    if(!snapshot?.estimate||!root.jspdf)throw Error('No submitted project estimate');
    const {jsPDF}=root.jspdf;
    fonts ||= Promise.all(['manrope-regular.ttf','manrope-semibold.ttf','cormorant-regular.ttf'].map(fontData)).catch(e=>{fonts=null;throw e;});
    const loaded=await fonts,doc=new jsPDF({unit:'mm',format:'a4',compress:true});
    ['Manrope','ManropeBold','Cormorant'].forEach((name,i)=>{doc.addFileToVFS(name+'.ttf',loaded[i]);doc.addFont(name+'.ttf',name,'normal');});
    // Resolve the site's semantic palette, rather than inventing PDF colors.
    const probe=document.createElement('span');document.body.append(probe);
    function rgb(token){probe.style.color=`var(${token})`;return (getComputedStyle(probe).color.match(/[\d.]+/g)||[]).slice(0,3).map(Number);}
    const ink=rgb('--charcoal'),ivory=rgb('--ivory'),blue=rgb('--sapphire'),muted=rgb('--graphite-2');probe.remove();
    let y=0,page=0;
    function newPage(){if(page)doc.addPage();page++;doc.setFillColor(...ivory);doc.rect(0,0,210,297,'F');doc.setFillColor(...ink);doc.rect(0,0,210,35,'F');doc.setTextColor(...ivory);doc.setFont('Cormorant');doc.setFontSize(23);doc.text('RT WebSpace',18,19);doc.setFont('Manrope');doc.setFontSize(8);doc.text(snapshot.reference,192,18,{align:'right'});doc.setTextColor(...blue);doc.text('PROJECT ESTIMATE',18,28);y=48;}
    function room(height){if(y+height>272)newPage();}
    function text(value,size=10,font='Manrope',color=ink){doc.setFont(font);doc.setFontSize(size);const lines=doc.splitTextToSize(String(value??''),174);for(const line of lines){room(size*.45+2);doc.setTextColor(...color);doc.text(line,18,y);y+=size*.45+1.5;}y+=2;}
    function heading(value){room(20);y+=4;text(value,18,'Cormorant',blue);}
    function row(label,value){doc.setFont('Manrope');doc.setFontSize(9);const left=doc.splitTextToSize(label,98),right=doc.splitTextToSize(value,64);const h=Math.max(left.length,right.length)*5+5;room(h);doc.setTextColor(...ink);doc.text(left,18,y);doc.text(right,192,y,{align:'right'});y+=h;doc.setDrawColor(...muted);doc.setLineWidth(.15);doc.line(18,y-3,192,y-3);}
    newPage();text('Project Estimate',30,'Cormorant');text('Indicative only · Prepared from your submitted inquiry',9,'Manrope',muted);
    heading('Client & inquiry');text(snapshot.answers.name,13,'ManropeBold');if(snapshot.answers.business)text(snapshot.answers.business);text(snapshot.answers.email);text('Reference: '+snapshot.reference);text('Submitted (UTC): '+snapshot.submittedAt);
    heading('Project requirements');
    Object.entries(snapshot.answers).forEach(([key,value])=>{if(key==='_honey'||!String(value).length)return;text(labels[key]||key,8,'ManropeBold',blue);text(displayValue(key,value),10);});
    const r=snapshot.estimate,s=snapshot.rate,money=(low,high,openEnded)=>root.RTWEstimate.formatRange(low,high,s,{code:true,openEnded});
    heading('Itemized estimate');r.lines.filter(l=>!l.recurring).forEach(l=>{row(l.label,money(l.low,l.high,l.openEnded));if(l.detail)text(l.detail,8,'Manrope',muted);});
    heading('One-time development & services');row('Total indicative one-time estimate',money(r.oneTime.low,r.oneTime.high,r.oneTime.openEnded));
    if(r.recurring){heading('Recurring services — separate');r.lines.filter(l=>l.recurring).forEach(l=>row(l.label,money(l.low,l.high)+' / '+l.recurring));}
    heading('Currency snapshot');text('Base currency: USD · Display currency: '+s.currency);text('Exact rate: 1 USD = '+s.rate+' '+s.currency);text('Reference date: '+(s.date||'Not applicable (USD)'));text('Provider: '+(s.provider||'USD base; no conversion'));text('The submitted rate is frozen. This document does not fetch or apply a newer exchange rate.',9);
    heading('Notes & exclusions');r.notes.forEach(n=>text(n));if(r.customQuote.length)text('Custom quotation required (not priced): '+r.customQuote.map(x=>x.label).join(', '));text('Domain registration and hosting subscriptions are separate at actual provider prices. Recurring maintenance is not included in the one-time total.');text(disclaimer,9);
    heading('Contact');text(config.contact.email);text('WhatsApp: +'+config.contact.whatsapp);
    const count=doc.getNumberOfPages();for(let n=1;n<=count;n++){doc.setPage(n);doc.setFont('Manrope');doc.setFontSize(8);doc.setTextColor(...muted);doc.text('RT WebSpace · '+snapshot.reference,18,285);doc.text(n+' / '+count,192,285,{align:'right'});}
    doc.setProperties({title:'RT WebSpace — Project Estimate '+snapshot.reference,author:'RT WebSpace',subject:'Indicative project estimate'});doc.save(snapshot.reference+'-Estimate.pdf');
  }
  root.RTWContactPDF={download};
})(window);
