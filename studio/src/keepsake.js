import {roll} from './album.js';
export async function postcard(){
  const frames=roll.slice(0,4);
  if(!frames.length)return;
  const images=await Promise.all(frames.map(async({url})=>{
    const img=new Image();img.src=url;await img.decode();return img;
  }));
  const canvas=document.createElement('canvas');
  canvas.width=1800;canvas.height=images.length===1?1320:1650;
  const c=canvas.getContext('2d');
  c.fillStyle='#f5efde';c.fillRect(0,0,canvas.width,canvas.height);
  c.fillStyle='#233c30';c.font='108px Baskerville,Georgia,serif';c.fillText('Masai Mara',72,144);
  c.font='25px Helvetica,Arial,sans-serif';c.textAlign='right';c.fillText('K E N Y A      /      2 0 1 6',1726,130);
  function print(i,x,y,w,h){
    const img=images[i],scale=Math.max(w/img.width,h/img.height);
    const dw=img.width*scale,dh=img.height*scale;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    c.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    c.restore();c.textAlign='left';c.font='italic 38px Baskerville,Georgia,serif';
    c.fillText(frames[i].name,x,y+h+52,w);
  }
  print(0,74,205,1652,images.length===1?955:870);
  const n=images.length-1,w=(1652-24*(n-1))/Math.max(n,1);
  for(let j=0;j<n;j++)print(j+1,74+j*(w+24),1180,w,333);
  const link=document.createElement('a');link.href=canvas.toDataURL('image/jpeg',.93);
  link.download='My-Mara-safari.jpg';link.click();
}
