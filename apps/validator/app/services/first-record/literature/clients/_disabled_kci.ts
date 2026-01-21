/**
 * ⚠️ DISABLED: API 키 발급 어려움
 *
 * KCI (한국학술지인용색인) API 클라이언트
 *
 * 한국 학술 논문 검색 - 최근 한국 해역 신규 기록 문헌 검색용
 * API: 공공데이터포털 KCI논문정보 OpenAPI
 * https://www.data.go.kr/data/3049042/openapi.do
 *
 * 환경변수:
 * - KCI_API_KEY: API 인증키 (공공데이터포털에서 발급)
 *
 * 활성화 방법:
 * 1. 공공데이터포털에서 KCI_API_KEY 발급
 * 2. .env 파일에 KCI_API_KEY 추가
 * 3. 파일명을 kci.ts로 변경
 * 4. literature-sources.ts에서 주석 해제
 */

export interface KciSearchOptions {
  yearFrom?: number;
  yearTo?: number;
  maxResults?: number;
}

export interface KciArticle {
  id: string;
  title: string;
  authors?: string[];
  year?: number | null;
  journal?: string;
  volume?: string;
  pages?: string;
  doi?: string;
  url?: string;
  abstract?: string;
  citedByCount?: number;
}

const KCI_API_BASE = 'http://open.kci.go.kr/openapi/search';
const API_DELAY = 500;

/**
 * KCI API 클라이언트
 */
export class KciClient {
  readonly source = 'kci' as const;
  private readonly apiKey: string;
  private lastRequestTime = 0;

  constructor() {
    this.apiKey = process.env.KCI_API_KEY || '';
  }

  async search(
    query: string,
    options?: KciSearchOptions
  ): Promise<KciArticle[]> {
    if (!this.apiKey) {
      console.warn(
        '[KCI] API key not configured. Set KCI_API_KEY environment variable.'
      );
      return [];
    }

    await this.rateLimit();

    const limit = Math.min(options?.maxResults || 20, 100);

    const params = new URLSearchParams({
      apiCode: 'articleSearch',
      key: this.apiKey,
      title: query,
      displayCount: limit.toString(),
      page: '1',
    });

    if (options?.yearFrom) {
      params.append('startYear', options.yearFrom.toString());
    }
    if (options?.yearTo) {
      params.append('endYear', options.yearTo.toString());
    }

    const url = `${KCI_API_BASE}/articleSearch?${params}`;
    console.log(`[KCI] Searching: ${query}`);

    try {
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        const error = await response.text();
        console.error(`[KCI] API error: ${response.status} - ${error}`);
        return [];
      }

      const data = await response.json();

      if (data.outputData?.resultCode !== 'S') {
        console.error(`[KCI] Search failed: ${data.outputData?.resultMessage}`);
        return [];
      }

      const items = this.parseArticles(data.outputData.result || [], query, options);
      console.log(`[KCI] Found ${items.length} articles`);

      return items;
    } catch (error) {
      console.error('[KCI] Search error:', error);
      return [];
    }
  }

  private parseArticles(
    articles: any[],
    searchedName: string,
    options?: KciSearchOptions
  ): KciArticle[] {
    const items: KciArticle[] = [];

    for (const article of articles) {
      const year = article.pubYear ? parseInt(article.pubYear, 10) : null;

      if (options?.yearFrom && year && year < options.yearFrom) continue;
      if (options?.yearTo && year && year > options.yearTo) continue;

      const pages =
        article.startPage && article.endPage
          ? `${article.startPage}-${article.endPage}`
          : article.startPage || undefined;

      items.push({
        id: `kci_${article.articleId}`,
        title: article.title || article.titleEn || '',
        authors: article.author?.split(',').map((a: string) => a.trim()) || [],
        year,
        journal: article.journalName,
        volume: article.volume,
        pages,
        doi: article.doi,
        url:
          article.url ||
          `https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=${article.articleId}`,
        abstract: article.abstract?.slice(0, 300),
        citedByCount: article.citation,
      });
    }

    return items;
  }

  private async rateLimit(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;

    if (elapsed < API_DELAY) {
      await new Promise(resolve => setTimeout(resolve, API_DELAY - elapsed));
    }

    this.lastRequestTime = Date.now();
  }
}

export function isKciAvailable(): boolean {
  return !!process.env.KCI_API_KEY;
}
