#!/usr/bin/env node
'use strict';

// Supervise the dedicated process only. A clean exit from the dashboard
// means the owner wants the world offline until the next explicit launch.
const { spawn } = require('node:child_process');
const path = require('node:path');
const root = path.join(__dirname, '..');
if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('Install Node.js 22 or newer to run Saltline.');
  process.exit(1);
}

let child,
  delay,
  closing = false,
  failures = 0;
function launch(open) {
  const args = ['server/start.js', 'dedicated', '--world', 'harbour'];
  if (open) args.push('--launch');
  const started = Date.now();
  child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit' });
  child.on('error', (error) => console.error(error.message));
  child.once('close', (code) => {
    child = null;
    if (closing || code === 0) return;
    if (Date.now() - started >= 60000) failures = 0;
    if (++failures > 4) {
      console.error('Repeated startup failures. Check the save folder and port 8731 before restarting.');
      process.exitCode = 1;
      return;
    }
    const wait = 2 ** failures;
    console.warn('The world server stopped unexpectedly. Retrying in ' + wait + ' seconds.');
    delay = setTimeout(() => launch(false), wait * 1000);
  });
}
function stop(signal) {
  if (closing) return;
  closing = true;
  clearTimeout(delay);
  // On Windows Ctrl+C is delivered to the entire console. A second signal
  // via child.kill would terminate Node before its save handler can run.
  if (child && !(process.platform === 'win32' && signal === 'SIGINT')) child.kill(signal);
}
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));
launch(process.argv.includes('--launch'));
