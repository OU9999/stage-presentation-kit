'use strict';
// Install dependencies and the browser once. Never fetch packages at runtime.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { root } = require('../../tools/design-qa/source.cjs');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'design-qa-home-'));
const out = path.join(root, 'output/design-qa');
fs.mkdirSync(out, { recursive: true });
const browser = require('../../tools/design-qa/node_modules/playwright-core').chromium.executablePath();
const cache = browser.slice(0, browser.lastIndexOf(path.sep + 'chromium-'));
const sandbox = process.platform === 'darwin' && fs.existsSync('/usr/bin/sandbox-exec');
const env = {
  PATH: process.env.PATH,
  HOME: home,
  PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH || cache,
};
if (process.platform === 'win32')
  Object.assign(env, { USERPROFILE: home, SystemRoot: process.env.SystemRoot, TEMP: os.tmpdir() });
function invoke(script, args = [], log = false) {
  const command = [process.execPath, path.join(__dirname, script + '.cjs'), ...args];
  if (sandbox)
    command.unshift(
      '/usr/bin/sandbox-exec',
      '-p',
      '(version 1)(allow default)(deny network-outbound (remote ip "*:*"))',
    );
  const data = execFileSync(command[0], command.slice(1), {
    cwd: root,
    env,
    stdio: ['ignore', log ? 'pipe' : 'inherit', 'inherit'],
  });
  if (log) fs.writeFileSync(path.join(out, script + '.json'), data);
}
try {
  invoke('guards', [], true);
  invoke('screens');
  invoke('experiment', ['base']);
  invoke('experiment', ['fresh']);
  invoke('overview');
} finally {
  fs.rmSync(home, { recursive: true, force: true });
}
