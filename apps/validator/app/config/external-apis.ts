/**
 * 외부 API URL 중앙 관리
 *
 * 모든 외부 API 엔드포인트를 한 곳에서 관리합니다.
 * 내부 API 엔드포인트는 lib/api-config.ts 참조
 */

// =============================================================================
// 학명 검증 API
// =============================================================================

export const WORMS_API = {
  BASE_URL: 'https://www.marinespecies.org/rest',
  DOCS: 'https://www.marinespecies.org/rest/',
} as const;

export const COL_API = {
  BASE_URL: 'https://api.catalogueoflife.org',
  DATASET_ID: '3LR', // Catalogue of Life Checklist
  DOCS: 'https://api.catalogueoflife.org/docs',
} as const;

export const LPSN_API = {
  DOCS: 'https://api.lpsn.dsmz.de/',
} as const;

// =============================================================================
// 문헌/표본 데이터 API
// =============================================================================

export const OPENALEX_API = {
  BASE_URL: 'https://api.openalex.org',
  DOCS: 'https://docs.openalex.org/',
} as const;

export const GBIF_API = {
  BASE_URL: 'https://api.gbif.org/v1',
  DOCS: 'https://www.gbif.org/developer/summary',
} as const;

export const OBIS_API = {
  BASE_URL: 'https://api.obis.org/v3',
  DOCS: 'https://api.obis.org/',
} as const;

export const PUBMED_API = {
  BASE_URL: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
  DOCS: 'https://www.ncbi.nlm.nih.gov/books/NBK25501/',
} as const;

// =============================================================================
// 한국 문헌 API
// =============================================================================

export const NANET_API = {
  // 국회도서관 OpenAPI
  SIGNUP: 'https://www.data.go.kr/data/15040835/openapi.do',
} as const;

export const RISS_API = {
  BASE_URL: 'http://openapi.riss.kr/openapi/search',
  DOCS: 'https://www.riss.kr/search/Search.do',
} as const;

// =============================================================================
// AI/LLM API
// =============================================================================

export const OPENROUTER_API = {
  BASE_URL: 'https://openrouter.ai/api/v1',
  DOCS: 'https://openrouter.ai/docs',
} as const;

// =============================================================================
// 비활성화된 API (참고용)
// =============================================================================

export const DISABLED_APIS = {
  KCI: {
    BASE_URL: 'http://open.kci.go.kr/openapi/search',
    SIGNUP: 'https://www.data.go.kr/data/3049042/openapi.do',
  },
  SCIENCEON: {
    BASE_URL: 'https://apigateway.kisti.re.kr/openapicall.do',
  },
} as const;

// =============================================================================
// 헬퍼 함수
// =============================================================================

/**
 * WoRMS API URL 생성
 */
export function getWormsUrl(endpoint: string): string {
  return `${WORMS_API.BASE_URL}${endpoint}`;
}

/**
 * CoL API URL 생성
 */
export function getColUrl(path: string): string {
  return `${COL_API.BASE_URL}/dataset/${COL_API.DATASET_ID}${path}`;
}

/**
 * OpenAlex API URL 생성
 */
export function getOpenAlexUrl(endpoint: string): string {
  return `${OPENALEX_API.BASE_URL}${endpoint}`;
}

/**
 * GBIF API URL 생성
 */
export function getGbifUrl(endpoint: string): string {
  return `${GBIF_API.BASE_URL}${endpoint}`;
}

/**
 * OBIS API URL 생성
 */
export function getObisUrl(endpoint: string): string {
  return `${OBIS_API.BASE_URL}${endpoint}`;
}

/**
 * PubMed API URL 생성
 */
export function getPubmedUrl(endpoint: string): string {
  return `${PUBMED_API.BASE_URL}${endpoint}`;
}
