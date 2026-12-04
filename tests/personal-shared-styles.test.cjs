'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { sharedFiles, validateSharedStyles, validatePersonalTemplate } = require('../lib/personal-shared-styles.cjs');

const repoRoot = path.join(__dirname, '..');
const source = name => fs.readFileSync(path.join(repoRoot, name), 'utf8');
const shared = Object.fromEntries(sharedFiles.map(name => [name, source(name)]));
const personalCss = source('templates/personal.css');
const check = (name, extra) => validateSharedStyles({ ...shared, [name]: shared[name] + '\n' + extra }, personalCss, repoRoot);

test('shared CSS rejects new or cloned paint where the personal style can apply it', () => {
  for (const [name, rule] of [
    ['styles.css', '.slide .new-layout { background: #f6f6f4; }'],
    ['blocks.css', '.slide .new-layout { color: hotpink; }'],
    ['visual.css', '.slide .new-layout { background: var(--slide-text); }'],
    ['templates/materials.css', '.material-page .new-layout { background: var(--personal-ink); }'],
    ['styles.css', '.skip-link { background: #e8e8e5; }'],
    ['styles.css', 'body:not([data-style="personal"]) :is(.new, .example), .new { background: white; }'],
    ['blocks.css', '@media (prefers-color-scheme: light) { .slide { --slide-bg: #fff; } }'],
    ['visual.css', '.new-chart { --plot-paint: hotpink; border-color: var(--plot-paint); }'],
    ['visual.css', '.new-chart { border: 600px solid; }'],
    ['styles.css', '.new-layout { background: url("badge.svg"); }']
  ]) assert.throws(() => check(name, rule), error => error.message.includes(name + ':') && /공통 CSS의 새 색 선언/.test(error.message), rule);
});

test('shared CSS allows typography, spacing, safe role colors and explicit classic selectors', () => {
  assert.doesNotThrow(() => check('styles.css', `
    .slide .new-layout { --row-gap: 24px; gap: var(--row-gap); font-size: 32px; }
    .slide .new-layout { background: var(--personal-panel); color: var(--personal-ink); }
    @media print {
      body:not([data-style="personal"]) :is(.new, .example), body:not([data-style="personal"]) .fig { background: white; }
    }
  `));
});

test('shared paint contract follows conditions and cascade priority without locking adjacent layout', () => {
  const change = (from, to) => validateSharedStyles({ ...shared, 'styles.css': shared['styles.css'].replace(from, to) }, personalCss, repoRoot);
  assert.doesNotThrow(() => change('background: #e8e8e5; color: #171717; padding: 12px 18px', 'background: #e8e8e5; color: #171717; padding: 13px 20px'));
  assert.throws(() => change('background: #e8e8e5; color: #171717; padding: 12px 18px', 'background: #e8e8e5 !important; color: #171717; padding: 12px 18px'), /공통 CSS의 새 색 선언/);
});

test('shared templates allow typography and palette roles while blocking unchecked paint sources', () => {
  const filename = 'templates/presentation.html';
  const template = source(filename);
  const checkTemplate = extra => validatePersonalTemplate(template.replace('</head>', extra + '</head>'), filename);
  assert.doesNotThrow(() => checkTemplate('<style>.slide .new { font-size: 26px; color: var(--personal-ink); }</style>'));
  for (const input of [
    '<style>.slide .new { background: var(--personal-ink); }</style>',
    '<link rel="stylesheet" href="https://example.com/other.css">',
    '<script src="other.js" defer></script>',
    '<script>document.body.style.background = "white"</script>',
    '<div style="background:hotpink"></div>',
    '<svg><rect width="1000" height="1000" fill="white"/></svg>'
  ]) assert.throws(() => checkTemplate(input), /templates\/presentation\.html:\d+: 개인판 템플릿/, input);
});
