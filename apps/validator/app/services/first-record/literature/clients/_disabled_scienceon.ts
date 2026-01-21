/**
 * ⚠️ DISABLED: API 키 발급 어려움 (클라이언트 ID + 토큰 필요)
 *
 * ScienceON (KISTI) API 클라이언트
 *
 * 한국 과학기술 논문/특허/연구보고서 검색 - KISTI 과학기술 지식인프라
 * API: https://scienceon.kisti.re.kr/apigateway
 *
 * 지원 콘텐츠 타입:
 * - ARTI: 논문
 * - PATE: 특허 (4,400만 건)
 * - REPO: 연구보고서 (39만 건)
 *
 * 환경변수:
 * - SCIENCEON_CLIENT_ID: 클라이언트 ID (64자)
 * - SCIENCEON_API_KEY: API 토큰 (ACCESS_TOKEN)
 *
 * 활성화 방법:
 * 1. KISTI ScienceON에서 API 키 발급
 * 2. .env 파일에 SCIENCEON_CLIENT_ID, SCIENCEON_API_KEY 추가
 * 3. 파일명을 scienceon.ts로 변경
 * 4. literature-sources.ts에서 주석 해제
 */

export interface ScienceOnSearchOptions {
  yearFrom?: number;
  yearTo?: number;
  maxResults?: number;
  contentType?: 'ARTI' | 'PATE' | 'REPO';
}

export interface ScienceOnArticle {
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
}

const SCIENCEON_API_BASE = 'https://apigateway.kisti.re.kr/openapicall.do';
const API_DELAY = 500;

/**
 * XML에서 태그 값 추출 (간단한 헬퍼)
 */
function extractXmlValue(xml: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([^<]*)</${tagName}>`, 'i');
  const match = xml.match(regex);
  return match ? match[1].trim() : '';
}

/**
 * XML에서 CDATA 포함 태그 값 추출
 */
function extractXmlValueWithCdata(xml: string, tagName: string): string {
  const cdataRegex = new RegExp(
    `<${tagName}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></${tagName}>`,
    'i'
  );
  const cdataMatch = xml.match(cdataRegex);
  if (cdataMatch) {
    return cdataMatch[1].trim();
  }
  return extractXmlValue(xml, tagName);
}

/**
 * XML에서 여러 record 추출
 */
function extractRecords(xml: string): string[] {
  const records: string[] = [];
  const regex = /<record[^>]*>([\s\S]*?)<\/record>/gi;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    records.push(match[1]);
  }
  return records;
}

/**
 * ScienceON API 클라이언트
 */
export class ScienceOnClient {
  readonly source = 'scienceon' as const;
  private readonly clientId: string;
  private readonly apiToken: string;
  private lastRequestTime = 0;

  constructor() {
    this.clientId = process.env.SCIENCEON_CLIENT_ID || '';
    this.apiToken = process.env.SCIENCEON_API_KEY || '';
  }

  /**
   * 논문 검색 (ARTI)
   */
  async search(
    query: string,
    options?: ScienceOnSearchOptions
  ): Promise<ScienceOnArticle[]> {
    if (!this.clientId || !this.apiToken) {
      console.warn(
        '[ScienceON] API credentials not configured. Set SCIENCEON_CLIENT_ID and SCIENCEON_API_KEY.'
      );
      return [];
    }

    await this.rateLimit();

    const limit = Math.min(options?.maxResults || 20, 100);
    const contentType = options?.contentType || 'ARTI';

    const searchQuery: Record<string, string> = {
      title: query,
    };

    if (options?.yearFrom || options?.yearTo) {
      const fromYear = options.yearFrom || 1900;
      const toYear = options.yearTo || new Date().getFullYear();
      searchQuery.pubyear = `${fromYear}-${toYear}`;
    }

    const params = new URLSearchParams({
      client_id: this.clientId,
      token: this.apiToken,
      action: 'search',
      target: contentType,
      searchQuery: JSON.stringify(searchQuery),
      sortField: 'pubyear',
      curPage: '1',
      rowCount: limit.toString(),
    });

    const url = `${SCIENCEON_API_BASE}?${params}`;
    console.log(`[ScienceON] Searching: ${query}`);

    try {
      const response = await fetch(url, {
        headers: {
          Accept: 'application/xml',
        },
      });

      if (!response.ok) {
        const error = await response.text();
        console.error(`[ScienceON] API error: ${response.status} - ${error}`);
        return [];
      }

      const xmlText = await response.text();

      const errorCode = extractXmlValue(xmlText, 'errorCode');
      if (errorCode && errorCode !== '0') {
        const errorMsg = extractXmlValue(xmlText, 'errorMsg');
        console.error(`[ScienceON] API error: ${errorCode} - ${errorMsg}`);
        return [];
      }

      const items = this.parseArticleResponse(xmlText, query, options);
      console.log(`[ScienceON] Found ${items.length} articles`);

      return items;
    } catch (error) {
      console.error('[ScienceON] Search error:', error);
      return [];
    }
  }

  private parseArticleResponse(
    xml: string,
    searchedName: string,
    options?: ScienceOnSearchOptions
  ): ScienceOnArticle[] {
    const items: ScienceOnArticle[] = [];
    const records = extractRecords(xml);

    for (const record of records) {
      const cn = extractXmlValue(record, 'cn');
      const title =
        extractXmlValueWithCdata(record, 'title') ||
        extractXmlValueWithCdata(record, 'titleEn');

      if (!cn || !title) continue;

      const pubYear = extractXmlValue(record, 'pubyear');
      const year = pubYear ? parseInt(pubYear, 10) : null;

      if (options?.yearFrom && year && year < options.yearFrom) continue;
      if (options?.yearTo && year && year > options.yearTo) continue;

      const startPage = extractXmlValue(record, 'startpage');
      const endPage = extractXmlValue(record, 'endpage');
      const pages = startPage && endPage ? `${startPage}-${endPage}` : startPage || undefined;

      items.push({
        id: `scienceon_${cn}`,
        title,
        authors:
          extractXmlValue(record, 'author')
            ?.split(/[,;]/)
            .map(a => a.trim())
            .filter(Boolean) || [],
        year,
        journal: extractXmlValue(record, 'jtitle'),
        volume: extractXmlValue(record, 'volume'),
        pages,
        doi: extractXmlValue(record, 'doi'),
        url:
          extractXmlValue(record, 'url') ||
          `https://scienceon.kisti.re.kr/srch/selectPORSrchArticle.do?cn=${cn}`,
        abstract: extractXmlValueWithCdata(record, 'abstract')?.slice(0, 300),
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

export function isScienceOnAvailable(): boolean {
  return !!(process.env.SCIENCEON_CLIENT_ID && process.env.SCIENCEON_API_KEY);
}
