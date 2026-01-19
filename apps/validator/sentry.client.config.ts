import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  
  // 성능 모니터링
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  
  // 에러 필터링
  beforeSend(event, hint) {
    // 개발 환경에서는 콘솔에도 출력
    if (process.env.NODE_ENV === "development") {
      console.error("Sentry Error:", hint.originalException || hint.syntheticException);
    }
    
    // LPSN 스크래핑 관련 에러는 특별히 태그 추가
    if (event.message?.includes("LPSN") || 
        (typeof event.extra?.url === 'string' && event.extra.url.includes("lpsn.dsmz.de"))) {
      event.tags = {
        ...event.tags,
        error_source: "lpsn_scraping"
      };
    }
    
    return event;
  },
  
  // 디버그 모드
  debug: process.env.NODE_ENV === "development",
  
  // 환경 설정
  environment: process.env.NODE_ENV,
  
  // 세션 추적
  autoSessionTracking: true,
  
  // 에러 무시 목록
  ignoreErrors: [
    // 브라우저 확장 프로그램 관련 에러
    "top.GLOBALS",
    // 취소된 요청
    "AbortError",
    "NetworkError",
    // 알려진 무해한 에러들
    "ResizeObserver loop limit exceeded",
    "ResizeObserver loop completed with undelivered notifications",
  ],
});