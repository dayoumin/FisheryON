/**
 * 연구동향 서비스 타입 정의
 */

// 동향 아이템 타입
export type TrendType = 'paper' | 'preprint' | 'dataset' | 'news';

// 동향 소스
export type TrendSource =
  | 'OpenAlex'
  | 'NANET'
  | 'PubMed'
  | 'GBIF'
  | 'OBIS'
  | 'ArXiv'
  | 'Google Scholar'
  | 'RISS'
  | 'NDSL'
  | 'Multiple' // 다중 소스 통합
  | 'Custom';

// 동향 아이템
export interface TrendItem {
  id: string;
  type: TrendType;
  source: TrendSource;

  // 기본 정보
  title: string;
  description?: string;
  abstract?: string;
  url: string;
  doi?: string;

  // 저자
  authors: string[];

  // 출판 정보
  journal?: string;
  publisher?: string;
  publicationDate?: string;
  publicationYear?: number;

  // 메트릭
  citationCount?: number;

  // 키워드 매칭
  matchedKeywords: string[]; // 어떤 키워드와 매칭되었는지

  // 메타데이터
  metadata?: Record<string, unknown>;

  // 시스템
  collectedAt: string;
  createdAt: string;
}

// OpenAlex 특화 타입
export interface OpenAlexWork {
  id: string;
  doi: string | null;
  title: string;
  display_name: string;
  publication_year: number;
  publication_date: string;
  type: string;
  cited_by_count: number;
  is_retracted: boolean;
  is_paratext: boolean;
  primary_location: {
    source: {
      id: string;
      display_name: string;
      issn_l: string | null;
      type: string;
    } | null;
  } | null;
  authorships: Array<{
    author_position: string;
    author: {
      id: string;
      display_name: string;
    };
  }>;
  abstract_inverted_index: Record<string, number[]> | null;
  concepts: Array<{
    id: string;
    display_name: string;
    score: number;
  }>;
}

export interface OpenAlexResponse {
  meta: {
    count: number;
    db_response_time_ms: number;
    page: number;
    per_page: number;
  };
  results: OpenAlexWork[];
}

// 키워드 설정
export interface KeywordSetting {
  id: string;
  keyword: string;
  scope: 'organization' | 'user'; // 관리자 vs 개인
  ownerId: string; // organization_id or user_id
  createdAt: string;
}

// 주간 브리핑
export interface WeeklyBrief {
  week: string; // '2026-W03'
  startDate: string;
  endDate: string;

  // AI 생성 요약
  summary: string;

  // 하이라이트
  highlights: TrendItem[];

  // 키워드별 동향
  byKeyword: {
    keyword: string;
    scope: 'organization' | 'user';
    trends: TrendItem[];
    count: number;
  }[];

  // 통계
  stats: {
    totalPapers: number;
    totalCitations: number;
    topJournals: string[];
    topAuthors: string[];
  };

  createdAt: string;
}

// 수집 요청
export interface CollectRequest {
  keywords?: string[];
  sources?: TrendSource[];
  fromDate?: string;
  toDate?: string;
  limit?: number;
}

// 수집 결과
export interface CollectResult {
  keyword: string;
  source: TrendSource;
  trends: TrendItem[];
  count: number;
  error?: string;
}
