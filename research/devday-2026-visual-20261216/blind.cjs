'use strict';
// Prepare matching viewing surfaces. The key stays outside the judging directory.
const {randomInt} = require('node:crypto');
const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const target='output/devday26/',round=process.argv[2];
if (!/^round-\d+$/.test(round)) throw Error('round-N');
const dst=target+'blind/'+round;
fs.mkdirSync(dst,{recursive:true});
const key={};
const frame=(time,id='b7l_Dhe1h8M')=>'research/devday-characters-20261216/frames/'+id+'-'+time+'.jpg';
const render=(dir,n)=>target+dir+'/s'+n+'.png';
function group(prefix,inputs) {
  const names=inputs.map((_,i)=>prefix+(i+1).toString().padStart(2,'0'));
  inputs.forEach(entry=>{
    const name=names.splice(randomInt(names.length),1)[0];
    const [file,transform='']=Array.isArray(entry)?entry:[entry];
    const output=dst+'/'+name+'.jpg';
    execFileSync('ffmpeg',['-loglevel','error','-y','-i',file,'-vf',transform+'scale=1152:648:flags=lanczos,format=yuvj420p','-q:v','3','-map_metadata','-1',output]);
    key[name]=[file,transform];
  });
}
const timings=[1,1.95,2.3,2.6,2.95,3.3,3.65];
group('P',[frame(13),frame(11,'jDxKzlGLCas'),render('harness',1),render('live',1)]);
group('F',timings.flatMap((t,i)=>[frame(t,Number(round.slice(6))>=4 && i<6?'jDxKzlGLCas':'b7l_Dhe1h8M'),target+'intro'+i+'.png']));
group('S',[52,475,690,640,1166].map(t=>[frame(t),t===475?'crop=900:506:154:60,':'crop=1000:562:171:65,']));
group('K',['a','b'].flatMap(x=>[2,3,4,5].map(i=>render(x,i))));
fs.writeFileSync(target+'key-'+round+'.json',JSON.stringify(key,null,2)+'\n');
