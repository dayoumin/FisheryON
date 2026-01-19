import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
  
  // 성능 모니터링
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  
  // 에러 필터링
  beforeSend(event) {
    // API 에러에 추가 컨텍스트 추가
    if (event.request?.url) {
      event.tags = {
        ...event.tags,
        api_endpoint: event.request.url,
      };
    }
    
    // LPSN 스크래핑 관련 에러는 특별히 태그 추가
    if (event.message?.includes("LPSN") || 
        event.request?.url?.includes("lpsn.dsmz.de")) {
      event.tags = {
        ...event.tags,
        error_source: "lpsn_scraping",
        api_type: "external"
      };
    }
    
    return event;
  },
  
  // 디버그 모드
  debug: process.env.NODE_ENV === "development",
  
  // 환경 설정
  environment: process.env.NODE_ENV,
});