/**
 * 다중 소스 동향 수집기
 *
 * OpenAlex + NANET + PubMed에서 키워드별 최신 논문 수집
 * 기존 문헌 검색 시스템(searchLiterature) 재사용
 */

import { searchLiterature, getAvailableSources } from '@/app/services/first-record/literature';
import type { LiteratureItem } from '@/app/services/first-record/literature';
import type { TrendItem, TrendSource, CollectRequest, CollectResult } from '@/app/types/trends';

/**
 * LiteratureItem을 TrendItem으로 변환
 */
function convertToTrendItem(item: LiteratureItem, keyword: string): TrendItem {
  // Type 결정
  let type: TrendItem['type'] = 'paper';
  if (item.source === 'gbif' || item.source === 'obis') {
    type = 'dataset';
  }

  // Source 매핑
  const sourceMap: Record<string, TrendSource> = {
    openalex: 'OpenAlex',
    nanet: 'NANET',
    pubmed: 'PubMed',
    gbif: 'GBIF',
    obis: 'OBIS',
  };

  return {
    id: item.id,
    type,
    source: sourceMap[item.source] || 'Custom',
    title: item.title,
    description: item.abstract ? item.abstract.substring(0, 300) + '...' : undefined,
    abstract: item.abstract,
    url: item.url || item.doi || '',
    doi: item.doi,
    authors: item.authors || [],
    journal: item.journal,
    publicationDate: item.year ? `${item.year}-01-01` : undefined,
    publicationYear: item.year ?? undefined,
    citationCount: item.citedByCount,
    matchedKeywords: [keyword],
    metadata: {
      searchedName: item.searchedName,
    },
    collectedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
}

/**
 * 키워드로 다중 소스에서 논문 수집
 */
export async function collectFromMultipleSources(
  keyword: string,
  options: CollectRequest = {}
): Promise<CollectResult> {
  try {
    const { fromDate, limit = 25 } = options;

    // 연도 계산
    const currentYear = new Date().getFullYear();
    let yearFrom: number | undefined;

    if (fromDate) {
      const year = parseInt(fromDate.split('-')[0]);
      yearFrom = isNaN(year) ? undefined : year;
    }

    // 사용 가능한 소스 확인 (OpenAlex, NANET, PubMed만)
    const availableSources = getAvailableSources();
    const trendSources = availableSources.filter(s =>
      ['openalex', 'nanet', 'pubmed'].includes(s)
    );

    console.log(`[Trends] Collecting from sources: ${trendSources.join(', ')}`);

    // 문헌 검색 실행
    const { items, errors } = await searchLiterature(keyword, [], {
      sources: trendSources,
      yearFrom: yearFrom || currentYear - 1, // 기본: 최근 1년
      maxResultsPerSource: Math.ceil(limit / trendSources.length), // 소스당 균등 배분
      includeKoreaKeyword: false, // 동향은 Korea 필터 불필요
    });

    // LiteratureItem → TrendItem 변환
    const trends = items
      .slice(0, limit)
      .map(item => convertToTrendItem(item, keyword));

    // 에러 로깅
    if (errors.length > 0) {
      console.error(`[Trends] Errors for "${keyword}":`, errors);
    }

    return {
      keyword,
      source: 'Multiple', // 다중 소스
      trends,
      count: items.length,
    };
  } catch (error) {
    console.error(`[Trends] Collection error for "${keyword}":`, error);

    return {
      keyword,
      source: 'Multiple',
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
    console.log(`[Trends] Collecting: "${keyword}"`);
    const result = await collectFromMultipleSources(keyword, options);
    results.push(result);

    console.log(`[Trends] "${keyword}": ${result.trends.length} trends from ${result.source}`);

    // Rate limiting (500ms 대기 - 이미 각 소스에서 제한하므로 짧게)
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return results;
}
