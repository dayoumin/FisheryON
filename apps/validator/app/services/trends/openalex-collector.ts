/**
 * OpenAlex 논문 수집 서비스
 *
 * 참고: https://docs.openalex.org/api-entities/works/search-works
 */

import type {
  OpenAlexWork,
  OpenAlexResponse,
  TrendItem,
  CollectRequest,
  CollectResult,
} from '@/app/types/trends';
import { OPENALEX_API } from '@/app/config/external-apis';

/**
 * Abstract inverted index를 일반 텍스트로 변환
 */
function invertedIndexToText(
  invertedIndex: Record<string, number[]> | null
): string {
  if (!invertedIndex) return '';

  const words: [string, number][] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words.push([word, pos]);
    }
  }

  words.sort((a, b) => a[1] - b[1]);
  return words.map(([word]) => word).join(' ');
}

/**
 * OpenAlex Work를 TrendItem으로 변환
 */
function convertToTrendItem(work: OpenAlexWork, keyword: string): TrendItem {
  const authors = work.authorships
    .slice(0, 10)
    .map((a) => a.author.display_name);

  const abstract = invertedIndexToText(work.abstract_inverted_index);

  // Type 매핑
  let type: TrendItem['type'] = 'paper';
  if (work.type === 'preprint') {
    type = 'preprint';
  } else if (work.type === 'dataset') {
    type = 'dataset';
  }

  return {
    id: work.id,
    type,
    source: 'OpenAlex',
    title: work.display_name,
    description: abstract ? abstract.substring(0, 300) + '...' : undefined,
    abstract,
    url: work.id, // OpenAlex URL
    doi: work.doi || undefined,
    authors,
    journal: work.primary_location?.source?.display_name,
    publicationDate: work.publication_date,
    publicationYear: work.publication_year,
    citationCount: work.cited_by_count,
    matchedKeywords: [keyword],
    metadata: {
      isRetracted: work.is_retracted,
      isParatext: work.is_paratext,
      concepts: work.concepts.slice(0, 5),
    },
    collectedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
}

/**
 * OpenAlex에서 논문 검색
 */
async function searchOpenAlex(
  keyword: string,
  options: {
    fromDate?: string;
    toDate?: string;
    limit?: number;
  } = {}
): Promise<OpenAlexResponse> {
  const { fromDate, limit = 25 } = options;

  const baseUrl = `${OPENALEX_API.BASE_URL}/works`;

  // 필터 구성
  const filters: string[] = [];

  if (fromDate) {
    filters.push(`from_publication_date:${fromDate}`);
  }

  const filterParam =
    filters.length > 0 ? `&filter=${filters.join(',')}` : '';

  // URL 구성
  const url = `${baseUrl}?search=${encodeURIComponent(keyword)}&per-page=${Math.min(limit, 200)}&sort=publication_date:desc${filterParam}`;

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'FisheryON/1.0 (https://github.com/fishery-on)',
    },
  });

  if (!response.ok) {
    throw new Error(
      `OpenAlex API error: ${response.status} ${response.statusText}`
    );
  }

  return response.json() as Promise<OpenAlexResponse>;
}

/**
 * 키워드로 최신 논문 수집
 */
export async function collectFromOpenAlex(
  keyword: string,
  options: CollectRequest = {}
): Promise<CollectResult> {
  try {
    const { fromDate, limit = 25 } = options;

    const data = await searchOpenAlex(keyword, { fromDate, limit });

    const trends = data.results.map((work) =>
      convertToTrendItem(work, keyword)
    );

    return {
      keyword,
      source: 'OpenAlex',
      trends,
      count: data.meta.count,
    };
  } catch (error) {
    return {
      keyword,
      source: 'OpenAlex',
      trends: [],
      count: 0,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * 여러 키워드 일괄 수집
 */
export async function collectBatch(
  keywords: string[],
  options: CollectRequest = {}
): Promise<CollectResult[]> {
  const results: CollectResult[] = [];

  for (const keyword of keywords) {
    const result = await collectFromOpenAlex(keyword, options);
    results.push(result);

    // Rate limiting (1초 대기)
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  return results;
}
