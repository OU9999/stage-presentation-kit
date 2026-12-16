'use strict';
const fs = require('node:fs');
const { PNG } = require('pngjs');

// Intersect glyph ranges with painted pixels. A DOM box by itself can be
// non-empty behind a mask or under another element. Keep ambiguous cases
// separate from geometric overflow.
function addInk(s, file, masks) {
  const { width, height, data } = PNG.sync.read(fs.readFileSync(file));
  if (width !== s.width || height < s.height || (s.mode === 'stage' && height !== s.height))
    throw Error('PNG 크기가 실제 화면과 다릅니다.');
  s.image.height = height;
  const union = (a, b) =>
    !a ? b : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  const backgrounds = masks.map((bytes) => PNG.sync.read(bytes).data);
  for (const run of s.runs) {
    if (!/^#[0-9a-f]{6}$/i.test(run.fg)) continue;
    const rgb = run.fg
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16));
    let missing = '';
    for (const { ch, b } of run.chars) {
      if (!ch.trim()) continue;
      let l = width,
        t = height,
        r = 0,
        bottom = 0;
      for (let y = Math.max(0, Math.floor(b[1])); y < Math.min(height, Math.ceil(b[3])); y++) {
        let i = (y * width + Math.max(0, Math.floor(b[0]))) * 4;
        for (let x = Math.max(0, Math.floor(b[0])); x < Math.min(width, Math.ceil(b[2])); x++, i += 4) {
          const under = backgrounds[run.block];
          if (under && data[i] === under[i] && data[i + 1] === under[i + 1] && data[i + 2] === under[i + 2])
            continue;
          if (
            Math.abs(data[i] - rgb[0]) > 44 ||
            Math.abs(data[i + 1] - rgb[1]) > 44 ||
            Math.abs(data[i + 2] - rgb[2]) > 44
          )
            continue;
          l = Math.min(l, x);
          r = Math.max(r, x + 1);
          t = Math.min(t, y);
          bottom = Math.max(bottom, y + 1);
        }
      }
      if (r > l) run.ink = union(run.ink, [l, t, r, bottom]);
      else if (/\p{L}|\p{N}/u.test(ch)) missing += ch;
    }
    run.missing = missing;
    if (run.ink && run.block >= 0) {
      const group = s.groups[run.block];
      group.ink = union(group.ink, run.ink);
    }
  }
}
module.exports = { addInk };
