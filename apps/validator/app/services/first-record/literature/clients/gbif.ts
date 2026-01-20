/**
 * GBIF (Global Biodiversity Information Facility) API 클라이언트
 *
 * 전 세계 생물다양성 표본/관찰 데이터
 * 문헌 기록을 표본 데이터로 검증하거나, 문헌보다 오래된 표본 기록 발견 가능
 * API 문서: https://www.gbif.org/developer/summary
 */

import type { ILiteratureClient, LiteratureItem, SearchOptions } from '../types';
import { applyKeywordFilters, specimenTextExtractor } from '../keyword-filter';

const GBIF_API_BASE = 'https://api.gbif.org/v1';

// API 호출 간격 (ms)
const API_DELAY = 300;

// 한국 국가 코드
const KOREA_COUNTRY_CODE = 'KR';

// GBIF Occurrence 응답 타입
interface GBIFOccurrenceResponse {
  offset: number;
  limit: number;
  endOfRecords: boolean;
  count: number;
  results: GBIFOccurrence[];
}

interface GBIFOccurrence {
  key: number;
  datasetKey: string;
  basisOfRecord: string; // PRESERVED_SPECIMEN, HUMAN_OBSERVATION, etc.
  scientificName: string;
  acceptedScientificName: string;
  country: string;
  countryCode: string;
  locality: string;
  stateProvince: string;
  decimalLatitude?: number;
  decimalLongitude?: number;
  coordinateUncertaintyInMeters?: number;
  eventDate: string;
  day?: number;
  month?: number;
  year?: number;
  institutionCode: string;
  collectionCode?: string;
  catalogNumber: string;
  recordNumber?: string;
  identifiedBy?: string;
  dateIdentified?: string;
  recordedBy?: string;
  references?: string; // 문헌 참조
  datasetName: string;
}

// Species 검색 응답 타입
interface GBIFSpeciesSearchResponse {
  offset: number;
  limit: number;
  endOfRecords: boolean;
  results: GBIFSpecies[];
}

interface GBIFSpecies {
  key: number;
  nubKey?: number;
  speciesKey?: number;
  scientificName: string;
  canonicalName: string;
  rank: string;
}

/**
 * 딜레이 유틸리티
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * GBIF API 클라이언트
 */
export class GBIFClient implements ILiteratureClient {
  readonly source = 'gbif' as const;
  private lastRequestTime = 0;

  /**
   * 학명으로 표본 데이터 검색
   */
  async search(query: string, options: SearchOptions = {}): Promise<LiteratureItem[]> {
    const {
      keywords = [],
      keywordOperator = 'OR',
      excludeKeywords = [],
      maxResults = 20,
    } = options;

    const items: LiteratureItem[] = [];

    try {
      // 1. 먼저 종 키 조회
      const speciesKey = await this.findSpeciesKey(query);

      // 2. 한국 표본 데이터 검색
      const occurrences = await this.searchOccurrences(
        speciesKey ? { speciesKey } : { scientificName: query },
        options
      );

      // 3. LiteratureItem으로 변환
      for (const occ of occurrences) {
        const item = this.convertToLiteratureItem(occ, query);
        if (item) {
          items.push(item);
        }
      }

      // 4. 키워드 필터 적용 (공통 유틸 사용)
      // GBIF는 이미 country=KR로 한국만 조회하므로 Korea 키워드 필터 불필요
      const filtered = applyKeywordFilters(
        items,
        { keywords, keywordOperator, excludeKeywords },
        specimenTextExtractor
      );

      // 연도순 정렬 및 결과 수 제한
      return filtered
        .sort((a, b) => (a.year || 9999) - (b.year || 9999))
        .slice(0, maxResults);
    } catch (error) {
      console.error('[GBIF] Search error:', error);
      throw error;
    }
  }

