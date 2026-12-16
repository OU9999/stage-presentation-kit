'use strict';

const {palette} = require('./devday.cjs');

// The order belongs to the subject, independent of slide, column or DOM order.
// A role gets one ink for the whole deck. Introductions and supporting text
// can be neutral even if their subject has a registered identity.
const order = Object.freeze(['action','orange','purple','green']);
const canonical = value => value.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');

function colorRoles(definitions) {
  const byName = new Map(), byLabel = new Map();
  if (!Array.isArray(definitions) || !definitions.length || definitions.length>order.length)
    throw new Error('구별할 역할을 1–4개 선언하세요.');
  for (const [i,{role,labels}] of definitions.entries()) {
    if (!/^[a-z][a-z-]*$/.test(role) || byName.has(role) || !Array.isArray(labels) || !labels.length)
      throw new Error('색상 역할 이름과 표기를 확인하세요.');
    const tone = order[i];
    byName.set(role,tone);
    for (const label of labels) {
      const key = canonical(label);
      if (!key || byLabel.has(key)) throw new Error('중복되거나 빈 역할 표기입니다. '+label);
      byLabel.set(key,role);
    }
  }
  function resolve(label) {
    const name = byLabel.get(canonical(label));
    if (!name) throw new Error('색상 역할을 선언하세요. '+label);
    return name;
  }
  function paint(name) {
    if (!byName.has(name)) throw new Error('알 수 없는 색상 역할입니다. '+name);
    return palette[byName.get(name)];
  }
  const css = [...byName].map(([name,tone])=>
    '[data-tone="'+name+'"]{--tone:var(--'+tone+')}').join('\n');
  return Object.freeze({resolve,paint,css});
}
module.exports = {colorRoles,order};
