/**
 * 국회도서관 국가학술정보 OpenAPI 클라이언트
 *
 * 한국 학술논문 무료 검색 - 국회도서관 제공
 *
 * 신청: https://www.data.go.kr/data/15040835/openapi.do
 * 문의: 국회도서관 데이터융합분석과 (02-6788-4477)
 *
 * 환경변수:
 * - NANET_API_KEY: API 인증키 (공공데이터포털에서 발급)
 * - OPENALEX_EMAIL: (선택) OpenAlex polite pool 사용
 */

import { OPENALEX_API } from '@/app/config/external-apis';

export interface NanetSearchOptions {
  yearFrom?: number;
  yearTo?: number;
  maxResults?: number;
  enrichWithOpenAlex?: boolean; // DOI로 OpenAlex 보완 (인용, PDF)
}

export interface NanetArticle {
  id: string;
  lodID: string;
  divFlag: string;
  title: string;
  authors?: string[];
  year?: number | null;
  journal?: string;
  publisher?: string;
  abstract?: string;
  keywords?: string[];
  url?: string;
  doi?: string;
  pdfUrl?: string;

  // OpenAlex 보완 정보
  citationCount?: number;
  openAccessUrl?: string;

  // 외부 검색 링크 (직접 접근 불가한 경우)
  externalSearchLinks?: {
    nanetDetail: string;
    googleScholar: string;
    scienceDirect?: string;
    doiUrl?: string;
  };
}

interface OpenAlexEnrichment {
  doi?: string;
  abstract?: string;
  citationCount: number;
  openAccessUrl?: string;
  pdfUrl?: string;
}

// NANET API 응답 타입
interface NanetApiAuthor {
  name?: string;
}

interface NanetApiJournal {
  title?: string;
}

interface NanetApiSearchItem {
  lodID: string;
  divFlag: string;
  title: string;
  authorList?: NanetApiAuthor[];
  pubYear?: string;
  journal?: NanetApiJournal;
  publisher?: string;
}

interface NanetApiDetailResponse {
  abst?: string;
  keyword?: string;
  doi?: string;
  docUrl?: string;
}

/**
 * 국회도서관 API 클라이언트
 *
 * @example
 * ```typescript
 * const client = new NanetClient();
 *
 * // 기본 검색
 * const results = await client.search('넙치', {
 *   yearFrom: 2020,
 *   maxResults: 20
 * });
 *
 * // OpenAlex 보완 (인용, PDF)
 * const enriched = await client.search('aquaculture', {
 *   yearFrom: 2020,
 *   enrichWithOpenAlex: true
 * });
 * ```
 */
export class NanetClient {
  readonly source = 'nanet' as const;
  private readonly apiKey: string;
  private readonly searchUrl = 'http://losi-api.nanet.go.kr/searchTotal';
  private readonly detailUrl = 'http://losi-api.nanet.go.kr/searchView';
  private lastRequestTime = 0;
  private readonly apiDelay = 500; // ms

  constructor() {
    this.apiKey = process.env.NANET_API_KEY || '';
  }

