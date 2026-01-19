'use client';

import dynamic from 'next/dynamic';

// 기존 학명검증 컴포넌트를 동적 임포트
const ValidatorWebApp = dynamic(() => import('@/app/page-web'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-96">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
        <p className="mt-4 text-muted-foreground">로딩 중...</p>
      </div>
    </div>
  ),
});

export default function ValidatePage() {
  return <ValidatorWebApp />;
}
