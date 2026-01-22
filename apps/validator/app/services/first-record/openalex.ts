/**
 * OpenAlex API 클라이언트
 *
 * 무료 API (API Key 불필요)
 * Rate limit: 10 req/sec, 100K/day
 * 문서: https://docs.openalex.org/
 */

import { fetchWithRetry } from './utils';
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

// 간소화된 논문 정보
export interface LiteratureItem {
  id: string;
  source: 'openalex';
  title: string;
  authors: string[];
  year: number | null;
  journal?: string;
  doi?: string;
  abstract?: string;
  url: string;
  pdfUrl?: string;
  citedByCount: number;
  searchedName: string;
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
 * OpenAlex에서 논문 검색
 */
export async function searchOpenAlex(
  query: string,
  options: {
    yearFrom?: number;
    yearTo?: number;
    includeKoreaKeyword?: boolean;
    maxResults?: number;
  } = {}
): Promise<LiteratureItem[]> {
  const { yearFrom, yearTo, includeKoreaKeyword = true, maxResults = 10 } = options;

  // 검색 쿼리 구성
  let searchQuery = `"${query}"`;
  if (includeKoreaKeyword) {
    searchQuery += ' Korea';
  }

  // URL 파라미터 구성
  const params = new URLSearchParams({
    search: searchQuery,
    per_page: maxResults.toString(),
    sort: 'publication_year:asc', // 오래된 것부터 (최초기록 찾기)
  });

  // 연도 필터
  if (yearFrom || yearTo) {
    const from = yearFrom || 1800;
    const to = yearTo || new Date().getFullYear();
    params.append('filter', `publication_year:${from}-${to}`);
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

    return data.results.map(work => ({
      id: work.id,
      source: 'openalex' as const,
      title: work.display_name || work.title,
      authors: work.authorships.map(a => a.author.display_name),
      year: work.publication_year,
      journal: work.primary_location?.source?.display_name,
      doi: work.doi?.replace('https://doi.org/', ''),
      abstract: invertedIndexToText(work.abstract_inverted_index),
      url: work.primary_location?.landing_page_url || work.id,
      pdfUrl: work.primary_location?.pdf_url,
      citedByCount: work.cited_by_count,
      searchedName: query,
    }));
  } catch (error) {
    console.error('[OpenAlex] Search error:', error);
    throw error;
  }
}

/**
 * 여러 학명(이명 포함)으로 검색
 */
export async function searchOpenAlexBySynonyms(
  synonyms: string[],
  options: {
    yearFrom?: number;
    yearTo?: number;
    includeKoreaKeyword?: boolean;
    maxResultsPerSynonym?: number;
  } = {}
): Promise<LiteratureItem[]> {
  const { maxResultsPerSynonym = 5, ...searchOptions } = options;
  const allResults: LiteratureItem[] = [];
  const seenIds = new Set<string>();

  for (const synonym of synonyms) {
    try {
      const results = await searchOpenAlex(synonym, {
        ...searchOptions,
        maxResults: maxResultsPerSynonym,
      });

      for (const item of results) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          allResults.push(item);
        }
      }

      // Rate limit 준수 (10 req/sec)
      await new Promise(r => setTimeout(r, 150));
    } catch (error) {
      console.error(`[OpenAlex] Error searching "${synonym}":`, error);
    }
  }

  // 연도순 정렬 (오래된 것 먼저)
  allResults.sort((a, b) => (a.year || 9999) - (b.year || 9999));

  return allResults;
}
