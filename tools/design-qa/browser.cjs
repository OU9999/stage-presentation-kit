'use strict';
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const { observe } = require('./observe.cjs');
const { addInk } = require('./ink.cjs');
const { digest } = require('./source.cjs');

function state() {
  const a = document.querySelector('article:not([hidden])');
  const visible = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const anchors = [
    ...a.querySelectorAll(
      '.scene :is(.point,.rail,.key,.pair-row,h1,[data-node-id],.series svg,[data-edge-id])',
    ),
  ];
  return {
    n: +a.dataset.number,
    phase: a.dataset.phase,
    coords: anchors.map((e) => {
      const b = e.getBoundingClientRect();
      return [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 100) / 100);
    }),
    points: [...a.querySelectorAll('.scene .point')].map(visible),
    active: document.getAnimations().length,
    intro: !!document.querySelector('.opening:not([hidden])'),
    text: [...a.querySelectorAll('.scene :is(h1,h2,p,li,blockquote,text,.bill,.figure,.measure,td,th)')]
      .filter(visible)
      .map((e) => e.innerText ?? e.textContent)
      .join('')
      .replace(/\s/g, ''),
  };
}

async function capture(deck, profile, out, browserPath) {
  const browser = await chromium.launch({
    executablePath: browserPath,
    headless: true,
    args: [
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--host-resolver-rules=MAP * ~NOTFOUND',
    ],
  });
  const file = pathToFileURL(deck.offline).href;
  const failures = [],
    shots = [],
    states = [];
  try {
    const ctx = await browser.newContext({ offline: true, serviceWorkers: 'block', deviceScaleFactor: 1 });
    await ctx.route('**/*', (route) => {
      const url = route.request().url().split('#')[0];
      if (url === file || /^(data:|blob:)/.test(url)) return route.continue();
      failures.push('허용되지 않은 자료 요청 ' + url.slice(0, 100));
      return route.abort();
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror', (err) => failures.push(err.message));
    async function shot(key, fullPage = false) {
      const name = key + '.png',
        dest = path.join(out, name);
      await p.screenshot({ path: dest, fullPage });
      return { name, sha256: digest(dest) };
    }
    async function open(width, height, mode) {
      await p.setViewportSize({ width, height });
      await p.goto(file + '#custom/1/' + mode);
      if (mode === 'stage' && !(await p.evaluate(() => document.body.classList.contains('focus-view'))))
        await p.keyboard.press('f');
      await p.waitForFunction((m) => document.body.dataset.view === m, mode);
      if ((await p.locator('article').count()) !== deck.scenes.length)
        throw Error('원고와 브라우저의 장수가 다릅니다.');
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images).map((img) => img.decode()));
        if (!Array.from(document.fonts).some((f) => f.family.includes('Pretendard') && f.status === 'loaded'))
          throw Error('로컬 글꼴 로딩 실패');
      });
    }
    async function enter(n, pause) {
      if (n > 1) {
        if (pause)
          await p.evaluate(() =>
            addEventListener(
              'hashchange',
              () => {
                for (const a of document.getAnimations()) if (a.effect.target.closest('.scene')) a.pause();
              },
              { once: true },
            ),
          );
        await p.keyboard.press('ArrowRight');
      }
      await p.waitForFunction(
        (n) => Number(document.querySelector('article:not([hidden])')?.dataset.number) === n,
        n,
      );
      await p.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(requestAnimationFrame);
      });
    }
    async function sample(n, step) {
      states.push({ ...(await p.evaluate(state)), step, image: await shot(step + '-' + n) });
    }
    async function transitions(n) {
      const end = await p.evaluate(() =>
        Math.max(
          0,
          ...document
            .getAnimations()
            .filter((a) => a.playState === 'paused')
            .map((a) => a.effect.getComputedTiming().endTime),
        ),
      );
      if (!Number.isFinite(end)) throw Error('종료되지 않는 전환');
      if (!end) return;
      for (const [step, t] of [
        ['enter', 0],
        ['middle', end / 2],
        ['end', end],
      ]) {
        await p.evaluate((t) => {
          for (const a of document.getAnimations()) if (a.playState === 'paused') a.currentTime = t;
        }, t);
        await sample(n, step);
      }
      await p.evaluate(() => {
        for (const a of document.getAnimations()) if (a.playState === 'paused') a.finish();
      });
    }
    const [baseW, baseH] = profile.screens[0];
    for (const [width, height, mode] of profile.screens) {
      await open(width, height, mode);
      for (let n = 1; n <= deck.scenes.length; n++) {
        await enter(n, width === baseW);
        if (width === baseW) await transitions(n);
        await p.evaluate(() => {
          for (const a of document.getAnimations()) if (a.playState !== 'finished') a.finish();
        });
        const obs = await p.evaluate(observe, deck.drawings);
        const image = await shot(mode + '-' + width + '-' + n, mode === 'read');
        const s = { ...obs, image };
        const masks = [];
        // Isolate each row's painted pixels from neighbouring descenders.
        if (s.brand.length) {
          const rows = p.locator('article:not([hidden]) .bill>div');
          for (const row of await rows.all()) {
            const original = await row.evaluate((e) => {
              const v = e.style.visibility;
              e.style.visibility = 'hidden';
              return v;
            });
            try {
              masks.push(await p.screenshot());
            } finally {
              await row.evaluate((e, v) => {
                e.style.visibility = v;
              }, original);
            }
          }
        }
        addInk(s, path.join(out, image.name), masks);
        if (width === baseW) s.settled = await p.evaluate(state);
        shots.push(s);
        if (width === baseW && obs.role === 'paired') {
          for (const phase of ['axes', 'before', 'both']) {
            await p.evaluate(() => document.querySelector('.reveal').click());
            await sample(n, phase);
          }
        }
      }
    }
    await open(baseW, baseH, 'stage');
    if (deck.policy.opening) {
      await p.evaluate(() => {
        document.querySelector('.play-intro').click();
        for (const a of document.getAnimations()) a.pause();
      });
      for (const [index, t] of profile.intro.entries()) {
        const faces = await p.evaluate((ms) => {
          for (const a of document.getAnimations()) a.currentTime = ms;
          return [...document.querySelectorAll('.opening [data-at]')]
            .filter((e) => getComputedStyle(e).opacity === '1')
            .map((e) => {
              const s = e.querySelector('svg');
              return [+e.dataset.at, s.dataset.face, s.dataset.eyes, s.getBoundingClientRect().width];
            });
        }, t.sample);
        states.push({ step: 'intro-' + index, n: 1, faces, image: await shot('intro-' + index + '-1') });
      }
    }
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.keyboard.press('i');
    for (let n = 1; n <= deck.scenes.length; n++) {
      await enter(n, false);
      await sample(n, 'reduced');
    }
    await p.emulateMedia({ media: 'print' });
    const print = await p.evaluate(() => ({
      stages: [...document.querySelectorAll('.stage')].filter((e) => e.offsetWidth === innerWidth).length,
      controls: [...document.querySelectorAll('button')].filter((e) => e.offsetWidth).length,
    }));
    if (failures.length) throw Error(failures.join('\n'));
    return { browser: browser.version(), offline: true, shots, states, print };
  } finally {
    await browser.close();
  }
}
module.exports = { capture };
