/* DPGL NEWS site.js — «Назад» through history and in-page anchors (tools/page_unify.py). */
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
