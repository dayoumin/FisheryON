export const MANUAL_INPUT_LIMIT = 30;
export const FILE_INPUT_LIMIT = 1000;
export const FILE_VALIDATION_BATCH_SIZE = 20;
export const FILE_VALIDATION_BATCH_DELAY = 2000;
export const MANUAL_VALIDATION_DELAY = 1000;

// 파일 검증 시 DB별/개수별 동적 지연 시간 (ms)
export const FILE_VALIDATION_DELAYS = {
  worms: {
    base: 1000,        // WoRMS 기본: 1초 (API 보호)
    small: 1000,       // 100개 이하
    medium: 1500,      // 500개 이하
    large: 2000,       // 500개 초과
  },
  lpsn: {
    base: 100,         // LPSN 기본: 100ms (Supabase - API 아님)
    small: 100,        // 100개 이하
    medium: 150,       // 500개 이하
    large: 200,        // 500개 초과
  },
  col: {
    base: 800,         // CoL 기본: 800ms (외부 API - api.catalogueoflife.org)
    small: 800,        // 100개 이하
    medium: 1200,      // 500개 이하
    large: 1500,       // 500개 초과
  },
  nibr: {
    base: 100,         // NIBR 기본: 100ms (Supabase - API 아님)
    small: 100,        // 100개 이하
    medium: 150,       // 500개 이하
    large: 200,        // 500개 초과
  },
  default: {
    base: 500,
    small: 500,
    medium: 1000,
    large: 1500,
  }
} as const;

// 파일 개수별 지연 시간 계산 함수
export function getFileValidationDelay(database: string, totalCount: number): number {
  const dbDelays = FILE_VALIDATION_DELAYS[database as keyof typeof FILE_VALIDATION_DELAYS]
    || FILE_VALIDATION_DELAYS.default;

  if (totalCount <= 100) {
    return dbDelays.small;
  } else if (totalCount <= 500) {
    return dbDelays.medium;
  } else {
    return dbDelays.large;
  }
}

// API 호출 설정
export const API_RATE_LIMIT = {
  MAX_REQUESTS_PER_MINUTE: 60,
  MAX_REQUESTS_PER_HOUR: 1000,
  DELAY_BETWEEN_BATCHES: 2000,
  MAX_CONCURRENT_REQUESTS: 5,
  BACKOFF_MULTIPLIER: 1.5,
}

export const API_ENDPOINTS = {
  CHECK_DB_STATUS: '/api/check-database-status',
  VALIDATE_NAMES: '/api/validate-names',
  PARSE_FILE: '/api/parse',
  VALIDATE_NAMES_FILE: '/api/validate-names-file',
  DOWNLOAD_EXCEL: '/api/download-excel',
  ENTERPRISE_NETWORK_DIAGNOSIS: '/api/enterprise-network-diagnosis',
};

// 기관 네트워크 기본 설정
export const ENTERPRISE_NETWORK_CONFIG = {
  REQUIRED_DOMAINS: [
    'www.marinespecies.org',
    'lpsn.dsmz.de',
    'httpbin.org'
  ],
  
  REQUIRED_PORTS: [443, 80],
  
  NETWORK_TIMEOUTS: {
    CONNECTION: 30000,
    READ: 30000,
    RETRY_DELAY: 2000,
    MAX_RETRIES: 3
  }
};