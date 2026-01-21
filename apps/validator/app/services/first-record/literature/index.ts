/**
 * 문헌 수집 모듈 (validator 앱용)
 */

// 타입 export
export * from './types';

// 키워드 필터 유틸 export
export {
  applyKeywordFilters,
  normalizeKeywords,
  openAlexTextExtractor,
  specimenTextExtractor,
  type KeywordFilterOptions,
  type TextExtractor,
} from './keyword-filter';

// 클라이언트 export
export { OpenAlexClient } from './clients/openalex';
export { GBIFClient } from './clients/gbif';
export { OBISClient } from './clients/obis';
export { NanetAdapter, isNanetAvailable } from './clients/nanet-adapter';
export { PubMedAdapter, isPubMedAvailable } from './clients/pubmed-adapter';

// 통합 수집기 export
export { searchLiterature, getAvailableSources } from './collector';
