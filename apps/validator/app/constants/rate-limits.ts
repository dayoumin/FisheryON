// Rate Limiting 설정값
// 이 파일에서 한도를 변경하면 전체 시스템에 적용됩니다.

export const RATE_LIMIT_CONFIG = {
  // IP당 동시 요청 제한
  CONCURRENT_REQUESTS: 5,
  
  // 시간당 요청 제한
  HOURLY_LIMIT: 1000,
  
  // DB별 IP별 일일 요청 제한
  USER_DAILY_LIMIT_PER_DB: 1000,
  
  // DB별 일일 총 제한
  DB_DAILY_LIMITS: {
    WORMS: 10000,   // 외부 API (전체 사용자 합산)
    COL: 10000,     // 외부 API (전체 사용자 합산)
    LPSN: 20000     // Supabase: API 무제한, Egress 5GB/월 기준 ~33,333회/일 가능 (안전 마진 적용, 전체 사용자 합산)
  },
  
  // 사용자에게 표시할 메시지
  MESSAGES: {
    CONCURRENT: '동시에 처리할 수 있는 요청 수를 초과했습니다. 잠시 후 다시 시도해주세요.',
    HOURLY: '시간당 검색 한도를 초과했습니다.',
    USER_DB_DAILY: (db: string) => `${db} 데이터베이스 개인 일일 한도(1,000회)를 초과했습니다.`,
    DB_DAILY: (db: string, limit: number) => `⚠️ ${db} 데이터베이스 일일 제공량이 모두 소진되었습니다.\n\n오늘은 전체 사용자가 이미 ${limit.toLocaleString()}회를 모두 사용했습니다.\n내일 0시(한국시간)에 다시 이용 가능합니다.`
  }
};

// 사용자 가이드에 표시할 한도 정보
export const RATE_LIMIT_INFO = {
  concurrent: `동시 요청 ${RATE_LIMIT_CONFIG.CONCURRENT_REQUESTS}개`,
  hourly: `시간당 ${RATE_LIMIT_CONFIG.HOURLY_LIMIT.toLocaleString()}회`,
  userDailyPerDb: `DB별 개인 일일 ${RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB.toLocaleString()}회`,
  dbDaily: {
    worms: `WoRMS 일일 총 ${RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.WORMS.toLocaleString()}회`,
    col: `CoL 일일 총 ${RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.COL.toLocaleString()}회`,
    lpsn: `LPSN 일일 총 ${RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.LPSN.toLocaleString()}회`
  }
};