'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validatePersonalStyles } = require('../lib/personal-styles.cjs');

const filename = 'templates/personal.css';
const source = fs.readFileSync(path.join(__dirname, '..', filename), 'utf8');
const check = css => validatePersonalStyles(Buffer.from(css), filename);

test('the personal stylesheet accepts dark planes and limited bright selection marks', () => {
  assert.doesNotThrow(() => check(source));
  assert.doesNotThrow(() => check(source + '\n@media print { .sample { background: var(--personal-panel); color: var(--personal-ink); } }'));
});

test('the personal stylesheet rejects new colors, bright planes and active aliases in any declaration block', () => {
  const cases = [
    ['.slide { background: #fff; }', /지정 역할 밖/],
    ['.slide { background: white; }', /바탕은 어두운 역할/],
    ['.slide { background: var(--personal-ink); }', /바탕은 어두운 역할/],
    ['.slide { background: color-mix(in srgb, var(--personal-ink), white); }', /지정 역할 밖/],
    ['.slide { --quote-card-bg: var(--personal-ink); }', /문서면과 경계/],
    ['.slide { --mq-custom-paint: ivory; }', /색 별칭/],
    ['.material-intro { border-bottom-color: var(--personal-ink); }', /문서와 표의 경계/],
    ['@media print { .slide { background-color: var(--personal-link); } }', /바탕은 어두운 역할/],
    ['@media (prefers-color-scheme: light) { .slide { color-scheme: light; } }', /only dark/],
    ['body[data-style="personal"] .heat-cell:not(.is-missing)::after { height: 500px; }', /2px/]
  ];
  for (const [rule, expected] of cases) assert.throws(() => check(source + '\n' + rule), expected, rule);
});

test('the personal stylesheet rejects a palette override and requires the exact custom property case', () => {
  assert.throws(() => check(source + '\n:root { --personal-panel: #1b1b1b; }'), /한 번만/);
  assert.throws(() => check(source.replace('--personal-panel: #1b1b1b;', '--Personal-Panel: #1b1b1b;')), /지정 역할 밖/);
  assert.throws(() => check(source.replace('--personal-panel: #1b1b1b;', '--personal-panel: #fff;')), /한 번만/);
});
