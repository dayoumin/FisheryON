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
 *
 * TODO: 정식 API 키 발급 후 엔드포인트 및 파라미터 업데이트 필요
 */

export interface NanetSearchOptions {
  yearFrom?: number;
  yearTo?: number;
  maxResults?: number;
}

export interface NanetArticle {
  id: string;
  title: string;
  authors?: string[];
  year?: number | null;
  journal?: string;
  abstract?: string;
  url?: string;
  doi?: string;
}

/**
 * 국회도서관 API 클라이언트
 *
 * @example
 * ```typescript
 * const client = new NanetClient();
 * const results = await client.search('Sebastes schlegelii', {
 *   yearFrom: 2000,
 *   maxResults: 20
 * });
 * ```
 */
export class NanetClient {
  readonly source = 'nanet' as const;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private lastRequestTime = 0;
  private readonly apiDelay = 500; // ms

  constructor() {
    this.apiKey = process.env.NANET_API_KEY || '';
    // TODO: 정식 엔드포인트로 교체 (가이드 문서 참조)
    this.baseUrl = 'http://losi-open.nanet.go.kr/openapi/search';
  }

  /**
   * 학명으로 논문 검색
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

    // TODO: 정식 API 파라미터 명세에 따라 수정 필요
    const params = new URLSearchParams({
      key: this.apiKey,
      query: query,
      count: limit.toString(),
    });

    if (options?.yearFrom) {
      params.append('yearFrom', options.yearFrom.toString());
    }
    if (options?.yearTo) {
      params.append('yearTo', options.yearTo.toString());
    }

    const url = `${this.baseUrl}?${params}`;
    console.log(`[NANET] Searching: ${query}`);

    try {
      const response = await fetch(url, {
        headers: {
          Accept: 'application/xml', // or 'application/json' - 명세 확인 필요
        },
      });

      if (!response.ok) {
        const error = await response.text();
        console.error(`[NANET] API error: ${response.status} - ${error}`);
        return [];
      }

      // TODO: 응답 형식에 따라 파싱 로직 구현
      // XML인 경우 xml2js 등 사용
      // JSON인 경우 직접 파싱
      const data = await response.text();
      console.log('[NANET] Response received, parsing needed');

      // Placeholder: 실제 파싱 로직 추가 필요
      return this.parseResponse(data, query, options);
    } catch (error) {
      console.error('[NANET] Search error:', error);
      return [];
    }
  }

  /**
   * 응답 파싱
   * TODO: API 명세에 따라 구현
   */
  private parseResponse(
    data: string,
    searchedName: string,
    options?: NanetSearchOptions
  ): NanetArticle[] {
    // TODO: XML/JSON 파싱 로직 구현
    console.warn('[NANET] Response parsing not yet implemented');
    return [];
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
