// Some versions of Chrome on macOS leave an inherited pipe open after a
// browser has closed. Only leave after the module, including its teardown,
// has fully resolved. A rejection, assertion or broken import still fails.
import {pathToFileURL} from 'node:url';
import {resolve,basename} from 'node:path';
import childProcess from 'node:child_process';
const [file,...args]=process.argv.slice(2);
if(!/^Fieldwork\/tests\/(?:album|preview|journey|shots|outings|ranger|control|playthrough|action|film|real-time|performance|world|portraits|compare|offroad|guard|director|controls|camera|reaction|lodges|navigation|trail|roads|veranda|egret-lens)\.mjs$/.test(file)&&!/^Realism\/run\/(?:anatomy|drive|roam|film|details|perf|audit|check|finish|climate|tour|visit|review|zoom|traces)\.mjs$/.test(file)&&!/^(?:(?:Realism|Fieldwork)\/)?Retest\/run\/(?:lens|river|routes|listen|people|replays|subjects|camp|meal|stroll|ending|picnic|aerial|taps|search|journey|clips|review-check|choices|portraits|wildmap|fieldtest|mapboard|map-film|night-stop|launch)\.mjs$/.test(file)&&!/^tools\/(check(?:-[a-z0-9-]+)?|safari-film|drive-film)\.mjs$/.test(file))throw Error('Choose one of the project checks');
process.argv=[process.argv[0],resolve(file),...args];
// Chrome's helper processes can inherit its stdio. On macOS the launcher
// waits for every inherited pipe, even after the browser has exited. Close
// only streams belonging to this test's already-exited Chrome child. Leave
// the module, assertions, exit code and browser teardown unchanged.
const spawn=childProcess.spawn;
if(process.platform==='darwin')childProcess.spawn=function(command,...rest){
  const child=spawn.call(this,command,...rest);
  if(typeof command==='string'&&['Google Chrome','Chromium','chrome-headless-shell'].includes(basename(command))){
    let timer;
    child.once('exit',()=>{
      timer=setTimeout(()=>{
        for(const pipe of child.stdio)if(pipe&&!pipe.destroyed)pipe.destroy();
      },1000);
      timer.unref();
    });
    child.once('close',()=>clearTimeout(timer));
  }
  return child;
};
await import(pathToFileURL(process.argv[1]));
await new Promise(resolve=>setImmediate(resolve));
process.exit(process.exitCode??0);
