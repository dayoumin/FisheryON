#!/usr/bin/env node
const { spawn } = require('child_process');
const path = require('path');

// Electron 실행
const electron = require('electron');
const appPath = path.join(__dirname, 'electron-main.js');

const child = spawn(electron, [appPath], {
  stdio: 'inherit',
  windowsHide: false
});

child.on('close', (code) => {
  process.exit(code);
});