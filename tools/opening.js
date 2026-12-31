// Run before the game module. Keep a way back even if the module
// itself fails to arrive. A slow download can still finish normally.
(()=>{
  let missing=false;
  function offerReload(){
    const layer=document.getElementById('load');
    if(!layer||layer.hidden||layer.classList.contains('ready')||layer.classList.contains('failed'))return;
    if(missing){
      layer.classList.add('failed');
      document.getElementById('wait').textContent='The game could not download. Check your connection and try again.';
    }
    const retry=document.getElementById('retryLoad');
    retry.onclick=()=>location.reload();
    retry.hidden=false;
  }
  window.addEventListener('error',event=>{
    if(event.target?.tagName!=='SCRIPT'||event.target.type!=='module')return;
    missing=true;
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',offerReload,{once:true});
    else offerReload();
  },true);
  // A slow but progressing connection should not prompt a visitor
  // to restart an almost complete download.
  let timer=setTimeout(offerReload,30000);
  function watch(){
    const layer=document.getElementById('load');
    const label=document.getElementById('wait');
    if(!layer||!label)return;
    const changes=new MutationObserver(()=>{
      clearTimeout(timer);
      if(layer.hidden||layer.classList.contains('ready')||layer.classList.contains('failed')){
        changes.disconnect();return;
      }
      document.getElementById('retryLoad').hidden=true;
      timer=setTimeout(offerReload,30000);
    });
    changes.observe(label,{childList:true,attributes:true,attributeFilter:['style']});
    changes.observe(layer,{attributes:true,attributeFilter:['class','hidden']});
  }
  if(document.readyState==='loading')document.addEventListener('readystatechange',watch,{once:true});
  else watch();
})();
