()=>{
 const S=__huat.S, m=document.querySelector('#modal.show'), v=e=>e&&!e.disabled;
 if(!S) return 'nogame';
 if(m){ const q=s=>m.querySelector(s), c=m.firstElementChild.className.replace(/ half/,'');
  if(q('.picWrap')) {q('[data-p=x]').click(); return 'pic';}
  if(q('#mtY')){(window.__mt=!window.__mt)?q('#mtN').click():q('#mtY').click();return 'match';}
  if(q('#mgGo')){q('#mgGo').click();return 'mini go';}
  if(q('#mgOk')){q('#mgOk').click();return 'mini done';}
  if(q('#again')) return 'over';
  if(q('#aout')){ if(Math.random()<.45&&v(q('#a1'))) q('#a1').click(); else q('#aout').click(); return c;}
  if(q('#yes')||q('#no')){ (v(q('#yes'))&&Math.random()<.8?q('#yes'):q('#no')).click(); return c;}
  if(q('#ok')&&getComputedStyle(q('#ok')).visibility!=='hidden'){q('#ok').click(); return c;}
  if(q('#cb')){q('#cb').click();return c;}
  if(q('#sg')){(v(q('#sg'))?q('#sg'):q('#sw')).click();return c;}
  if(q('[data-ang]:not([disabled])')){q('[data-ang]').click();return c;}
  if(q('[data-r]:not([disabled])')){q('[data-r]').click();return c;}
  if(q('#home')){(Math.random()<.5&&v(q('#goBig'))?q('#goBig'):q('#home')).click();return c;}
  if(q('#y')&&q('#n')){(Math.random()<.5?q('#y'):q('#n')).click();return c;}
  if(q('#pay')){if(v(q('#pay')))q('#pay').click();else if(!window.__ar){window.__ar=1;q('#auto').click();}else{window.__ar=0;q('#gg').click();}return c;}
  if(q('#spin')&&v(q('#spin'))&&Math.random()<.7){q('#spin').click();return c;}
  if(q('#b4')&&Math.random()<.5&&v(q('#b4'))){q('#qp').click();q('#b4').click();return c;}
  if(q('#x')){q('#x').click();return c;}
  return 'wait '+c; }
 if(__huat.busy) return '';
 const a=[...document.querySelectorAll('#acts button')].filter(v); if(!a.length) return '';
 const by=k=>a.find(b=>b.dataset.k===k);
 if(by('luck')&&by('luck').querySelector('em')&&Math.random()<.5){by('luck').click();return 'open luck';}
 if(by('prop')&&Math.random()<.25){by('prop').click(); const g=[...document.querySelectorAll('#modal [data-a^=g]:not([disabled]),#modal [data-a^=b]:not([disabled])')]; if(g.length)g[0].click(); return 'open prop';}
 if(by('sab')&&Math.random()<.4){by('sab').click();return 'open sab';}
 if(by('trade')&&Math.random()<.05){by('trade').click();return 'open trade';}
 const b=a.find(b=>b.classList.contains('big'))||a[0]; b.click(); return 'tap '+b.dataset.k; }