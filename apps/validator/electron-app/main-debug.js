const { app, BrowserWindow } = require('electron');

let mainWindow;

function createWindow() {
  console.log('Creating window...');
  
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  console.log('Loading URL...');
  
  // 에러 처리 추가
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Failed to load:', errorCode, errorDescription);
  });

  mainWindow.webContents.on('crashed', () => {
    console.error('Web page crashed!');
  });

  mainWindow.webContents.on('console-message', (event, level, message) => {
    console.log('Console message:', message);
  });

  // URL 로드
  mainWindow.loadURL('https://species-checker.vercel.app')
    .then(() => console.log('URL loaded successfully'))
    .catch(err => console.error('Failed to load URL:', err));
}

app.on('ready', () => {
  console.log('App ready');
  createWindow();
});

app.on('window-all-closed', () => {
  console.log('All windows closed');
  app.quit();
});