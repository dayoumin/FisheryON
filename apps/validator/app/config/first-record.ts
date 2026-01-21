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
  'republic of korea',

  // 해역 (영문)
  'east sea',
  'sea of japan', // 동해의 일본식 명칭 (일본 문헌에서 한국 기록 찾기 위함)
  'yellow sea',
  'korea strait',
  'tsushima strait',
  'jeju strait',

  // 주요 지역 (영문)
  'jeju',
  'cheju',
  'busan',
  'pusan',
  'incheon',
  'ulsan',
  'pohang',
  'sokcho',
  'yeosu',
  'mokpo',
  'dokdo',
  'takeshima', // 독도의 일본식 명칭 (일본 문헌 검색용)
  'ulleungdo',
  'ullungdo',
  'dagelet',

  // 한글 표기
  '한국',
  '동해',
  '서해',
  '남해',
  '제주',
  '부산',
  '인천',
  '울산',
  '포항',
  '속초',
  '여수',
  '목포',
  '독도',
  '울릉도',

  // 역사적 표기 (영문)
  'corea',
  'chosen',
  'tyosen',
  'chosun',
  'daehan',
  'dai-han',

  // 역사적 표기 (한자/일본어)
  '조선',
  '朝鮮',
  '대한',
  '大韓',

  // 일본 문헌에서 사용하는 지역명
  'tsushima', // 대마도 (한국 해역 인접)
  'goto', // 고토열도 (한국 해역 인접)

  // 과거 지명 (구한말~일제강점기)
  'keijo', // 경성 (서울)
  'kyungsung',
  'fusan', // 부산의 일본식 표기
  'jinsen', // 인천의 일본식 표기
  'saishu', // 제주의 일본식 표기

  // 생물지리학적 표기
  'korean biogeographic region',
  'korean marine province',
  'temperate northwest pacific',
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
