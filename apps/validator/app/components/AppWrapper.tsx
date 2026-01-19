'use client';

import { useState, useEffect } from 'react';
import { isDesktopApp as checkIsDesktopApp } from '@/app/lib/platform-detection';
import dynamic from 'next/dynamic';

// 웹 앱과 데스크탑 앱을 동적 임포트
const WebApp = dynamic(() => import('../page-web'), { ssr: false });
const DesktopLayout = dynamic(() => import('./desktop/DesktopLayout'), { ssr: false });

export default function AppWrapper() {
  const [isDesktopApp, setIsDesktopApp] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 클라이언트에서만 플랫폼 감지
    const checkPlatform = async () => {
      // Tauri 환경 확인 (window.__TAURI__ 존재 여부)
      const isTauriApp = !!(window as { __TAURI__?: unknown }).__TAURI__ || !!(window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;

      if (isTauriApp) {
        console.log('Tauri app detected');
      } else {
        console.log('Not a Tauri app');
      }

      const isDesktop = isTauriApp || checkIsDesktopApp();
      setIsDesktopApp(isDesktop);
      setIsLoading(false);

      // html과 body에 클래스 추가
      if (isDesktop) {
        document.documentElement.classList.add('desktop-mode');
        document.body.classList.add('desktop-mode');
        document.body.classList.add('desktop-app');
      } else {
        document.documentElement.classList.remove('desktop-mode');
        document.body.classList.remove('desktop-mode');
        document.body.classList.remove('desktop-app');
      }

      // 디버깅용
      console.log('Platform detection:', {
        isDesktopApp: isDesktop,
        isTauriApp,
        userAgent: navigator.userAgent,
        __TAURI__: !!(window as { __TAURI__?: unknown }).__TAURI__,
        __TAURI_INTERNALS__: !!(window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__,
        isElectron: !!(window as unknown as { electron?: unknown }).electron
      });
    };

    checkPlatform();
    
    return () => {
      document.documentElement.classList.remove('desktop-mode');
      document.body.classList.remove('desktop-mode');
      document.body.classList.remove('desktop-app');
    };
  }, []);

  // 로딩 중일 때
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">로딩 중...</p>
        </div>
      </div>
    );
  }

  // 플랫폼에 따라 다른 레이아웃 사용
  if (isDesktopApp) {
    return <DesktopLayout />;
  } else {
    return <WebApp />;
  }
}