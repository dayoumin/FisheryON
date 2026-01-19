const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow;
let serverProcess;

// 개발 모드 확인
const isDev = process.env.NODE_ENV !== 'production';

function createWindow() {
  // 메인 윈도우 생성
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1400,
    minHeight: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false  // CSS 로딩을 위해 일시적으로 비활성화
    },
    icon: path.join(__dirname, 'public', 'favicon.ico'),
    show: false,
    backgroundColor: '#ffffff',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    frame: true,
    autoHideMenuBar: false
  });

  // 메뉴 설정
  const template = [
    {
      label: '파일',
      submenu: [
        {
          label: '새로고침',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow.reload()
        },
        {
          type: 'separator'
        },
        {
          label: '종료',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => app.quit()
        }
      ]
    },
    {
      label: '편집',
      submenu: [
        { label: '실행 취소', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
        { label: '다시 실행', accelerator: 'Shift+CmdOrCtrl+Z', role: 'redo' },
        { type: 'separator' },
        { label: '잘라내기', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: '복사', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: '붙여넣기', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        { label: '모두 선택', accelerator: 'CmdOrCtrl+A', role: 'selectAll' }
      ]
    },
    {
      label: '보기',
      submenu: [
        {
          label: '확대',
          accelerator: 'CmdOrCtrl+Plus',
          click: () => {
            const currentZoom = mainWindow.webContents.getZoomFactor();
            mainWindow.webContents.setZoomFactor(currentZoom + 0.1);
          }
        },
        {
          label: '축소',
          accelerator: 'CmdOrCtrl+-',
          click: () => {
            const currentZoom = mainWindow.webContents.getZoomFactor();
            mainWindow.webContents.setZoomFactor(Math.max(0.5, currentZoom - 0.1));
          }
        },
        {
          label: '실제 크기',
          accelerator: 'CmdOrCtrl+0',
          click: () => mainWindow.webContents.setZoomFactor(1)
        },
        { type: 'separator' },
        {
          label: '전체 화면',
          accelerator: process.platform === 'darwin' ? 'Ctrl+Cmd+F' : 'F11',
          click: () => mainWindow.setFullScreen(!mainWindow.isFullScreen())
        },
        { type: 'separator' },
        {
          label: '개발자 도구',
          accelerator: 'F12',
          click: () => mainWindow.webContents.toggleDevTools(),
          visible: isDev
        }
      ]
    },
    {
      label: '도움말',
      submenu: [
        {
          label: 'GitHub 저장소',
          click: () => shell.openExternal('https://github.com/your-repo/scientific-name-validator')
        },
        {
          label: '문제 신고',
          click: () => shell.openExternal('https://github.com/your-repo/scientific-name-validator/issues')
        },
        { type: 'separator' },
        {
          label: '정보',
          click: () => {
            const { dialog } = require('electron');
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Scientific Name Validator',
              message: 'Scientific Name Validator',
              detail: '학명 검증 도구\n버전: 1.0.0\n\n© 2025 Scientific Name Validator',
              buttons: ['확인']
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  // 개발 모드에서는 localhost 사용
  if (isDev) {
    // 개발 서버 시작
    startNextServer();
    // 서버가 시작될 때까지 기다린 후 로드
    setTimeout(() => {
      mainWindow.loadURL('http://localhost:3000');
    }, 5000);
    // 개발자 도구는 수동으로 열도록 변경
    // mainWindow.webContents.openDevTools();
  } else {
    // 프로덕션에서는 Next.js 서버 시작
    startNextServer();
    setTimeout(() => {
      mainWindow.loadURL('http://localhost:3000');
    }, 3000);
  }

  // 윈도우가 준비되면 표시
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // 윈도우 닫기 이벤트
  mainWindow.on('closed', () => {
    mainWindow = null;
    if (serverProcess) {
      serverProcess.kill();
    }
  });

  // 외부 링크는 기본 브라우저에서 열기
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// Next.js 서버 시작
function startNextServer() {
  const command = isDev ? 'dev' : 'start';
  serverProcess = spawn('npm', ['run', command], {
    shell: true,
    env: { ...process.env, PORT: 3000 },
    stdio: 'inherit'
  });

  serverProcess.on('error', (err) => {
    console.error('서버 시작 실패:', err);
  });
}

// 앱 준비 완료
app.whenReady().then(createWindow);

// 모든 윈도우가 닫히면 앱 종료 (macOS 제외)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (serverProcess) {
      serverProcess.kill();
    }
    app.quit();
  }
});

// 앱 활성화 시 윈도우 재생성 (macOS)
app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// 앱 종료 시 서버 프로세스 정리
app.on('before-quit', () => {
  if (serverProcess) {
    serverProcess.kill();
  }
});