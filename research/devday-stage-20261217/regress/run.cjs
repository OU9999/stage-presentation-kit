'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('../../../tools/design-qa/node_modules/playwright-core');

const root = path.resolve(__dirname, '../../..');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'devday-stage-'));
const browser = chromium.executablePath();
const cache = browser.slice(0, browser.lastIndexOf(path.sep + 'chromium-'));
const mac = process.platform === 'darwin';
const isolation = mac
  ? ['/usr/bin/sandbox-exec', '-p', '(version 1)(allow default)(deny network-outbound (remote ip "*:*"))']
  : ['unshare', '--net', '--'];
try {
  const cmd = [process.execPath, path.join(__dirname,'suite.cjs'), ...process.argv.slice(2)];
  execFileSync(isolation[0],[...isolation.slice(1),...cmd],{
    cwd:root, stdio:'inherit',
    env:{ HOME:home, PATH:process.env.PATH, PLAYWRIGHT_BROWSERS_PATH:process.env.PLAYWRIGHT_BROWSERS_PATH || cache }
  });
} catch (e) {
  if (!e.status) console.error(e.message);
  process.exitCode = e.status || 2;
} finally {
  fs.rmSync(home,{recursive:true,force:true});
}