  /**
   * 종 키 조회 (GBIF Backbone Taxonomy의 nubKey 사용)
   */
  private async findSpeciesKey(scientificName: string): Promise<number | null> {
    await this.rateLimit();

    const params = new URLSearchParams({
      q: scientificName,
      rank: 'SPECIES',
      limit: '5', // 여러 결과 중 nubKey가 있는 것 찾기
    });

    const url = `${GBIF_API_BASE}/species/search?${params}`;

    const response = await fetch(url);
    if (!response.ok) {
      console.warn(`[GBIF] Species search failed: ${response.status}`);
      return null;
    }

    const data: GBIFSpeciesSearchResponse = await response.json();

    // nubKey (GBIF Backbone Taxonomy key) 우선 사용
    for (const result of data.results) {
      if (result.nubKey) {
        return result.nubKey;
      }
    }

    // nubKey가 없으면 speciesKey 시도
    if (data.results.length > 0 && data.results[0].speciesKey) {
      return data.results[0].speciesKey;
    }

    return data.results.length > 0 ? data.results[0].key : null;
  }

  /**
   * 표본 데이터 검색
   */
  private async searchOccurrences(
    searchParams: { speciesKey?: number; scientificName?: string },
    options: SearchOptions
  ): Promise<GBIFOccurrence[]> {
    await this.rateLimit();

    const params = new URLSearchParams({
      country: KOREA_COUNTRY_CODE, // 한국 기록만
      limit: '100',
    });

    if (searchParams.speciesKey) {
      params.append('speciesKey', searchParams.speciesKey.toString());
    } else if (searchParams.scientificName) {
      params.append('scientificName', searchParams.scientificName);
    }

    // 연도 필터
    if (options.yearFrom) {
      params.append('year', `${options.yearFrom},${options.yearTo || 2030}`);
    } else if (options.yearTo) {
      params.append('year', `1700,${options.yearTo}`);
    }

    const url = `${GBIF_API_BASE}/occurrence/search?${params}`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`GBIF API error: ${response.status}`);
    }

    const data: GBIFOccurrenceResponse = await response.json();
    return data.results;
  }

  /**
   * GBIF Occurrence를 LiteratureItem으로 변환
   */
  private convertToLiteratureItem(occ: GBIFOccurrence, searchedName: string): LiteratureItem | null {
    // 기본 정보가 없으면 제외
    if (!occ.scientificName) return null;

    // 제목 생성 (표본 정보 기반)
    const title = this.generateTitle(occ);

    // 저자 (기록자)
    const authors: string[] = [];
    if (occ.recordedBy) {
      authors.push(occ.recordedBy);
    }
    if (occ.identifiedBy && occ.identifiedBy !== occ.recordedBy) {
      authors.push(`(ID: ${occ.identifiedBy})`);
    }

    // 채집지 정보
    const locality = [occ.stateProvince, occ.locality].filter(Boolean).join(', ') || 'Korea';

    // 좌표
    const coordinates =
      occ.decimalLatitude && occ.decimalLongitude
        ? { lat: occ.decimalLatitude, lng: occ.decimalLongitude }
        : undefined;

    return {
      id: `gbif_${occ.key}`,
      source: 'gbif',
      title,
      authors,
      year: occ.year || null,
      journal: occ.datasetName || occ.institutionCode,
      url: `https://www.gbif.org/occurrence/${occ.key}`,
      searchedName,
      // GBIF 전용 필드
      locality,
      coordinates,
      basisOfRecord: occ.basisOfRecord,
      institutionCode: occ.institutionCode,
      catalogNumber: occ.catalogNumber,
      eventDate: occ.eventDate,
    };
  }

  /**
   * 표본 제목 생성
   */
  private generateTitle(occ: GBIFOccurrence): string {
    const parts: string[] = [occ.scientificName];

    if (occ.institutionCode) {
      parts.push(`[${occ.institutionCode}]`);
    }

    if (occ.catalogNumber) {
      parts.push(occ.catalogNumber);
    }

    if (occ.locality) {
      parts.push(`- ${occ.locality}`);
    }

    return parts.join(' ');
  }

  /**
   * API 호출 속도 제한
   */
  private async rateLimit(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;

    if (elapsed < API_DELAY) {
      await delay(API_DELAY - elapsed);
    }

    this.lastRequestTime = Date.now();
  }
}
