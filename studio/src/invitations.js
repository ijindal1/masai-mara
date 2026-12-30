// A suggestion for someone who wants a host to carry the story across
// one night. All the ordinary outings remain available alongside it.
export function invitation(done,state){
  const {w,seat,night,arrival,reception,hasPhotos,started,previous,near,free,atGate,air,green}=state;
  const card=(person,when,line,label,id)=>({person,when,line,label,id});
  if(!started){
    if(previous)return card('Naserian','Welcome back','Let’s pick up where we left off.','Continue my stay','resume');
    return card('Naserian','Sekenani Gate','Sit up front with me. If you see anything, just say the word and I’ll pull over.','Ride to camp','start');
  }
  if(state.reportHome?.kind==='intro')return card('Naserian',state.report.land,'Shall we choose another place to start?','Back to the opening screen','back-to-trip');
  if(state.reportHome)return card('Naserian',state.report.land,'Let’s go back to where we left off.','Back to my trip','back-to-trip');
  if(state.report)return card('Naserian',state.report.land,'You can return to your own safari whenever you like.',state.report.personal?'Return to my stay':'Drive here live','back-to-road');
  if(w.active&&w.night&&w.moment==='fireside'&&!w.hasKey)return card('Peter','Fire circle','I’ll walk you to the front desk.','Walk to reception','peter');
  if(arrival){
    if(atGate&&!done.has('gate'))return card('Naserian','Before the drive','That’s Ranger Leah at the gate. Shall we ask what she’s seen today?','Meet Ranger Leah','leah');
    return card('Naserian','The road to Sarova','Take your time. I’ll leave the engine off until you want to go on.','Continue the drive','onward');
  }
  if(reception)return card('Kamau','Sarova Mara Camp','Leave your bags with me. You’ll find Grace just inside the lodge, on the right.','Step out of the jeep','arrive');
  if(w.active&&!w.night&&!w.dusk&&!w.moment){
    if(near==='pool')return card('Zawadi','Pool terrace','That chair in the shade is free. I’ll bring a towel if you fancy a swim.','Sit by the pool','sit');
    if(near==='dining')return card('Joseph','Isokon Restaurant','The chapati’s still warm. I’ve saved you a table by the garden.','Sit for lunch','table');
    if(near==='desk'&&w.hasKey&&!w.unlocked)return card('Grace','Reception','Just past the pond, take the path to the right. You’ll find your tent at the end.','Walk to Tent 17','door');
  }
  if(!w.hasKey){
    if(w.active&&near==='desk')return card('Grace','Reception','Here you are. The key to Tent 17. Would you like me to get you settled in?','Check in with Grace','register');
    if(free&&!night&&seat)return card('Naserian','Back to Sarova','I can drive us to camp. We’ll take the bends slowly in case anything crosses.','Ride to Sarova','ride');
    return card('Grace','Reception','I’ll be at the front desk when you come in. I’ve kept a tent for you at the far end of the path.','Walk to reception','desk');
  }
  if(night&&!w.active)return card('Naserian','After the drive','I’ll drop you at reception. Peter will meet you by the fire and walk back with you.','Meet Peter at camp','return');
  if(w.active&&w.night){
    if(w.z< -86&&Math.abs(w.x-38)<3&&w.unlocked)return card('Peter','Tent 17','I’ll wait here until you settle in. Listen for the birds on the deck when you wake.','Sleep until first light','sleep');
    if(w.escort?.phase==='arrived'&&w.z< -80&&Math.abs(w.x-38)<4)return card('Peter','At your tent','I’ve got the steps lit. You can see the lock just there on the door.','Settle into Tent 17','inside');
    return card('Peter','The lantern path','I’ll light the way. If you want to listen to something, stop and I’ll wait with you.','Walk with Peter','peter');
  }
  const tomorrow=done.has('slept')||w.active&&w.justWoke||air;
  if(!tomorrow){
    if(!done.has('night')&&!w.dusk&&!done.has('fire')){
      if(!done.has('isokon')&&w.active&&w.minute<900){
        return card('Grace','A late lunch','Follow the path left past the pool. Joseph can find you a table where you can see the garden.','Walk to Isokon','isokon');
      }
      if(!done.has('nature'))return card('Daniel','In the garden','There’s a little bird working on his house above the pond. Come and watch how he ties the first knot.','Walk with Daniel','nature');
      if(!done.has('talek'))return card('Naserian','An afternoon in Talek','I’m heading into Talek. My friend Sian has a beadwork stall. We’ll have time to sit with her.','Meet Sian','talek');
      return card('Grace','Before sunset','Take the path through the garden. You’ll find Peter at the fire when the light starts to go.','Walk to the fire','sunset');
    }
    if(!done.has('night'))return card('Naserian','After sunset','We’ll head north for a guided drive. In the dark, you often hear an animal before you see it.','Night drive in Mara North','night');
    return card('Peter','After dark','I’m on the path beside the fire. Wait for me and we’ll walk back to your tent together.','Meet Peter by the fire','return');
  }
  if(!done.has('air')&&!air)return card('Grace','First light','The balloon crew are ready. Watch the shadow of the basket slip over the grass as you lift off.','Fly at sunrise','air');
  if(!done.has('morningDrive'))return card('Naserian','A morning drive','Let’s take a road along the marsh. You can drive, or I’ll take the wheel while you watch the reeds.','Explore Musiara Marsh','marsh');
  if(!done.has('picnic'))return card('Naserian','Midday','I brought a flask of tea. There’s a good patch of shade under the acacia, just above the herd.','Share a picnic','picnic');
  if(!green&&!done.has('river'))return card('Naserian','The Mara River','We can sit up on the bank and see if the herds cross. Sometimes they keep you waiting.','Wait by the river','river');
  if(!done.has('talek'))return card('Sian','Talek market','There’s a seat beside me. Choose some colours and I’ll show you how to thread a loop.','Try beadwork','talek');
  return hasPhotos?
    card('Daniel','Back at camp','Which moment would you take home with you? I’d love to see what caught your eye.','Open my journal','journal'):
    card('Daniel','Your last afternoon','Try waiting by the pond with your camera. Bring me a picture and we can look at it together.','See the weaver','nature');
}
