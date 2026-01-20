/**
 * 최초기록 검색 관련 타입 정의
 */

import type { LiteratureItem as BaseLiteratureItem, LiteratureSource } from '@/app/services/first-record/literature';

// 서비스 레이어 타입 re-export (중복 방지)
export type {
  LiteratureSource,
  LiteratureItem as ServiceLiteratureItem,
  SearchOptions,
  CollectorOptions,
  SourceError,
  SourceProgress,
  SearchProgress,
} from '@/app/services/first-record/literature';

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
  includeKoreaKeyword: boolean;
}

// 기본 검색 옵션
export const DEFAULT_SEARCH_OPTIONS: FirstRecordSearchOptions = {
  customKeywords: '',
  yearFrom: '',
  yearTo: '',
  includeKoreaKeyword: true,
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

// UI용 문헌 아이템 (서비스 타입 확장 - 번역 필드 추가)
export interface LiteratureItem extends BaseLiteratureItem {
  titleEng?: string;    // 영문 제목 (번역용)
  abstractEng?: string; // 영문 초록 (번역용)
}

// 문헌 검색 API 응답
export interface LiteratureApiResponse {
  success: boolean;
  sessionId: string; // 진행 상황 추적용
  totalFound: number;
  items: LiteratureItem[];
  sources: Record<LiteratureSource, number>;
  errors?: Array<{ source: LiteratureSource; error: string }>;
}

// LLM 분석 결과
export interface LiteratureAnalysisResult {
  isCandidate: boolean | null;
  confidence: number;
  hasKoreaKeyword: boolean;
  hasFirstRecordKeyword: boolean;
  detectedLocality?: string;
  relevantQuotes: string[];
  reasoning: string;
  processedAt: Date;
  modelUsed: string;
}

// 분석 결과가 포함된 문헌 아이템
export interface LiteratureItemWithAnalysis extends LiteratureItem {
  analysis?: LiteratureAnalysisResult;
}

// 배치 아이템 확장 (문헌 검색 결과 포함)
export interface BatchItemWithLiterature extends BatchItem {
  literature?: LiteratureItemWithAnalysis[];
  literatureStatus?: 'idle' | 'searching' | 'completed' | 'error';
  literatureError?: string;
  analysisStatus?: 'idle' | 'analyzing' | 'completed' | 'error';
  analysisError?: string;
}

// 분석 API 응답
export interface AnalyzeApiResponse {
  success: boolean;
  results: Array<LiteratureAnalysisResult & { itemId: string }>;
  summary: {
    total: number;
    analyzed: number;
    candidates: number;
    skipped: number;
  };
  recommendations?: Array<{
    title: string;
    reason: string;
    url?: string;
  }>;
  analysis?: string;
  error?: string;
  message?: string;
}
