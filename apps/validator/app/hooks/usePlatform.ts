/**
 * 플랫폼 감지 Hook
 * 
 * 웹 앱과 데스크탑 앱을 구분하여 각각 다른 UI/UX를 제공
 * 
 * @returns {
 *   isDesktop: 데스크탑 앱 여부 (Electron/Tauri)
 *   isWeb: 웹 브라우저 여부
 *   platform: 'desktop' | 'web'
 *   isLoading: 플랫폼 감지 중 여부
 * }
 */
'use client';

import { useState, useEffect } from 'react';
import { isElectron, isTauri } from '@/app/lib/platform-detection';

export function usePlatform() {
  const [isDesktop, setIsDesktop] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 클라이언트 사이드에서만 실행
    if (typeof window !== 'undefined') {
      const desktop = isElectron() || isTauri();
      setIsDesktop(desktop);
      
      // 디버깅용 로그 - 항상 표시
      console.log('🖥️ Platform Detection:', {
        isDesktop: desktop,
        isElectron: isElectron(),
        isTauri: isTauri(),
        windowElectron: window.electron,
        userAgent: navigator.userAgent,
        processType: window.process?.type
      });
      
      setIsLoading(false);
    }
  }, []);

  return {
    isDesktop,
    isWeb: !isDesktop,
    platform: isDesktop ? 'desktop' : 'web' as 'desktop' | 'web',
    isLoading
  };
}