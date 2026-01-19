// Electron의 preload 스크립트
// 보안을 위해 제한된 API만 노출

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron
  },
  
  // 설정 관련
  saveDesktopSettings: (settings) => ipcRenderer.invoke('save-desktop-settings', settings),
  loadDesktopSettings: () => ipcRenderer.invoke('load-desktop-settings'),
  
  // 시스템 설정
  setAutoStart: (enable) => ipcRenderer.invoke('set-auto-start', enable),
  
  // 검증 이력 내보내기
  exportHistory: (format) => ipcRenderer.invoke('export-history', format)
});