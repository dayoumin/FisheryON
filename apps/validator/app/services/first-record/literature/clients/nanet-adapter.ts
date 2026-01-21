/**
 * NANET 클라이언트 어댑터
 *
 * NanetClient를 ILiteratureClient 인터페이스에 맞게 변환
 */

import { NanetClient, type NanetArticle, type NanetSearchOptions } from './nanet';
import type { ILiteratureClient, LiteratureItem, SearchOptions } from '../types';
import { applyKeywordFilters, openAlexTextExtractor } from '../keyword-filter';

export class NanetAdapter implements ILiteratureClient {
  readonly source = 'nanet' as const;
  private client: NanetClient;

  constructor() {
    this.client = new NanetClient();
  }

  async search(query: string, options: SearchOptions = {}): Promise<LiteratureItem[]> {
    try {
      const {
        yearFrom,
        yearTo,
        maxResults = 20,
        includeKoreaKeyword = false, // NANET은 이미 한국 논문 DB
        keywords = [],
        keywordOperator = 'OR',
        excludeKeywords = [],
      } = options;

      // SearchOptions → NanetSearchOptions 변환
      const nanetOptions: NanetSearchOptions = {
        yearFrom,
        yearTo,
        maxResults,
        enrichWithOpenAlex: false, // 빠른 검색 (기본)
      };

      const results = await this.client.search(query, nanetOptions);

      // NanetArticle[] → LiteratureItem[] 변환
      let items = results.map(article => this.convertToLiteratureItem(article, query));

      // 키워드 필터 적용 (NANET은 한국 논문이므로 Korea 키워드 필터 불필요)
      items = applyKeywordFilters(
        items,
        { includeKoreaKeyword, keywords, keywordOperator, excludeKeywords },
        openAlexTextExtractor
      );

      return items.slice(0, maxResults);
    } catch (error) {
      console.error(`[${this.source}] Search error:`, error);
      return []; // 에러 발생 시 빈 배열 반환 (다른 소스는 계속 작동)
    }
  }

  private convertToLiteratureItem(article: NanetArticle, searchedName: string): LiteratureItem {
    return {
      id: `nanet_${article.id}`,
      source: 'nanet',
      title: article.title,
      authors: article.authors || [],
      year: article.year ?? null, // undefined → null 변환
      journal: article.journal,
      abstract: article.abstract,
      url: article.url || '',
      pdfUrl: article.pdfUrl,
      doi: article.doi,
      citedByCount: article.citationCount,
      searchedName,
    };
  }
}

/**
 * NANET 사용 가능 여부
 */
export function isNanetAvailable(): boolean {
  return !!process.env.NANET_API_KEY;
}
