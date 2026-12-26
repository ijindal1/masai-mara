export function setupMenu(d){
const $=id=>document.getElementById(id);

const nav=document.querySelector('#game > header nav');
const icon=(path)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
const arrow=icon('M3 12h17m-7-7 7 7-7 7');
$('arrival').innerHTML='Start at the gate'+arrow;
if($('continueStay').hidden)$('intro').querySelector('p').innerHTML='“If you see something, tell me to stop.”<small>Naserian, your driver and guide</small>';
$('intro').insertAdjacentHTML('afterbegin',$('continueStay').hidden?'<div class="gateTag">Mara at sunset <i></i> August 2016</div>':'<div class="gateTag">Your safari <i></i> Welcome back</div>');
$('continueStay').innerHTML='Continue your safari'+arrow;
$('moreReports').textContent='More replays';
$('reportUI').setAttribute('aria-label','Wildlife replay');
$('atlasOpen').querySelector('span').textContent='Map';
$('atlasOpen').title='Map';
$('atlasOpen').setAttribute('aria-label','Map');
nav.insertAdjacentHTML('beforeend','<button type="button" id="studyLens" title="Binoculars" aria-label="Binoculars">'+$('glasses').querySelector('svg').outerHTML+'<span>Binoculars</span></button><button type="button" id="tripMenu" aria-haspopup="dialog" aria-label="Menu">'+icon('M3 6.5h18M3 12h18M3 17.5h18')+'<span>Menu</span></button>');
$('studyLens').onclick=()=>{
  d.closeLight();
  if(document.body.dataset.mode==='air')$('airWatch').click();
  else if(document.body.dataset.mode==='walk')$('verandaWatch').click();
  else $('glasses').click();
};
const menu=document.createElement('dialog');
menu.id='tripDrawer';menu.setAttribute('aria-labelledby','drawerTitle');
menu.innerHTML='<button class="close" aria-label="Close menu">'+icon('M6 6l12 12M18 6 6 18')+'</button><div class="kicker">Masai Mara</div><h2 id="drawerTitle">Your safari</h2><div id="drawerChoices"></div><div id="drawerQuick"></div><details id="extraTools"><summary>More controls</summary><div id="drawerMore"></div></details><p class="studyNote">Your journal stays in this browser.</p>';
document.body.append(menu);
menu.querySelector('.close').onclick=()=>menu.close();
$('extraTools').addEventListener('toggle',()=>{
 if($('extraTools').open)$('extraTools').scrollIntoView({block:'nearest'});
});
menu.addEventListener('click',e=>{if(e.target===menu){let r=menu.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close()}});
function row(id,label,action,secondary=false,help=''){
 const b=document.createElement('button');b.type='button';b.id='menu-'+id;
 const left=document.createElement('span');left.innerText=label;
 b.setAttribute('aria-label',label);
 if(help){
   const small=document.createElement('small');
   small.id=b.id+'-detail';small.innerText=help;left.append(small);
   b.setAttribute('aria-describedby',small.id);
 }
 b.append(left);b.insertAdjacentHTML('beforeend',arrow);
 b.onclick=()=>{menu.close();typeof action==='string'?$(action).click():action()};
 $(['audio','camera','guide'].includes(id)?'drawerQuick':secondary?'drawerMore':'drawerChoices').append(b);
}
$('tripMenu').onclick=()=>{
 d.closeLight();
 const ride=document.body.dataset.mode==='ride';
 const atArrival=ride&&document.body.dataset.outing==='transfer';
 const dropOff=document.body.dataset.mode==='end';
 const recording=document.body.hasAttribute('data-report');
 $('extraTools').open=false;
 for(const id of ['drawerChoices','drawerQuick','drawerMore'])$(id).replaceChildren();
 row('stay','Activities',()=>d.plan(),false,'Camp, picnic, balloon and safaris');
 row('replays','Wildlife replays',()=>d.plan('reports'));
 row('journal','Field journal','journal');
 if(d.canSky())row('sky',document.body.dataset.mode==='walk'?'Time & weather':'Time, season & weather','lightButton');
 if(atArrival||ride&&d.canDrive()&&!document.body.dataset.outing)row('wheel','Take the wheel',d.takeWheel);
 if(atArrival)row('extend','Full drive to camp',d.extend,false,'Stay on this road · about '+d.minutes()+' min left');
 if(atArrival)row('arrival','Skip to camp entrance','outLeave');
 if(dropOff){
   row('depart','Drive yourself','depart');
   row('wildlife','Back to the plains','return');
   row('again','Replay the arrival','again');
 }
 if(ride&&!$('aerial').hidden&&!recording&&!document.body.dataset.outing)row('air',$('aerial').querySelector('span').textContent==='Jeep'?'Return to jeep':'View from above','aerial',$('aerial').querySelector('span').textContent!=='Jeep');
 if(ride&&!$('uturn').hidden&&!recording&&!document.body.dataset.outing)row('return','Turn around','uturn',true);
 if(!recording&&!atArrival&&!dropOff&&document.body.dataset.mode!=='walk')row('home','Visit camp',()=>d.outing('camp'));
 if(!recording&&!atArrival)row('last','One last drive',()=>d.plan('leaving'));
 row('audio',$('audio').getAttribute('aria-label')||'Sound','audio',true);
 if(ride&&!d.visiting())row('camera','Camera','raise',true);
 if(!$('souvenir').hidden)row('save','Save view','souvenir',true);
 if(ride&&!d.visiting())row('center','Look ahead','center',true);
 if(!document.body.hasAttribute('data-talking'))row('clear','Hide controls','clear',true);
 if(!$('fullscreen').hidden)row('full',$('fullscreen').getAttribute('aria-label')||'Fullscreen','fullscreen',true);
 if(!$('guide').hidden)row('guide','Help & display','guide',true);
 $('extraTools').hidden=!$('drawerMore').children.length;
 d.showDialog(menu);menu.scrollTop=0;
};
$('tripMenu').title='Menu';
const studyHelp=document.createElement('p');studyHelp.textContent='This safari uses Newsreader by Production Type and Andika by SIL. Each font is supplied under the SIL Open Font License. Licence texts are included in this file.';
$('credits').append(studyHelp);
}
