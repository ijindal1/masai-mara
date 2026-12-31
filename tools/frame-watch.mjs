// Installed only in the browser test page. A moving timeline does not
// guarantee a moving picture. Read the canvas itself, without the HUD.
export function installFrameWatch(){
  window.watchScene=()=>{
    const view=document.getElementById('view');
    const tile=document.createElement('canvas');
    tile.width=112;tile.height=72;
    const context=tile.getContext('2d',{willReadFrequently:true});
    // Reading a live WebGL canvas can wait on the GPU. Keep the raw
    // frame gaps, and also report which followed a picture check, so a
    // slow test readback can be investigated without assuming a freeze.
    let previous,next=0,count=0,repeats=0,read=false;
    let last=0,direct=0,delay=0,slow=0;
    return {
      get pictures(){return count},
      get measurements(){
        return {pictures:count,readMax:Math.round(delay),afterRead:slow,otherMax:Math.round(direct)};
      },
      inspect(now,position){
        if(last){
          if(!read)direct=Math.max(direct,now-last);
          else if(now-last>100)slow++;
        }
        last=now;read=now>=next;
        if(!read)return;
        const start=performance.now();
        context.drawImage(view,0,0,tile.width,tile.height);
        const {data}=context.getImageData(0,0,tile.width,tile.height);
        let low=255,high=0,changed=false;
        for(let i=0;i<data.length;i+=4){
          const level=data[i]+2*data[i+1]+data[i+2];
          low=Math.min(low,level/4);high=Math.max(high,level/4);
          if(previous&&Math.abs(level-previous[i]-2*previous[i+1]-previous[i+2])>=3)changed=true;
        }
        if(high-low<2)throw Error('Blank scene at '+position);
        repeats=previous&&!changed?repeats+1:0;
        if(repeats>=3)throw Error('Unchanging scene at '+position);
        delay=Math.max(delay,performance.now()-start);
        previous=data;next=now+220;count++;
      }
    };
  };
}
