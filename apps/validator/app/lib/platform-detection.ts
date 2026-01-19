/**
 * 플랫폼 감지 유틸리티
 * 웹/데스크탑 환경을 구분하여 각각 다른 스타일 적용
 */

// 전역 window 객체 타입 확장
// Note: Window.electron 주 타입 정의는 app/types/global.d.ts에 있음
declare global {
  interface Window {
    __TAURI__?: unknown;
    process?: {
      type?: string;
    };
  }
}

export function isElectron(): boolean {
  // Electron 환경 감지 - 더 확실한 방법
  if (typeof window !== 'undefined') {
    // 1. window.electron 체크 (preload에서 설정)
    if (window.electron !== undefined) {
      return true;
    }
    // 2. userAgent 체크
    if (window.navigator.userAgent.includes('Electron')) {
      return true;
    }
    // 3. process.type 체크
    if (window.process?.type === 'renderer') {
      return true;
    }
  }
  return false;
}

export function isTauri(): boolean {
  // Tauri 환경 감지
  if (typeof window !== 'undefined') {
    // 1. window.__TAURI__ 체크
    if (window.__TAURI__) {
      return true;
    }
    // 2. window.__TAURI_INTERNALS__ 체크 (Tauri v2)
    if ((window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) {
      return true;
    }
    // 3. userAgent에 Tauri 포함 여부 체크
    if (window.navigator.userAgent.includes('Tauri')) {
      return true;
    }
  }
  return false;
}

export function isDesktopApp(): boolean {
  return isElectron() || isTauri();
}

export function getPlatformClass(): string {
  if (isElectron()) return 'platform-electron';
  if (isTauri()) return 'platform-tauri';
  return 'platform-web';
}

export function getPlatformStyles() {
  const isDesktop = isDesktopApp();
  
  return {
    // 데스크탑 앱용 스타일
    desktop: {
      backgroundColor: 'transparent',
      backdropFilter: 'blur(20px)',
      borderRadius: '12px',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
    },
    // 웹용 스타일
    web: {
      backgroundColor: 'white',
      borderRadius: '8px',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
    },
    current: isDesktop ? 'desktop' : 'web'
  };
}