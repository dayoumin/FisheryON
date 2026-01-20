/**
 * 최초기록 시스템 설정
 */

import type { LiteratureSource } from '@/app/services/first-record/literature';

/**
 * Korea 관련 키워드 (문헌 필터링용)
 * - OpenAlex 텍스트 필터링에 사용
 * - 역사적 표기 포함
 */
export const KOREA_FILTER_KEYWORDS = [
  // 영문 표기
  'korea',
  'korean',
  'korean waters',
  'korean peninsula',
  'south korea',
  // 해역
  'east sea',
  'yellow sea',
  'korea strait',
  // 주요 지역 (영문)
  'jeju',
  'busan',
  'incheon',
  'dokdo',
  'ulleungdo',
  // 한글 표기
  '한국',
  '동해',
  '서해',
  '남해',
  '제주',
  '부산',
  // 역사적 표기
  'corea',
  'chosen',
  'tyosen',
  '조선',
  '朝鮮',
] as const;

export const FIRST_RECORD_CONFIG = {
  /**
   * 문헌 검색 기본 설정
   */
  literature: {
    // 소스별 최대 결과 수
    maxResultsPerSource: 20,

    // 기본 검색 소스
    defaultSources: ['openalex', 'gbif', 'obis'] as LiteratureSource[],

    // 한국 키워드 기본 포함 여부
    includeKoreaKeywordByDefault: true,

    // API 요청 타임아웃 (ms)
    requestTimeout: 30000,

    // 검색 결과 최소 표시 수 (이보다 적으면 경고)
    minResultsWarningThreshold: 5,
  },

  /**
   * AI 분석 설정
   */
  analysis: {
    // 최소 선택 문헌 수
    minSelectedLiterature: 1,

    // 최대 선택 문헌 수 (API 제한)
    maxSelectedLiterature: 50,

    // 신뢰도 임계값 (이보다 높으면 최초기록 후보)
    confidenceThreshold: 0.7,
  },

  /**
   * UI 설정
   */
  ui: {
    // 검색 결과 페이지당 표시 수
    resultsPerPage: 20,

    // 로딩 상태 최소 표시 시간 (ms) - UX 개선
    minLoadingTime: 500,
  },

  /**
   * 데이터베이스 표시명
   */
  databaseLabels: {
    openalex: 'OpenAlex',
    gbif: 'GBIF',
    obis: 'OBIS',
  } as Record<LiteratureSource, string>,
} as const;

/**
 * 환경 변수 (필요시 .env에서 override)
 */
export const ENV = {
  // API 베이스 URL (개발/프로덕션)
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || '',
} as const;
