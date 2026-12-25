// Field journal controls for a visitor's own short, explorable replays.
const $=id=>document.getElementById(id);
export function showDrives(collection,recent,watch,onRemove){
  const panel=$('roadMoments'),play=$('playRecent'),rows=$('savedDrives');
  const stored=collection.stored;
  panel.hidden=!recent&&!stored.length;
  play.hidden=!recent;
  if(recent){
    play.querySelector('span').textContent='Rewatch the last '+Math.round(recent.length)+' seconds';
    play.querySelector('small').textContent='Look around on your drive  ·  L';
    play.onclick=()=>watch(recent.id);
  }
  rows.replaceChildren();
  for(const entry of stored){
    const row=document.createElement('div'),action=document.createElement('button');
    const remove=document.createElement('button');
    row.append(action,remove);
    action.innerHTML='<svg aria-hidden="true"><use href="#play"/></svg><span></span>';
    const caption=action.querySelector('span'),detail=document.createElement('small');
    caption.textContent=entry.title;caption.append(detail);
    detail.textContent=entry.land+'  ·  '+entry.time+'  ·  '+Math.round(entry.length)+' s';
    action.onclick=()=>watch(entry.id);
    remove.setAttribute('aria-label','Remove replay of '+entry.title);
    const reset=()=>{
      remove.innerHTML='<svg aria-hidden="true"><use href="#closer"/></svg>';
      remove.onclick=confirm;
    };
    function confirm(){
      remove.textContent='Remove?';
      remove.onclick=()=>{
        if(collection.drop(entry.id)){
          onRemove(entry.id);showDrives(collection,recent,watch,onRemove);
        }
        else remove.textContent='Try again';
      };
      remove.onblur=reset;
    }
    reset();
    rows.append(row);
  }
}
