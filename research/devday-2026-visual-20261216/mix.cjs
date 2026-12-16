'use strict';
// A single encode of two mixed openings and the two remaining posters.
// Standardize display size, retain the original spatial content and cadence.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const {randomInt}=require('node:crypto');
const base='output/devday26/',mix=process.argv[2]||'mix';
if(!/^mix\d*$/.test(mix))throw Error('mixN');
const dir=base+mix+'/';
fs.mkdirSync(dir,{recursive:true});
const frame=(code,t)=>'research/devday-characters-20261216/frames/'+code+'-'+t+'.jpg';
const agent='b7l_Dhe1h8M',live='jDxKzlGLCas',codex='XkKdbPhIvbY';
const pairs=[1,1.95,2.3,2.6,2.95,3.3,3.65].map((t,i)=>[
  frame(i===6?agent:codex,t),base+'intro'+i+'.png'
]);
pairs.push([frame(agent,13),base+'harness/s1.png'],[frame(live,11),base+'live/s1.png']);
const key={},seq=[],ids=[],args=[],ops=[];
for (const pair of pairs) if(randomInt(2))pair.reverse();
// Complement a random run with no change across the last two titles.
// Keep the starting source random while sampling both directions of a cut.
if(process.argv.includes('--cross-titles')){
  const built=i=>pairs[i][0].startsWith(base);
  if(built(6)===built(7))pairs[7].reverse();
  if(built(7)===built(8))pairs[8].reverse();
}
for(let j=0;j<2;j++)for(let i=0;i<9;i++){
  const name=(j?'V':'U')+(i+1);
  const file=pairs[i][j],k=seq.length;
  key[name]=file;
  const frames=[60,21,21,18,21,27,9,144,144][i];
  ids.push({name,frame:k?seq.at(-1)+Math.floor(frames/2):Math.floor(frames/2)});
  seq.push((k?seq.at(-1):0)+frames);
  args.push('-i',file);
  ops.push('['+k+':v]scale=1152:648:flags=lanczos,setsar=1,format=yuv420p,loop=loop='+(frames-1)+':size=1:start=0,settb=1/60,setpts=N[s'+k+']');
}
const join=seq.map((_,i)=>'[s'+i+']').join('')+'concat=n='+seq.length+':v=1:a=0,fps=60[out]';
const run=args=>execFileSync('ffmpeg',['-loglevel','error','-y',...args]);
run([...args,'-filter_complex',ops.join(';')+';'+join,'-map','[out]','-c:v','libx264','-crf','17','-movflags','+faststart',dir+'reel.mp4']);
run(['-i',dir+'reel.mp4','-vf','select='+ids.map(x=>'eq(n\\,'+x.frame+')').join('+'),'-fps_mode','vfr',dir+'%02d.png']);
for(const [i,x] of ids.entries())fs.renameSync(dir+String(i+1).padStart(2,'0')+'.png',dir+x.name+'.png');
fs.writeFileSync(base+mix+'-key.json',JSON.stringify(key,null,2)+'\n');
