/**
 * 문헌 수집 타입 정의 (validator 앱용 간소화 버전)
 */

// 실제 문헌 소스 (검색 가능한 외부 API)
export type LiteratureSource = 'openalex' | 'gbif' | 'obis' | 'nanet' | 'pubmed';

// 내부 에러 소스 (validator 자체 검증 에러용)
export type InternalErrorSource = 'validator';

// 에러에서 사용할 수 있는 모든 소스
export type ErrorSource = LiteratureSource | InternalErrorSource;

// 검색된 문헌 메타데이터
export interface LiteratureItem {
  id: string; // 고유 ID (source_원본ID)
  source: LiteratureSource;

  // 기본 정보
  title: string;
  authors: string[];
  year: number | null;
  journal?: string;
  abstract?: string; // OpenAlex만
  url: string;
  pdfUrl?: string; // OpenAlex만
  doi?: string;
  citedByCount?: number; // OpenAlex만
  searchedName: string; // 검색에 사용된 학명

  // GBIF/OBIS 전용 (표본 데이터)
  locality?: string;
  coordinates?: { lat: number; lng: number };
  basisOfRecord?: string;
  institutionCode?: string;
  catalogNumber?: string;
  eventDate?: string;
}

// 검색 옵션
export interface SearchOptions {
  yearFrom?: number;
  yearTo?: number;
  maxResults?: number;
  includeKoreaKeyword?: boolean; // Korea 키워드 포함 여부 (기본: true)
  keywords?: string[]; // 추가 검색 키워드
  keywordOperator?: 'AND' | 'OR'; // 키워드 연산자 (기본: OR)
  excludeKeywords?: string[]; // 제외할 키워드
}

// 문헌 수집 클라이언트 인터페이스
export interface ILiteratureClient {
  readonly source: LiteratureSource;

  // 문헌 검색
  search(query: string, options?: SearchOptions): Promise<LiteratureItem[]>;
}

// Collector 옵션
export interface CollectorOptions extends SearchOptions {
  sources?: LiteratureSource[]; // 검색할 소스 (기본: 모두)
  maxResultsPerSource?: number; // 소스별 최대 결과 수 (기본: 10)
}

// 소스별 에러 (validator 내부 에러 포함)
export interface SourceError {
  source: ErrorSource;
  error: string;
}

// 소스별 진행 상태
export interface SourceProgress {
  status: 'pending' | 'searching' | 'completed' | 'error';
  resultCount: number;
  elapsed: number;
  error?: string;
}

// 전체 진행 상태
export interface SearchProgress {
  sessionId: string;
  sources: Record<string, SourceProgress>;
  totalResults: number;
  completedSources: number;
  totalSources: number;
  isComplete: boolean;
}