  /**
   * 학명/키워드로 논문 검색
   */
  async search(
    query: string,
    options?: NanetSearchOptions
  ): Promise<NanetArticle[]> {
    if (!this.apiKey) {
      console.warn(
        '[NANET] API key not configured. Set NANET_API_KEY environment variable.'
      );
      console.warn('[NANET] Apply at: https://www.data.go.kr/data/15040835/openapi.do');
      return [];
    }

    await this.rateLimit();

    const limit = Math.min(options?.maxResults || 20, 100);

    const params: Record<string, string> = {
      authKey: this.apiKey,
      searchTerm: query,
      searchRange: 'ARTICLE', // 학술기사만
      pageNo: '1',
      printRowCnt: limit.toString(),
    };

    if (options?.yearFrom) {
      params.startYear = options.yearFrom.toString();
      params.endYear = (options?.yearTo || new Date().getFullYear()).toString();
    }

    const body = new URLSearchParams(params);

    console.log(`[NANET] Searching: ${query}`);

    try {
      const response = await fetch(this.searchUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'Accept': 'application/json',
        },
        body: body.toString(),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error(`[NANET] API error: ${response.status} - ${error}`);
        return [];
      }

      const data = await response.json();
      const searchList = data.result?.[0]?.searchList || [];

      console.log(`[NANET] Found ${searchList.length} results`);

      // 기본 정보 파싱
      const articles: NanetArticle[] = (searchList as NanetApiSearchItem[]).map((item) => ({
        id: item.lodID,
        lodID: item.lodID,
        divFlag: item.divFlag,
        title: item.title,
        authors: item.authorList?.map((a) => a.name).filter((name): name is string => !!name) || [],
        year: item.pubYear ? parseInt(item.pubYear) : null,
        journal: item.journal?.title,
        publisher: item.publisher,
        url: `https://www.nanet.go.kr/usermain/search/searchView.do?lodID=${item.lodID}&divFlag=${item.divFlag}`,
        externalSearchLinks: this.generateExternalLinks(item),
      }));

      // OpenAlex 보완 (옵션)
      if (options?.enrichWithOpenAlex) {
        return await this.enrichWithDetails(articles, true);
      }

      return articles;
    } catch (error) {
      console.error('[NANET] Search error:', error);
      return [];
    }
  }

  /**
   * 상세 정보 및 OpenAlex 보완
   */
  private async enrichWithDetails(
    articles: NanetArticle[],
    useOpenAlex: boolean
  ): Promise<NanetArticle[]> {
    const enriched: NanetArticle[] = [];

    for (const article of articles) {
      await this.rateLimit();

      try {
        // 1. 국회도서관 상세 정보
        const detail = await this.fetchDetail(article.lodID, article.divFlag);

        // 2. OpenAlex 보완 (DOI 있는 경우)
        let openAlexData: OpenAlexEnrichment | null = null;
        if (useOpenAlex && detail?.doi) {
          openAlexData = await this.searchOpenAlex(detail.doi);
        }

        // 3. 병합
        enriched.push({
          ...article,
          abstract: detail?.abst || openAlexData?.abstract || undefined,
          keywords: detail?.keyword && typeof detail.keyword === 'string'
            ? detail.keyword.split(';').map((k: string) => k.trim())
            : undefined,
          doi: detail?.doi || openAlexData?.doi || undefined,
          pdfUrl: openAlexData?.pdfUrl || detail?.docUrl || undefined,
          citationCount: openAlexData?.citationCount,
          openAccessUrl: openAlexData?.openAccessUrl,
          externalSearchLinks: article.externalSearchLinks ? {
            ...article.externalSearchLinks,
            doiUrl: detail?.doi || openAlexData?.doi || undefined,
          } : undefined,
        });
      } catch (error) {
        console.error(`[NANET] Failed to enrich article ${article.lodID}:`, error);
        enriched.push(article); // 실패해도 기본 정보는 반환
      }
    }

    return enriched;
  }

  /**
   * 상세 정보 가져오기
   */
  private async fetchDetail(lodID: string, divFlag: string): Promise<NanetApiDetailResponse | null> {
    const body = new URLSearchParams({
      authKey: this.apiKey,
      lodID,
      divFlag,
    });

    const response = await fetch(this.detailUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Accept': 'application/json',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.result?.[0]?.searchView;
  }

  /**
   * OpenAlex DOI 검색
   */
  private async searchOpenAlex(doi: string): Promise<OpenAlexEnrichment | null> {
    try {
      const cleanDOI = doi.replace(/^https?:\/\/doi\.org\//, '');
      const url = `${OPENALEX_API.BASE_URL}/works/doi:${cleanDOI}`;

      const headers: Record<string, string> = {
        'User-Agent': 'FisheryON-Validator/1.0 (https://github.com/your-repo)',
      };

      const email = process.env.OPENALEX_EMAIL;
      if (email) {
        headers['User-Agent'] += ` mailto:${email}`;
      }

      const response = await fetch(url, { headers });

      if (!response.ok) {
        return null;
      }

      const work = await response.json();

      return {
        doi: work.doi,
        abstract: work.abstract_inverted_index
          ? this.reconstructAbstract(work.abstract_inverted_index)
          : undefined,
        citationCount: work.cited_by_count || 0,
        openAccessUrl: work.open_access?.oa_url,
        pdfUrl: work.best_oa_location?.pdf_url,
      };
    } catch (error) {
      console.error('[NANET] OpenAlex enrichment failed:', error);
      return null;
    }
  }

  /**
   * OpenAlex inverted index → 텍스트 초록
   */
  private reconstructAbstract(invertedIndex: Record<string, number[]>): string {
    const words: string[] = [];

    Object.entries(invertedIndex).forEach(([word, positions]) => {
      positions.forEach(pos => {
        words[pos] = word;
      });
    });

    return words.join(' ').substring(0, 500);
  }

  /**
   * 외부 검색 링크 생성
   */
  private generateExternalLinks(item: NanetApiSearchItem): NanetArticle['externalSearchLinks'] {
    const encodedTitle = encodeURIComponent(item.title);

    return {
      nanetDetail: `https://www.nanet.go.kr/usermain/search/searchView.do?lodID=${item.lodID}&divFlag=${item.divFlag}`,
      googleScholar: `https://scholar.google.com/scholar?q=${encodedTitle}`,
      scienceDirect: `https://www.sciencedirect.com/search?qs=${encodedTitle}`,
    };
  }

  /**
   * Rate limiting
   */
  private async rateLimit(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;

    if (elapsed < this.apiDelay) {
      await new Promise(resolve => setTimeout(resolve, this.apiDelay - elapsed));
    }

    this.lastRequestTime = Date.now();
  }
}

/**
 * 국회도서관 API 사용 가능 여부 확인
 */
export function isNanetAvailable(): boolean {
  return !!process.env.NANET_API_KEY;
}
