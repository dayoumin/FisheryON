/**
 * PubMed (NCBI) API 클라이언트
 *
 * 생물의학 논문 검색 - NCBI 제공
 * 수산/해양생물학 논문 포함
 *
 * 신청: https://www.ncbi.nlm.nih.gov/account/settings/#accountSettingsApiKeyManagement
 * 문서: https://www.ncbi.nlm.nih.gov/books/NBK25501/
 *
 * Rate Limit:
 * - API Key 없음: 3 req/sec
 * - API Key 있음: 10 req/sec
 * - 초과 시 HTTP 429 → 자동 retry with backoff
 *
 * 환경변수:
 * - PUBMED_API_KEY: (선택) API 키 - 없어도 동작하지만 느림
 */

import { PUBMED_API } from '@/app/config/external-apis';

export interface PubMedSearchOptions {
  yearFrom?: number;
  yearTo?: number;
  maxResults?: number;
}

export interface PubMedArticle {
  id: string;
  pmid: string;
  title: string;
  authors?: string[];
  year?: number | null;
  journal?: string;
  abstract?: string;
  keywords?: string[];
  doi?: string;
  pdfUrl?: string;
  url?: string;

  // PubMed 특화 정보
  pmcid?: string; // PubMed Central ID (무료 전문)
  isOpenAccess?: boolean;

  // 외부 검색 링크
  externalSearchLinks?: {
    pubmedDetail: string;
    pmcFullText?: string;
    googleScholar: string;
    doiUrl?: string;
  };
}

interface ESearchResponse {
  esearchresult: {
    idlist: string[];
    count: string;
  };
}

interface ESummaryResponse {
  result: {
    [pmid: string]: {
      uid: string;
      title: string;
      authors: Array<{ name: string }>;
      pubdate: string;
      fulljournalname: string;
      elocationid?: string;
      articleids?: Array<{ idtype: string; value: string }>;
    };
  };
}

// EFetch XML 응답 구조는 동적이므로 Record<string, unknown> 사용
// PubMed EFetch XML 응답은 복잡한 중첩 구조를 가지며, 필드가 선택적
type EFetchResponse = Record<string, unknown>;

/**
 * PubMed API 클라이언트
 *
 * @example
 * ```typescript
 * const client = new PubMedClient();
 *
 * // 학명으로 검색
 * const results = await client.search('Sebastes schlegelii', {
 *   yearFrom: 2020,
 *   maxResults: 20
 * });
 *
 * // 키워드로 검색
 * const fishResults = await client.search('aquaculture Korea', {
 *   yearFrom: 2020
 * });
 * ```
 */
export class PubMedClient {
  readonly source = 'pubmed' as const;
  private readonly apiKey: string;
  private readonly baseUrl = PUBMED_API.BASE_URL;
  private lastRequestTime = 0;
  private readonly apiDelay: number;
  private retryCount = 0;
  private readonly maxRetries = 3;

  constructor() {
    this.apiKey = process.env.PUBMED_API_KEY || '';
    // API Key 있으면 100ms, 없으면 334ms (3 req/sec)
    this.apiDelay = this.apiKey ? 100 : 334;
  }

  /**
   * 학명/키워드로 논문 검색
   */
  async search(
    query: string,
    options?: PubMedSearchOptions
  ): Promise<PubMedArticle[]> {
    // 1. Search: 논문 ID 목록 가져오기
    const pmids = await this.searchIds(query, options);

    if (pmids.length === 0) {
      console.log(`[PubMed] No results found for: ${query}`);
      return [];
    }

    console.log(`[PubMed] Found ${pmids.length} results`);

    // 2. Summary: 기본 정보 가져오기 (빠름)
    const summaries = await this.fetchSummaries(pmids);

    // 3. Fetch: 초록 가져오기 (느림, 필요한 경우만)
    const articles = await this.enrichWithAbstracts(summaries, pmids.slice(0, 10)); // 처음 10개만 초록

    return articles;
  }

  /**
   * Step 1: 논문 ID 검색
   */
  private async searchIds(
    query: string,
    options?: PubMedSearchOptions
  ): Promise<string[]> {
    await this.rateLimit();

    const limit = Math.min(options?.maxResults || 20, 100);

    // 검색 쿼리 구성
    let searchQuery = query;

    // 연도 필터
    if (options?.yearFrom || options?.yearTo) {
      const from = options.yearFrom || 1900;
      const to = options.yearTo || new Date().getFullYear();
      searchQuery += ` AND ${from}:${to}[PDAT]`;
    }

    const params = new URLSearchParams({
      db: 'pubmed',
      term: searchQuery,
      retmax: limit.toString(),
      retmode: 'json',
      usehistory: 'y',
    });

    if (this.apiKey) {
      params.append('api_key', this.apiKey);
    }

    const url = `${this.baseUrl}/esearch.fcgi?${params}`;

    console.log(`[PubMed] Searching: ${query}`);

    try {
      const response = await fetch(url);

      if (response.status === 429) {
        return await this.handleRateLimit(() => this.searchIds(query, options));
      }

      if (!response.ok) {
        const error = await response.text();
        console.error(`[PubMed] Search error: ${response.status} - ${error}`);
        return [];
      }

      const data: ESearchResponse = await response.json();
      return data.esearchresult.idlist || [];
    } catch (error) {
      console.error('[PubMed] Search error:', error);
      return [];
    }
  }

