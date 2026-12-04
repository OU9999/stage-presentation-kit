'use strict';

// Run against a local repository server after building the sample project.
const { spawnSync } = require('node:child_process');
const [address, space] = process.argv.slice(2);
if (!address || !/^\d+$/.test(space || '')) {
  console.error('Usage: node check.cjs http://127.0.0.1:4321 EGO_TASK_SPACE_ID');
  process.exit(2);
}
async function check(base, spaceId) {
  const assert = (await import('node:assert/strict')).default;
  const task = await taskSpace(spaceId);
  const page = await task.newPage();
  await page.cdp('Network.enable');
  await page.cdp('Network.setCacheDisabled', { cacheDisabled: true });
  const sample = new URL('output/aesthetic-loop/sample/main/', base).href;
  const active = '#slideStage .is-active';
  async function go(url, number) {
    await page.goto(url + '#' + number);
    await page.waitForFunction(n => document.querySelector('#slideStage .is-active')?.dataset.index === String(n - 1), number);
    await page.evaluate(async () => {
      await document.fonts.ready;
      const slide = document.querySelector('#slideStage .is-active');
      await Promise.all([...slide.querySelectorAll('img')].map(image => image.decode()));
    });
  }
  async function geometry() {
    return page.evaluate(() => {
      const slide = document.querySelector('#slideStage .is-active');
      const box = slide.getBoundingClientRect(), scale = box.width / slide.offsetWidth;
      const heading = slide.querySelector('.md-heading');
      const first = document.createRange();
      first.selectNodeContents(heading);
      const figures = [...slide.querySelectorAll('.md-media')].map(figure => {
        const image = figure.querySelector('img'), img = image.getBoundingClientRect();
        const caption = figure.querySelector('figcaption')?.getBoundingClientRect();
        // The fixture uses contain with centered object-position.
        const drawn = Math.min(img.width / image.naturalWidth, img.height / image.naturalHeight) * image.naturalHeight;
        return { top: (img.top - box.top) / scale, captionGap: caption && (caption.top - img.top - (img.height + drawn) / 2) / scale,
          gap: parseFloat(getComputedStyle(figure).rowGap) };
      });
      return { group: slide.dataset.imageSeries, x: (first.getClientRects()[0].left - box.left) / scale,
        height: heading.offsetHeight, figures };
    });
  }
  const near = (a, b, name) => assert.ok(Math.abs(a - b) < 1, name + ': ' + a + ', ' + b);
  const groups = [];
  for (const pair of [[2,3], [5,6]]) {
    const values = [];
    for (const n of pair) { await go(sample, n); values.push(await geometry()); }
    const [a, b] = values;
    assert.ok(a.group && a.group === b.group);
    near(a.x, b.x, 'heading');
    near(a.figures[0].top, b.figures[0].top, 'photo');
    for (const v of values) for (const f of v.figures) near(f.captionGap, f.gap, 'painted image to caption');
    groups.push(values);
  }
  assert.notEqual(groups[0][0].group, groups[1][0].group);
  assert.ok(groups[1][0].height > groups[0][0].height);
  await go(sample, 3);
  await page.click(active + ' [data-evidence-index="0"]', { label: '첫 사진 설명 확인' });
  await page.waitForSelector(active + ' [data-evidence-index="0"][aria-pressed="true"]');
  await page.keyboard.press('2');
  await page.waitForSelector(active + ' [data-evidence-index="1"][aria-pressed="true"]');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => location.hash === '#4');
  const exhibit = new URL('presentations/community-exhibit/', base).href;
  await go(exhibit, 3);
  assert.equal((await geometry()).group, undefined);
  console.log('두 사진 묶음의 제목·이미지 시작선, 실제 사진과 캡션 간격, 자료 선택 및 단독 작품 예외 통과');
  await page.close();
}
const script = check.toString() + '\nawait check(' + JSON.stringify(new URL(address).href) + ',' + Number(space) + ');';
const result = spawnSync('ego-browser', ['nodejs', '-e', script], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
