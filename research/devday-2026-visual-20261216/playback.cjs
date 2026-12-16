'use strict';
// Review cut using the browser captures, not a substitute for the live HTML.
// Opening timings are the runtime's. Slide dwell is a review choice.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const deck=process.argv[2];
const cwd=path.join(__dirname,deck,'frames');
const data=JSON.parse(fs.readFileSync(path.join(cwd,'measurements.json')));
const seq=[];
function hold(file,ms){
  seq.push("file '"+file+"'\noption framerate 60\nduration "+(ms/1000).toFixed(4));
}
const start=frame=>frame.current[0][0];
data.introFrames.forEach((f,i,arr)=>hold(f.filename,(arr[i+1]?start(arr[i+1]):2950)-start(f)));
for(const shot of data.shots.filter(s=>s.viewport.width===1280)){
  const n=shot.index+1;
  const moves=data.phases.some(x=>x.n===n)?[]:data.transition.filter(x=>x.n===n);
  for(let i=0;i<moves.length-1;i++)hold(moves[i].filename,moves[i+1].t-moves[i].t);
  const phases=data.phases.filter(x=>x.n===n);
  if(phases.length)for(const phase of phases)hold(phase.filename,900);
  hold(shot.filename,Math.min(9300,Math.max(2400,shot.glyphs.flatMap(g=>g.lines).reduce((n,l)=>n+l.text.length,0)*145)));
}
seq.push("file 'stage-1280-"+data.print.stages+".png'");
seq.push("option framerate 60");
const input=path.resolve('output/devday26/'+deck+'.ffconcat');
fs.writeFileSync(input,seq.map(s=>s.replace("file '","file '"+cwd+"/")).join('\n')+'\n');
execFileSync('ffmpeg',['-loglevel','error','-y','-f','concat','-safe','0','-i',input,
  '-vf','fps=30,format=yuv420p','-codec:v','libx264','-preset','veryfast','-crf','16',
  '-movflags','+faststart',path.join(cwd,'../sequence.mp4')]);
