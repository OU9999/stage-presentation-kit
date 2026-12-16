'use strict';
// Record the actual browser effects. Only the intervals between presses are chosen here.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../../tools/design-qa/node_modules/playwright-core');
process.chdir(path.resolve(__dirname, '../..'));
const fps = 30;
async function record(out, scenes) {
  const file = pathToFileURL(out + '/deck.html').href;
  const browser = await chromium.launch();
  const folder = fs.mkdtempSync(path.join('output','reel-'));
  try {
    let seq = 0;
    const p = await browser.newPage({offline:true,viewport:{width:1280,height:720}});
    await p.goto(file + '#custom/1/stage');
    await p.evaluate(async () => { await document.fonts.ready; });
    await p.keyboard.press('f');
    for (const [n, beats] of scenes) {
      await p.goto(file + '#custom/' + n + '/stage');
      await p.waitForFunction(n => +document.querySelector('article:not([hidden])').dataset.number === n, n);
      for (const [i, length] of beats.entries()) {
        const end = await p.evaluate(i => {
          if (i) document.querySelector('.next').click();
          else document.querySelector('.cue-replay').click();
          const effects = document.getAnimations();
          for (const a of effects) { a.pause(); a.currentTime = 0; }
          return Math.max(0,...effects.map(a => a.effect.getComputedTiming().endTime));
        }, i);
        let bytes;
        for (let frame = 0; frame < length; frame++) {
          const ms = 1000 * frame / fps;
          if (!frame || ms < end + 1000 / fps) {
            await p.evaluate(ms => {
              for (const a of document.getAnimations()) {
                if (ms >= a.effect.getComputedTiming().endTime) a.finish();
                else a.currentTime = ms;
              }
            }, ms);
            bytes = await p.screenshot();
          }
          fs.writeFileSync(path.join(folder, String(seq++).padStart(4,'0') + '.png'), bytes);
        }
      }
    }
    execFileSync('ffmpeg', ['-v','error','-y','-framerate',String(fps),'-i',folder+'/%04d.png',
      '-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','15','-movflags','+faststart',out+'/demo.mp4']);
    console.log(seq, 'frames', out + '/demo.mp4');
  } finally {
    await browser.close();
    fs.rmSync(folder, {recursive:true, force:true});
  }
}
module.exports = { record };
if (require.main === module) {
  record('output/wiki-order/preview/llm-wiki-live', [[2,[46]], [5,[34,47]], [8,[41,38,48]],
    [10,[41,49]], [12,[30,49,44]], [14,[34,38,51]]]).catch(e => {console.error(e); process.exitCode = 1;});
}
