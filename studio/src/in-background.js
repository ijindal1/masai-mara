// Start deterministic geometry work while images and models load.
// An offline file can run without workers, e.g. under a restrictive
// content policy. Use the very same sampler on the main thread then.
export async function inBackground(Factory,sample,params){
  if(typeof Worker==='undefined'||!Factory)return sample();
  let job,timer;
  try{
    job=new Factory();
    return await new Promise((resolve,reject)=>{
      job.onmessage=event=>resolve(event.data);
      job.onerror=e=>{e.preventDefault();reject(e)};
      job.onmessageerror=reject;
      timer=setTimeout(reject,18000);
      job.postMessage(params??'build');
    });
  }catch{return sample()}
  finally{clearTimeout(timer);job?.terminate()}
}
