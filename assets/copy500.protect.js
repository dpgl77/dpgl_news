(function(){
 var LIMIT=500;
 var stop=function(e){e.preventDefault();e.stopPropagation();return false;};
 var isImg=function(t){return !!(t&&t.closest&&t.closest('img,picture,svg'));};
 function selectedText(e){
  var t=e.target;
  if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA')&&typeof t.selectionStart==='number'){
   try{return String(t.value).slice(t.selectionStart,t.selectionEnd);}catch(err){}
  }
  var a=document.activeElement;
  if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&typeof a.selectionStart==='number'&&a.selectionEnd>a.selectionStart){
   try{return String(a.value).slice(a.selectionStart,a.selectionEnd);}catch(err){}
  }
  var s=window.getSelection?window.getSelection():null;
  return s?s.toString():'';
 }
 function limitCopy(e){
  var chars=Array.from(selectedText(e));
  if(chars.length<=LIMIT){return;}
  e.preventDefault();e.stopPropagation();
  if(e.clipboardData){e.clipboardData.setData('text/plain',chars.slice(0,LIMIT).join(''));}
 }
 document.addEventListener('copy',limitCopy,true);
 document.addEventListener('cut',limitCopy,true);
 document.addEventListener('dragstart',stop,true);
 document.addEventListener('beforeprint',stop,true);
 document.addEventListener('contextmenu',function(e){if(isImg(e.target)){return stop(e);}},true);
 document.addEventListener('keydown',function(e){
  var k=(e.key||'').toLowerCase(), m=e.ctrlKey||e.metaKey;
  if((m&&['p','s','u'].indexOf(k)>=0)||(m&&e.shiftKey&&['i','j','c'].indexOf(k)>=0)||k==='f12'||k==='printscreen'){return stop(e);}
 },true);
 window.print=function(){};
})();
