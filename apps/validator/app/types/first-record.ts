/**
 * 최초기록 검색 관련 타입 정의
 */

// WoRMS 이명 정보
export interface Synonym {
  name: string;
  author: string;
  year: number | null;
  status: string;
  aphiaId: number;
}

// 검색 URL 정보
export interface SearchUrl {
  name: string;
  scholar: string;
  kci: string;
}

// 배치 아이템 상태
export type BatchItemStatus = 'pending' | 'processing' | 'completed' | 'error';

// 학명 배치 아이템
export interface BatchItem {
  id: string;
  inputName: string;
  status: BatchItemStatus;
  // 결과 데이터
  acceptedName?: string;
  aphiaId?: number;
  synonymCount?: number;
  synonyms?: Synonym[];
  searchUrls?: SearchUrl[];
  error?: string;
}

// 검색 옵션
export interface FirstRecordSearchOptions {
  customKeywords: string;
  yearFrom: number | '';
  yearTo: number | '';
  includeKoreaKeywords: boolean;
}

// 기본 검색 옵션
export const DEFAULT_SEARCH_OPTIONS: FirstRecordSearchOptions = {
  customKeywords: '',
  yearFrom: '',
  yearTo: '',
  includeKoreaKeywords: true,
};

// API 응답 타입
export interface SearchApiResponse {
  success: boolean;
  acceptedName?: string;
  aphiaId?: number;
  synonyms?: Synonym[];
  searchUrls?: SearchUrl[];
  error?: string;
}

// 문헌 검색 결과 아이템
export interface LiteratureItem {
  id: string;
  source: 'openalex' | 'riss';
  title: string;
  titleEng?: string;
  authors: string[];
  year: number | null;
  journal?: string;
  abstract?: string;
  abstractEng?: string;
  url: string;
  pdfUrl?: string;
  doi?: string;
  citedByCount?: number;
  searchedName: string;
}

// 문헌 검색 API 응답
export interface LiteratureApiResponse {
  success: boolean;
  totalFound: number;
  items: LiteratureItem[];
  sources: {
    openalex: number;
    riss: number;
  };
  errors?: Array<{ source: string; error: string }>;
}

// 배치 아이템 확장 (문헌 검색 결과 포함)
export interface BatchItemWithLiterature extends BatchItem {
  literature?: LiteratureItem[];
  literatureStatus?: 'idle' | 'searching' | 'completed' | 'error';
  literatureError?: string;
}
