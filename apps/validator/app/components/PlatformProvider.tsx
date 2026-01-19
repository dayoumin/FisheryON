'use client';

import { useEffect } from 'react';
import { getPlatformClass, isDesktopApp } from '@/app/lib/platform-detection';

export default function PlatformProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // 클라이언트 사이드에서만 플랫폼 감지
    const platformClass = getPlatformClass();
    
    // body에 플랫폼 클래스 추가
    document.body.classList.add(platformClass);
    
    // 데스크탑 앱인 경우 추가 스타일 적용
    if (isDesktopApp()) {
      document.body.classList.add('desktop-app');
      // 투명 배경 등 데스크탑 앱 전용 스타일
      document.documentElement.style.backgroundColor = 'transparent';
    }
    
    return () => {
      document.body.classList.remove(platformClass);
      document.body.classList.remove('desktop-app');
    };
  }, []);

  return <>{children}</>;
}