/**
 * PubMed 클라이언트 어댑터
 *
 * PubMedClient를 ILiteratureClient 인터페이스에 맞게 변환
 */

import { PubMedClient, type PubMedArticle, type PubMedSearchOptions } from './pubmed';
import type { ILiteratureClient, LiteratureItem, SearchOptions } from '../types';
import { applyKeywordFilters, openAlexTextExtractor } from '../keyword-filter';

export class PubMedAdapter implements ILiteratureClient {
  readonly source = 'pubmed' as const;
  private client: PubMedClient;

  constructor() {
    this.client = new PubMedClient();
  }

  async search(query: string, options: SearchOptions = {}): Promise<LiteratureItem[]> {
    try {
      const {
        yearFrom,
        yearTo,
        maxResults = 20,
        includeKoreaKeyword = true,
        keywords = [],
        keywordOperator = 'OR',
        excludeKeywords = [],
      } = options;

      // SearchOptions → PubMedSearchOptions 변환
      const pubmedOptions: PubMedSearchOptions = {
        yearFrom,
        yearTo,
        maxResults,
      };

      const results = await this.client.search(query, pubmedOptions);

      // PubMedArticle[] → LiteratureItem[] 변환
      let items = results.map(article => this.convertToLiteratureItem(article, query));

      // 키워드 필터 적용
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

  private convertToLiteratureItem(article: PubMedArticle, searchedName: string): LiteratureItem {
    return {
      id: `pubmed_${article.id}`,
      source: 'pubmed',
      title: article.title,
      authors: article.authors || [],
      year: article.year ?? null, // undefined → null 변환
      journal: article.journal,
      abstract: article.abstract,
      url: article.url || '',
      pdfUrl: article.pdfUrl,
      doi: article.doi,
      searchedName,
    };
  }
}

/**
 * PubMed 사용 가능 여부 (API Key 없어도 사용 가능)
 */
export function isPubMedAvailable(): boolean {
  return true;
}
