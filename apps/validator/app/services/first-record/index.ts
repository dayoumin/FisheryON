/**
 * 최초기록 검색 서비스
 */

export { extractSynonyms } from './worms';
export type { WormsSynonym, SynonymExtractionResult } from './worms';

export { generateSearchUrls, generateGoogleScholarUrl, generateKciUrl, KOREA_KEYWORDS } from './search';
export type { SearchUrl } from './search';

export { fetchWithRetry, delay, InputValidator } from './utils';
export type { ValidationResult } from './utils';

// 문헌 검색 클라이언트
export { searchOpenAlex, searchOpenAlexBySynonyms } from './openalex';
export type { LiteratureItem as OpenAlexLiteratureItem } from './openalex';

export { searchRiss, searchRissBySynonyms, validateRissApiKey } from './riss';
export type { LiteratureItem as RissLiteratureItem } from './riss';
