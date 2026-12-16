'use strict';

// Original study in C. Time is counted in eighth notes, pitch in MIDI keys.
// One bar is eight ticks, exactly two seconds at the original tempo.
const rate = 24000;
const tempo = 120;
const bars = [
  [[48,55,64], [[64,2],[67,2],[72,3],[71,1]]],
  [[43,55,62], [[69,2],[67,1],[64,1],[62,4]]],
  [[45,52,60], [[64,2],[67,1],[69,1],[72,2],[69,2]]],
  [[41,48,57], [[67,2],[65,1],[64,1],[65,2],[64,2]]],
  [[50,57,62], [[62,3],[65,1],[69,2],[72,2]]],
  [[43,50,59], [[71,2],[69,1],[67,1],[62,3],[65,1]]],
  [[41,53,60], [[69,2],[67,2],[65,1],[64,1],[62,2]]],
  [[48,55,60], [[60,8]]]
];
const names = ['도','','레','','미','파','','솔','','라','','시'];

function melody(first,last) {
  const notes = [];
  let tick = 0;
  for (const [, phrase] of bars.slice(first-1,last)) {
    for (const [key,length] of phrase) {
      notes.push({ name:names[key%12], key, length, tick });
      tick += length;
    }
  }
  return notes;
}

// Use a short hammer attack, quicker decay on the upper partials and a soft
// release. The exact same samples feed the waveform and the original-speed cut.
function render(bpm, backingOnly = false) {
  const tick = rate * 30 / bpm;
  const samples = new Float64Array(bars.length * 8 * tick);
  function strike(start, key, length, gain) {
    const step = 2*Math.PI * 440 * 2**((key-69)/12) / rate;
    const end = length*tick;
    for (let i=0; i<end; i++) {
      const t = i/rate, w = i*step;
      const env = Math.min(1,t/.007) * Math.min(1,(end-i)/(.062*rate)) * Math.exp(-3.15*t);
      const tone = .64*Math.sin(w) + .24*Math.sin(1.0012*w) +
        (.24*Math.sin(2.0008*w) + .1*Math.sin(3.004*w) + .04*Math.sin(4.01*w))*Math.exp(-5*t);
      samples[start*tick+i] += gain * env * tone;
    }
  }
  bars.forEach(([chord],i) => {
    for (const [offset,key] of [[0,0],[2,1],[4,2],[6,1]]) {
      strike(8*i+offset, chord[key], 2, key===0 ? .27 : .18);
    }
  });
  if (!backingOnly) {
    for (const n of melody(1,bars.length)) strike(n.tick,n.key,n.length,.48);
  }
  return Int16Array.from(samples, x => Math.round(x*32000));
}

function wave(samples) {
  const bytes = Buffer.alloc(44+samples.length*2);
  bytes.write('RIFF',0);
  bytes.writeUInt32LE(bytes.length-8,4);
  bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);
  bytes.writeUInt16LE(1,20);
  bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(rate,24);
  bytes.writeUInt32LE(rate*2,28);
  bytes.writeUInt16LE(2,32);
  bytes.writeUInt16LE(16,34);
  bytes.write('data',36);
  bytes.writeUInt32LE(bytes.length-44,40);
  samples.forEach((sample,i)=>bytes.writeInt16LE(sample,44+2*i));
  return bytes;
}

function clip(samples,first,last,count) {
  const bar = samples.length/bars.length;
  const phrase = samples.subarray((first-1)*bar,last*bar);
  const result = new Int16Array(count*phrase.length);
  for (let i=0;i<count;i++) result.set(phrase,i*phrase.length);
  return result;
}

module.exports = { bars, tempo, rate, melody, render, wave, clip };
