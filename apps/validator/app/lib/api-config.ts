// API 설정을 위한 유틸리티 함수

const PRODUCTION_API_URL = 'https://species-checker.vercel.app';

export function getApiEndpoint(endpoint: string): string {
  // 서버 사이드 렌더링 중이면 기본 경로 반환
  if (typeof window === 'undefined') {
    return endpoint;
  }

  // Tauri 환경 확인
  const isTauri = '__TAURI__' in window;

  // Tauri 데스크탑 앱에서는 Vercel 프로덕션 서버 사용
  // (정적 빌드에는 API Routes가 포함되지 않으므로 외부 서버 호출)
  if (isTauri) {
    return `${PRODUCTION_API_URL}${endpoint}`;
  }

  // 일반 웹 환경이면 상대 경로 사용
  return endpoint;
}

// API 엔드포인트 정의 (중앙 관리)
export const API_ENDPOINTS = {
  CHECK_DB_STATUS: '/api/check-database-status',
  VALIDATE_NAMES: '/api/validate-names',
  PARSE_FILE: '/api/parse',
  VALIDATE_NAMES_FILE: '/api/validate-names-file',
  DOWNLOAD_EXCEL: '/api/download-excel',
  ENTERPRISE_NETWORK_DIAGNOSIS: '/api/enterprise-network-diagnosis',
} as const;

// 하위 호환성을 위한 별칭 (deprecated - API_ENDPOINTS 사용 권장)
export const API_ROUTES = API_ENDPOINTS;