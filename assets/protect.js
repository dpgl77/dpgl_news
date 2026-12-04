(function(){
 var stop=function(e){e.preventDefault();e.stopPropagation();return false;};
 ['copy','cut','paste','contextmenu','selectstart','dragstart','beforeprint'].forEach(function(t){document.addEventListener(t,stop,true);});
 document.addEventListener('keydown',function(e){
  var k=(e.key||'').toLowerCase(), m=e.ctrlKey||e.metaKey;
  if((m&&['c','x','a','p','s','u'].indexOf(k)>=0)||(m&&e.shiftKey&&['i','j','c'].indexOf(k)>=0)||k==='f12'||k==='printscreen'){return stop(e);}
 },true);
 window.print=function(){};
})();
