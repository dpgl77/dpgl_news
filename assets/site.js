/* DPGL NEWS site.js — «Назад» through history and in-page anchors (tools/page_unify.py) + «Поделиться» button (tools/share_button.js). */
(function(){
 function same(){try{return !!document.referrer&&new URL(document.referrer).origin===location.origin}catch(e){return false}}
 document.addEventListener('click',function(e){
  var a=e.target&&e.target.closest?e.target.closest('a'):null;
  if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  if(a.classList.contains('back')&&a.closest('header.top')){
   if(same()&&history.length>1){e.preventDefault();history.back();}
   return;
  }
  var h=a.getAttribute('href');
  if(h&&h.length>1&&h.charAt(0)==='#'){
   var id;try{id=decodeURIComponent(h.slice(1))}catch(x){id=h.slice(1)}
   var t=document.getElementById(id);
   if(t||id==='top'){e.preventDefault();if(t&&id!=='top')t.scrollIntoView();else window.scrollTo(0,0);try{history.replaceState(history.state,'',h)}catch(x){}}
  }
 },false);
})();
/* DPGL NEWS share button (15.12.2026): one «Поделиться» button in header.top with a dropdown (X, LinkedIn, Telegram, Facebook, MAX, copy link). */
(function(){
 if(window.__dpglShare)return;window.__dpglShare=1;
 if(!/^https?:$/.test(location.protocol))return;
 var D=document,H=D.documentElement;
 var T={
  ru:{share:'Поделиться',menu:'Поделиться страницей',copy:'Скопировать ссылку',copied:'Ссылка скопирована',manual:'Скопируйте ссылку вручную'},
  en:{share:'Share',menu:'Share this page',copy:'Copy link',copied:'Link copied',manual:'Copy the link manually'}
 };
 function L(){var l=(H.lang||'ru').toLowerCase().slice(0,2);return T[l]||(l==='ru'?T.ru:T.en);}
 var SVG='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">';
 var IC={
  share:'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18 16.1c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 1 0 15 5c0 .24.04.47.09.7L8.04 9.81A3 3 0 1 0 6 15c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65A2.92 2.92 0 1 0 18 16.1z"/></svg>',
  x:SVG+'<path fill="#000" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
  linkedin:SVG+'<path fill="#0A66C2" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>',
  telegram:SVG+'<path fill="#26A5E4" d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>',
  facebook:SVG+'<path fill="#1877F2" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>',
  max:SVG+'<defs><linearGradient id="dpglMaxG" x1="3" y1="21" x2="21" y2="3" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#2AA6FF"/><stop offset="1" stop-color="#8A3FF5"/></linearGradient></defs><path fill="url(#dpglMaxG)" d="M12 1.5C6.2 1.5 1.5 6 1.5 11.6c0 2.3.8 4.4 2.2 6.1.2.3.1 1.5-.8 3.3-.2.4.2.8.6.7 1.9-.4 3.1-1 3.5-1.2 1.6.9 3.3 1.4 5 1.4 5.8 0 10.5-4.5 10.5-10.3S17.8 1.5 12 1.5z"/><path fill="#fff" d="M7.2 15.2V8.6h1.7l3.1 3.900 3.100-3.900h1.700v6.600h-1.600v-4.100l-2.600 3.200h-1.200l-2.600-3.200v4.100z"/></svg>',
  copy:SVG+'<path fill="#0b1f3a" d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>'
 };
 var CSS='.dpgl-share{position:relative;flex:0 0 auto;display:inline-block;font:inherit;line-height:1.2}'
 +'.dpgl-share .dpgl-share-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;margin:0;background:#fff;color:#0b1f3a;border:0;border-radius:6px;padding:6px 12px;font-weight:700;font-size:15px;line-height:1.2;font-family:inherit;white-space:nowrap;cursor:pointer;-webkit-user-select:none;user-select:none}'
 +'.dpgl-share .dpgl-share-btn:hover{background:#eef1f5}'
 +'.dpgl-share .dpgl-share-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}'
 +'.dpgl-share-pop{position:absolute;right:0;top:calc(100% + 8px);z-index:70;box-sizing:border-box;width:230px;max-width:calc(100vw - 16px);margin:0;padding:6px;background:#fff;color:#0b1f3a;border:1px solid #d5dbe6;border-radius:10px;box-shadow:0 8px 24px rgba(11,31,58,.28);font:400 15px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;text-align:left}'
 +'.dpgl-share-pop[hidden]{display:none}'
 +'.dpgl-share-pop .dpgl-share-item{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-height:40px;margin:0;padding:8px 10px;background:transparent;color:#0b1f3a;border:0;border-radius:6px;font:inherit;font-weight:600;text-decoration:none;text-align:left;cursor:pointer}'
 +'.dpgl-share-pop .dpgl-share-item:hover,.dpgl-share-pop .dpgl-share-item:focus-visible{background:#eef1f5;outline:none}'
 +'.dpgl-share-pop .dpgl-share-item:focus-visible{box-shadow:inset 0 0 0 2px #0b4a8b}'
 +'.dpgl-share-pop .dpgl-share-item svg{flex:0 0 20px}'
 +'.dpgl-share-pop .dpgl-share-sep{height:1px;margin:4px 6px;background:#e3e8f0}'
 +'.dpgl-share-pop .dpgl-share-msg{display:block;padding:4px 10px 6px;font-size:13px;color:#55617a}'
 +'.dpgl-share-pop input.dpgl-share-url{display:block;box-sizing:border-box;width:calc(100% - 12px);margin:0 6px 6px;padding:6px 8px;border:1px solid #b8c2d4;border-radius:6px;font-size:13px;line-height:1.3;font-family:inherit;color:#0b1f3a;background:#fff;-webkit-user-select:text!important;user-select:text!important}'
 +'header.top .header-tools .dpgl-share-btn{height:34px;padding-top:0;padding-bottom:0}'
 +'.dpgl-share.dpgl-share-lockup{align-self:center;margin-left:auto}'
 +'@media (max-width:640px){.dpgl-share .dpgl-share-btn{padding:6px 9px}.dpgl-share .dpgl-share-btn .dpgl-share-label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}header.top .title-row .dpgl-share{margin-right:-4px}header.top .header-tools .dpgl-share~.sel-wrap select{max-width:34vw}header.top .header-tools .dpgl-share-btn{height:32px}}'
 +'@media print{.dpgl-share{display:none!important}}';
 function pageUrl(){
  var u='',c=D.querySelector('link[rel="canonical"]'),o=D.querySelector('meta[property="og:url"]');
  u=(c&&c.href)||(o&&o.content)||'';
  if(!u){u=location.href.split('#')[0];}
  else{
   try{var q=new URLSearchParams(location.search).get('c');var x=new URL(u,location.href);
    if(q&&!x.search&&/^[a-z]{2}$/i.test(q)){x.searchParams.set('c',q);}
    u=x.href.split('#')[0];}catch(e){}
  }
  return u;
 }
 function pageTitle(){
  var m=D.querySelector('meta[property="og:title"]');
  return ((m&&m.content)||D.title||'DPGL NEWS').replace(/\s+/g,' ').trim();
 }
 function targets(){
  var u=pageUrl(),t=pageTitle(),e=encodeURIComponent;
  return [
   ['x','X','https://twitter.com/intent/tweet?url='+e(u)+'&text='+e(t)],
   ['linkedin','LinkedIn','https://www.linkedin.com/sharing/share-offsite/?url='+e(u)],
   ['telegram','Telegram','https://t.me/share/url?url='+e(u)+'&text='+e(t)],
   ['facebook','Facebook','https://www.facebook.com/sharer/sharer.php?u='+e(u)],
   ['max','MAX','https://max.ru/:share?text='+e(t+' '+u)]
  ];
 }
 function build(){
  var hdr=D.querySelector('header.top');
  if(!hdr||hdr.querySelector('.dpgl-share'))return;
  var wrap=D.createElement('div');wrap.className='dpgl-share';
  var btn=D.createElement('button');btn.type='button';btn.className='dpgl-share-btn';
  btn.setAttribute('aria-haspopup','true');btn.setAttribute('aria-expanded','false');
  btn.innerHTML=IC.share+'<span class="dpgl-share-label"></span>';
  var pop=D.createElement('div');pop.className='dpgl-share-pop';pop.hidden=true;pop.setAttribute('role','menu');
  wrap.appendChild(btn);wrap.appendChild(pop);
  var st=D.createElement('style');st.id='dpgl-share-css';st.textContent=CSS;D.head.appendChild(st);
  var back=hdr.querySelector('a.back,a.back-btn'),tools=hdr.querySelector('.header-tools'),lock=hdr.querySelector('.brand-lockup');
  if(back&&back.parentNode){back.parentNode.insertBefore(wrap,back);}
  else if(tools){var ls=tools.querySelector('.lang-switch,.lang');if(ls&&ls.parentNode===tools)tools.insertBefore(wrap,ls);else tools.appendChild(wrap);}
  else if(lock){wrap.className+=' dpgl-share-lockup';lock.appendChild(wrap);}
  else{(hdr.querySelector('.top-inner')||hdr).appendChild(wrap);}
  var msgEl=null,open=false;
  function labels(){var l=L();btn.querySelector('.dpgl-share-label').textContent=l.share;btn.setAttribute('aria-label',l.menu);btn.title=l.menu;pop.setAttribute('aria-label',l.menu);}
  function items(){return Array.prototype.slice.call(pop.querySelectorAll('.dpgl-share-item'));}
  function render(){
   var l=L();pop.innerHTML='';
   targets().forEach(function(t){
    var a=D.createElement('a');a.className='dpgl-share-item';a.href=t[2];a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('role','menuitem');
    a.innerHTML=IC[t[0]]+'<span>'+t[1]+'</span>';
    a.addEventListener('click',function(){setTimeout(close,0);});
    pop.appendChild(a);
   });
   var sep=D.createElement('div');sep.className='dpgl-share-sep';sep.setAttribute('role','separator');pop.appendChild(sep);
   var cp=D.createElement('button');cp.type='button';cp.className='dpgl-share-item';cp.setAttribute('role','menuitem');
   cp.innerHTML=IC.copy+'<span>'+l.copy+'</span>';
   cp.addEventListener('click',copyLink);
   pop.appendChild(cp);
   msgEl=D.createElement('span');msgEl.className='dpgl-share-msg';msgEl.setAttribute('role','status');msgEl.setAttribute('aria-live','polite');msgEl.hidden=true;pop.appendChild(msgEl);
  }
  function say(s){msgEl.textContent=s;msgEl.hidden=!s;}
  function manual(u){
   var l=L();say(l.manual);
   var i=D.createElement('input');i.type='text';i.readOnly=true;i.value=u;i.className='dpgl-share-url';i.setAttribute('aria-label',l.copy);
   pop.appendChild(i);i.focus();try{i.select();i.setSelectionRange(0,u.length);}catch(e){}
  }
  function copyLink(){
   var u=pageUrl(),l=L();
   if(navigator.clipboard&&navigator.clipboard.writeText&&window.isSecureContext!==false){
    navigator.clipboard.writeText(u).then(function(){say(l.copied);setTimeout(close,1200);},function(){manual(u);});
   }else manual(u);
  }
  function place(){
   pop.style.right='0px';
   var r=pop.getBoundingClientRect(),w=H.clientWidth||window.innerWidth;
   if(r.left<8)pop.style.right=(r.left-8)+'px';
   else if(r.right>w-8)pop.style.right=(r.right-(w-8))+'px';
  }
  function openMenu(focusFirst){
   render();pop.hidden=false;open=true;btn.setAttribute('aria-expanded','true');place();
   if(focusFirst){var it=items()[0];if(it)it.focus();}
  }
  function close(back){
   if(!open)return;pop.hidden=true;open=false;btn.setAttribute('aria-expanded','false');
   if(back===true)btn.focus();
  }
  btn.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(open)close();else openMenu(e.detail===0);});
  btn.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){e.preventDefault();if(!open)openMenu(true);else{var it=items()[0];if(it)it.focus();}}});
  pop.addEventListener('keydown',function(e){
   var its=items(),i=its.indexOf(D.activeElement);
   if(e.key==='ArrowDown'){e.preventDefault();its[(i+1)%its.length].focus();}
   else if(e.key==='ArrowUp'){e.preventDefault();its[(i<=0?its.length:i)-1].focus();}
   else if(e.key==='Home'){e.preventDefault();its[0].focus();}
   else if(e.key==='End'){e.preventDefault();its[its.length-1].focus();}
   else if(e.key==='Tab'){close();}
  });
  D.addEventListener('keydown',function(e){if(open&&(e.key==='Escape'||e.key==='Esc')){e.preventDefault();close(true);}},true);
  D.addEventListener('pointerdown',function(e){if(open&&!wrap.contains(e.target))close();},true);
  D.addEventListener('click',function(e){if(open&&!wrap.contains(e.target))close();},true);
  window.addEventListener('resize',function(){if(open)place();});
  window.addEventListener('blur',function(){setTimeout(function(){if(open&&D.activeElement&&D.activeElement.tagName==='IFRAME')close();},0);});
  try{new MutationObserver(function(){labels();if(open)openMenu(false);}).observe(H,{attributes:true,attributeFilter:['lang']});}catch(e){}
  labels();
 }
 if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',build);else build();
})();
