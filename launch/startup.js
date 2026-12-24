#!/usr/bin/env node
'use strict';

// This tool is invoked explicitly by the owner. It affects their next
// graphical login only. The server and dashboard never install it.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const marker = 'Saltline dedicated harbour login launcher';
function xml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
function desktop(value) {
  // Escape Exec field codes and both layers of desktop file quoting.
  return (
    '"' +
    value
      .replaceAll('%', '%%')
      .replace(/[\x60"$\\]/g, (c) => '\\' + c)
      .replaceAll('\\', '\\\\') +
    '"'
  );
}
function entry() {
  const args = [process.execPath, path.resolve(__dirname, 'watch.js')];
  if (args.some((a) => /[\r\n]/.test(a))) throw Error('Choose a folder without line breaks.');
  const home = os.homedir();
  if (process.platform === 'win32') {
    if (!process.env.APPDATA) throw Error('This account has no Windows application data directory.');
    const filename = path.join(
      process.env.APPDATA,
      'Microsoft',
      'Windows',
      'Start Menu',
      'Programs',
      'Startup',
      'Saltline-Harbour.cmd'
    );
    const command = args.map((a) => '"' + a.replaceAll('%', '%%') + '"').join(' ');
    return {
      filename,
      text: [
        '@echo off',
        'rem ' + marker,
        'setlocal DisableDelayedExpansion',
        'start "Saltline Harbour" /MIN ' + command,
        '',
      ].join('\r\n'),
    };
  }
  if (process.platform === 'darwin') {
    const filename = path.join(home, 'Library', 'LaunchAgents', 'org.saltline.harbour.plist');
    return {
      filename,
      text: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!-- ' + marker + ' -->',
        '<plist version="1.0"><dict>',
        '<key>Label</key><string>org.saltline.harbour</string>',
        '<key>ProgramArguments</key><array>',
        ...args.map((a) => '<string>' + xml(a) + '</string>'),
        '</array>',
        '<key>RunAtLoad</key><true/>',
        '</dict></plist>',
        '',
      ].join('\n'),
    };
  }
  if (process.platform === 'linux') {
    const config = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    const filename = path.join(config, 'autostart', 'saltline-harbour.desktop');
    return {
      filename,
      text: [
        '# ' + marker,
        '[Desktop Entry]',
        'Type=Application',
        'Name=Saltline Harbour',
        'Terminal=false',
        'Exec=' + args.map(desktop).join(' '),
        '',
      ].join('\n'),
    };
  }
  throw Error('Automatic login startup requires Windows, macOS or a Linux desktop.');
}

function configure(action) {
  if (!['enable', 'disable'].includes(action))
    throw Error('Use node launch/startup.js enable or node launch/startup.js disable.');
  const { filename, text } = entry();
  const existing = fs.lstatSync(filename, { throwIfNoEntry: false });
  if (existing && (!existing.isFile() || !fs.readFileSync(filename, 'utf8').includes(marker)))
    throw Error('Another file already uses ' + filename + '. No changes made.');
  if (action === 'disable') {
    if (existing) fs.unlinkSync(filename);
    console.log('Login startup disabled. This does not stop an active world.');
    return;
  }
  fs.mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  fs.writeFileSync(filename, text, { flag: existing ? 'w' : 'wx', mode: 0o600 });
  console.log('Harbour will start at your next desktop login. Keep Node.js and this game folder in place.');
  console.log(filename);
}
try {
  configure(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