  /**
   * Step 2: 논문 요약 정보 가져오기
   */
  private async fetchSummaries(pmids: string[]): Promise<PubMedArticle[]> {
    if (pmids.length === 0) return [];

    await this.rateLimit();

    const params = new URLSearchParams({
      db: 'pubmed',
      id: pmids.join(','),
      retmode: 'json',
    });

    if (this.apiKey) {
      params.append('api_key', this.apiKey);
    }

    const url = `${this.baseUrl}/esummary.fcgi?${params}`;

    try {
      const response = await fetch(url);

      if (response.status === 429) {
        return await this.handleRateLimit(() => this.fetchSummaries(pmids));
      }

      if (!response.ok) {
        console.error(`[PubMed] Summary error: ${response.status}`);
        return [];
      }

      const data: ESummaryResponse = await response.json();

      const articles: PubMedArticle[] = [];

      for (const pmid of pmids) {
        const item = data.result[pmid];
        if (!item || !item.title) continue;

        const doi = item.articleids?.find(a => a.idtype === 'doi')?.value;
        const pmcid = item.articleids?.find(a => a.idtype === 'pmc')?.value;

        articles.push({
          id: pmid,
          pmid,
          title: item.title,
          authors: item.authors?.map(a => a.name),
          year: item.pubdate ? parseInt(item.pubdate.split(' ')[0]) : null,
          journal: item.fulljournalname,
          doi: doi ? `https://doi.org/${doi}` : undefined,
          pmcid,
          isOpenAccess: !!pmcid,
          url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
          externalSearchLinks: this.generateExternalLinks(pmid, pmcid, item.title, doi),
        });
      }

      return articles;
    } catch (error) {
      console.error('[PubMed] Summary fetch error:', error);
      return [];
    }
  }

  /**
   * Step 3: 초록 정보 보완 (선택적)
   */
  private async enrichWithAbstracts(
    articles: PubMedArticle[],
    pmids: string[]
  ): Promise<PubMedArticle[]> {
    if (pmids.length === 0) return articles;

    await this.rateLimit();

    const params = new URLSearchParams({
      db: 'pubmed',
      id: pmids.join(','),
      retmode: 'xml',
      rettype: 'abstract',
    });

    if (this.apiKey) {
      params.append('api_key', this.apiKey);
    }

    const url = `${this.baseUrl}/efetch.fcgi?${params}`;

    try {
      const response = await fetch(url);

      if (response.status === 429) {
        return await this.handleRateLimit(() =>
          this.enrichWithAbstracts(articles, pmids)
        );
      }

      if (!response.ok) {
        console.log('[PubMed] Abstract fetch failed, returning without abstracts');
        return articles;
      }

      const xmlText = await response.text();
      const abstracts = this.parseXmlAbstracts(xmlText);

      // 초록 병합
      return articles.map(article => ({
        ...article,
        abstract: abstracts[article.pmid],
      }));
    } catch (error) {
      console.error('[PubMed] Abstract fetch error:', error);
      return articles;
    }
  }

  /**
   * XML에서 초록 파싱 (간단 버전)
   */
  private parseXmlAbstracts(xml: string): Record<string, string> {
    const abstracts: Record<string, string> = {};

    // 간단한 정규식 파싱 (production에서는 xml2js 사용 권장)
    const pmidRegex = /<PMID[^>]*>(\d+)<\/PMID>/g;
    const abstractRegex = /<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g;

    const pmids: string[] = [];
    let match;

    // PMID 추출
    while ((match = pmidRegex.exec(xml)) !== null) {
      pmids.push(match[1]);
    }

    // 초록 추출
    const abstractTexts: string[] = [];
    while ((match = abstractRegex.exec(xml)) !== null) {
      const text = match[1]
        .replace(/<[^>]+>/g, '') // HTML 태그 제거
        .replace(/\s+/g, ' ') // 공백 정규화
        .trim();
      abstractTexts.push(text);
    }

    // PMID와 초록 매칭
    pmids.forEach((pmid, index) => {
      if (abstractTexts[index]) {
        abstracts[pmid] = abstractTexts[index];
      }
    });

    return abstracts;
  }

  /**
   * 외부 검색 링크 생성
   */
  private generateExternalLinks(
    pmid: string,
    pmcid: string | undefined,
    title: string,
    doi: string | undefined
  ): PubMedArticle['externalSearchLinks'] {
    const encodedTitle = encodeURIComponent(title);

    return {
      pubmedDetail: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      pmcFullText: pmcid ? `https://www.ncbi.nlm.nih.gov/pmc/articles/${pmcid}/` : undefined,
      googleScholar: `https://scholar.google.com/scholar?q=${encodedTitle}`,
      doiUrl: doi ? `https://doi.org/${doi}` : undefined,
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

  /**
   * HTTP 429 처리 (Rate Limit 초과)
   */
  private async handleRateLimit<T>(retry: () => Promise<T>): Promise<T> {
    this.retryCount++;

    if (this.retryCount > this.maxRetries) {
      console.error('[PubMed] Rate limit exceeded, max retries reached');
      this.retryCount = 0;
      throw new Error('PubMed rate limit exceeded');
    }

    const backoff = Math.pow(2, this.retryCount) * 1000; // 2s, 4s, 8s
    console.log(`[PubMed] Rate limited, retrying in ${backoff}ms...`);

    await new Promise(resolve => setTimeout(resolve, backoff));
    return await retry();
  }
}

/**
 * PubMed API 사용 가능 여부 확인
 */
export function isPubMedAvailable(): boolean {
  // API Key 없어도 사용 가능 (느릴 뿐)
  return true;
}
