import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
  
  // Edge 환경에서는 낮은 샘플링 레이트 사용
  tracesSampleRate: 0.1,
  
  // 디버그 모드
  debug: false,
  
  // 환경 설정
  environment: process.env.NODE_ENV,
});