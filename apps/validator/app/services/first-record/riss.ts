/**
 * RISS API 클라이언트
 *
 * 한국교육학술정보원(KERIS) 제공
 * API Key 필요: https://www.riss.kr/
 * 학위논문 + 학술지 + 단행본
 */

import { fetchWithRetry } from './utils';

// RISS API 응답 타입
interface RissApiResponse {
  response: {
    header: {
      resultCode: string;
      resultMsg: string;
    };
    body: {
      numOfRows: number;
      pageNo: number;
      totalCount: number;
      items?: {
        item: RissItem | RissItem[];
      };
    };
  };
}

// RISS 논문 아이템
interface RissItem {
  // 기본 정보
  articleId?: string;
  titleInfo?: string;
  titleEng?: string;

  // 저자
  authorInfo?: string;

  // 학술지 정보
  pubInfo?: string;        // 저널/학회
  pubDate?: string;        // 발행일
  pubYear?: string;        // 발행년도
  volNum?: string;         // 권호
  pages?: string;          // 페이지

  // 초록
  abstractInfo?: string;
  abstractEng?: string;

  // 분류
  docType?: string;        // 문헌유형 (article, thesis 등)
  category?: string;       // 분류

  // 링크
  url?: string;
  controlNo?: string;

  // 키워드
  keywordInfo?: string;
}

// 간소화된 논문 정보
export interface LiteratureItem {
  id: string;
  source: 'riss';
  title: string;
  titleEng?: string;
  authors: string[];
  year: number | null;
  journal?: string;
  volume?: string;
  pages?: string;
  abstract?: string;
  abstractEng?: string;
  url: string;
  docType?: string;
  keywords?: string[];
  searchedName: string;
}

// RISS API 설정
const RISS_API_BASE = 'http://openapi.riss.kr/openapi/search';

/**
 * RISS에서 논문 검색
 */
export async function searchRiss(
  query: string,
  options: {
    apiKey: string;
    yearFrom?: number;
    yearTo?: number;
    docType?: 'all' | 'article' | 'thesis' | 'book';
    maxResults?: number;
  }
): Promise<LiteratureItem[]> {
  const { apiKey, yearFrom, yearTo, docType = 'all', maxResults = 10 } = options;

  if (!apiKey) {
    console.warn('[RISS] API Key not provided, skipping search');
    return [];
  }

  // URL 파라미터 구성
  const params = new URLSearchParams({
    serviceKey: apiKey,
    query: query,
    searchType: 'all',      // 전체 필드 검색
    displayCount: maxResults.toString(),
    startCount: '0',
    sortType: 'YEAR_ASC',   // 연도 오름차순 (최초기록 찾기)
    outputStyle: 'json',
  });

  // 연도 필터
  if (yearFrom) {
    params.append('pubYearFrom', yearFrom.toString());
  }
  if (yearTo) {
    params.append('pubYearTo', yearTo.toString());
  }

  // 문헌 유형
  const searchPath = docType === 'thesis' ? 'thesisSearch' :
                     docType === 'article' ? 'articleSearch' :
                     docType === 'book' ? 'bookSearch' :
                     'search';

  const url = `${RISS_API_BASE}/${searchPath}?${params.toString()}`;

  try {
    const response = await fetchWithRetry(url, {
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('요청이 너무 많습니다. 잠시 후 다시 시도해주세요.');
      }
      throw new Error(`RISS API error: ${response.status}`);
    }

    const data: RissApiResponse = await response.json();

    if (data.response.header.resultCode !== '00') {
      throw new Error(`RISS API error: ${data.response.header.resultMsg}`);
    }

    const items = data.response.body.items?.item;
    if (!items) {
      return [];
    }

    // 단일 결과인 경우 배열로 변환
    const itemArray = Array.isArray(items) ? items : [items];

    return itemArray.map(item => ({
      id: item.articleId || item.controlNo || `riss-${Date.now()}-${Math.random()}`,
      source: 'riss' as const,
      title: item.titleInfo || '',
      titleEng: item.titleEng,
      authors: item.authorInfo ? item.authorInfo.split(/[,;]/).map(a => a.trim()) : [],
      year: item.pubYear ? parseInt(item.pubYear) : null,
      journal: item.pubInfo,
      volume: item.volNum,
      pages: item.pages,
      abstract: item.abstractInfo,
      abstractEng: item.abstractEng,
      url: item.url || `https://www.riss.kr/link?id=${item.controlNo || item.articleId}`,
      docType: item.docType,
      keywords: item.keywordInfo ? item.keywordInfo.split(/[,;]/).map(k => k.trim()) : undefined,
      searchedName: query,
    }));
  } catch (error) {
    console.error('[RISS] Search error:', error);
    throw error;
  }
}

/**
 * 여러 학명(이명 포함)으로 검색
 */
export async function searchRissBySynonyms(
  synonyms: string[],
  options: {
    apiKey: string;
    yearFrom?: number;
    yearTo?: number;
    docType?: 'all' | 'article' | 'thesis' | 'book';
    maxResultsPerSynonym?: number;
  }
): Promise<LiteratureItem[]> {
  const { maxResultsPerSynonym = 5, ...searchOptions } = options;
  const allResults: LiteratureItem[] = [];
  const seenIds = new Set<string>();

  for (const synonym of synonyms) {
    try {
      const results = await searchRiss(synonym, {
        ...searchOptions,
        maxResults: maxResultsPerSynonym,
      });

      for (const item of results) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          allResults.push(item);
        }
      }

      // Rate limit 준수
      await new Promise(r => setTimeout(r, 200));
    } catch (error) {
      console.error(`[RISS] Error searching "${synonym}":`, error);
    }
  }

  // 연도순 정렬 (오래된 것 먼저)
  allResults.sort((a, b) => (a.year || 9999) - (b.year || 9999));

  return allResults;
}

/**
 * RISS API Key 유효성 확인
 */
export async function validateRissApiKey(apiKey: string): Promise<boolean> {
  if (!apiKey) return false;

  try {
    const params = new URLSearchParams({
      serviceKey: apiKey,
      query: 'test',
      displayCount: '1',
      outputStyle: 'json',
    });

    const response = await fetch(`${RISS_API_BASE}/search?${params.toString()}`);
    const data: RissApiResponse = await response.json();

    return data.response.header.resultCode === '00';
  } catch {
    return false;
  }
}
