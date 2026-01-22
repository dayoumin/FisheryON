/**
 * OpenAlex API 클라이언트
 *
 * 무료 API (API Key 불필요)
 * Rate limit: 10 req/sec, 100K/day
 * 문서: https://docs.openalex.org/
 */

import { fetchWithRetry } from '../../utils';
import type { ILiteratureClient, LiteratureItem, SearchOptions } from '../types';
import { applyKeywordFilters, openAlexTextExtractor } from '../keyword-filter';
import { OPENALEX_API } from '@/app/config/external-apis';

// OpenAlex 논문 타입
export interface OpenAlexWork {
  id: string;
  doi?: string;
  title: string;
  display_name: string;
  publication_year: number | null;
  publication_date?: string;
  type: string;

  // 저자 정보
  authorships: Array<{
    author: {
      id: string;
      display_name: string;
    };
    institutions: Array<{
      display_name: string;
      country_code?: string;
    }>;
  }>;

  // 출처 정보
  primary_location?: {
    source?: {
      display_name: string;
      issn_l?: string;
      type: string;
    };
    pdf_url?: string;
    landing_page_url?: string;
  };

  // 초록 (inverted index 형태)
  abstract_inverted_index?: Record<string, number[]>;

  // 인용 정보
  cited_by_count: number;

  // 키워드/개념
  concepts: Array<{
    display_name: string;
    level: number;
    score: number;
  }>;
}

// 검색 결과 타입
export interface OpenAlexSearchResult {
  meta: {
    count: number;
    page: number;
    per_page: number;
  };
  results: OpenAlexWork[];
}

/**
 * Inverted index를 일반 텍스트로 변환
 */
function invertedIndexToText(invertedIndex: Record<string, number[]> | undefined): string | undefined {
  if (!invertedIndex) return undefined;

  const words: Array<{ word: string; position: number }> = [];

  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const position of positions) {
      words.push({ word, position });
    }
  }

  words.sort((a, b) => a.position - b.position);
  return words.map(w => w.word).join(' ');
}

/**
 * OpenAlex 클라이언트
 */
export class OpenAlexClient implements ILiteratureClient {
  readonly source = 'openalex' as const;

  /**
   * 학명으로 논문 검색
   */
  async search(query: string, options: SearchOptions = {}): Promise<LiteratureItem[]> {
    const {
      yearFrom,
      yearTo,
      includeKoreaKeyword = true,
      maxResults = 10,
      keywords = [],
      keywordOperator = 'OR',
      excludeKeywords = [],
    } = options;

    // 검색 쿼리 구성 (학명만)
    const searchQuery = `"${query}"`;

    // 키워드 필터를 위해 더 많은 결과 요청 (후처리 필터링)
    // - Korea 키워드: 2배 (약 50% 필터링 예상)
    // - 사용자 키워드: 3배 (추가 필터링)
    // - 최대 100개로 제한 (API 부하 고려)
    const hasKoreaFilter = includeKoreaKeyword;
    const hasUserFilter = keywords.length > 0 || excludeKeywords.length > 0;
    let multiplier = 1;
    if (hasKoreaFilter) multiplier *= 2;
    if (hasUserFilter) multiplier *= 1.5;
    const requestCount = Math.min(Math.ceil(maxResults * multiplier), 100);

    // URL 파라미터 구성
    const params = new URLSearchParams({
      search: searchQuery,
      per_page: requestCount.toString(),
      sort: 'publication_year:asc', // 오래된 것부터 (최초기록 찾기)
    });

    // 필터 구성
    const filters: string[] = [];

    // 연도 필터
    if (yearFrom || yearTo) {
      const from = yearFrom || 1800;
      const to = yearTo || new Date().getFullYear();
      filters.push(`publication_year:${from}-${to}`);
    }

    // 필터 적용
    if (filters.length > 0) {
      params.append('filter', filters.join(','));
    }

    const url = `${OPENALEX_API.BASE_URL}/works?${params.toString()}`;

    try {
      const response = await fetchWithRetry(url, {
        headers: {
          'Accept': 'application/json',
          // polite pool을 위한 이메일 (선택적이지만 권장)
          'User-Agent': 'fisheryON/1.0 (mailto:contact@fisheryON.com)',
        },
      });

      if (!response.ok) {
        throw new Error(`OpenAlex API error: ${response.status}`);
      }

      const data: OpenAlexSearchResult = await response.json();

      let results = data.results.map(work => this.convertToLiteratureItem(work, query));

      // 키워드 필터 적용 (공통 유틸 사용)
      results = applyKeywordFilters(
        results,
        { includeKoreaKeyword, keywords, keywordOperator, excludeKeywords },
        openAlexTextExtractor
      );

      // 결과 수 제한
      return results.slice(0, maxResults);
    } catch (error) {
      console.error('[OpenAlex] Search error:', error);
      throw error;
    }
  }

  /**
   * OpenAlex Work를 LiteratureItem으로 변환
   */
  private convertToLiteratureItem(work: OpenAlexWork, searchedName: string): LiteratureItem {
    return {
      id: `openalex_${work.id.split('/').pop()}`,
      source: 'openalex',
      title: work.display_name || work.title,
      authors: work.authorships.map(a => a.author.display_name),
      year: work.publication_year,
      journal: work.primary_location?.source?.display_name,
      doi: work.doi?.replace('https://doi.org/', ''),
      abstract: invertedIndexToText(work.abstract_inverted_index),
      url: work.primary_location?.landing_page_url || work.id,
      pdfUrl: work.primary_location?.pdf_url,
      citedByCount: work.cited_by_count,
      searchedName,
    };
  }
}
