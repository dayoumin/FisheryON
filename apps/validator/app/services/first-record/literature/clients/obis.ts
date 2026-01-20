/**
 * OBIS (Ocean Biodiversity Information System) API 클라이언트
 *
 * 해양생물 분포 데이터베이스
 * GBIF 보완, 해양생물 특화
 * API 문서: https://api.obis.org/
 */

import type { ILiteratureClient, LiteratureItem, SearchOptions } from '../types';
import { applyKeywordFilters, specimenTextExtractor } from '../keyword-filter';

const OBIS_API_BASE = 'https://api.obis.org/v3';

// API 호출 간격 (ms)
const API_DELAY = 500;

// 한국 해역 WKT (대략적인 경계)
// 한반도 주변 해역을 포함하는 polygon
const KOREA_WATERS_GEOMETRY = 'POLYGON((124 33, 124 43, 132 43, 132 33, 124 33))';

// OBIS Occurrence 응답 타입
interface OBISOccurrenceResponse {
  total: number;
  results: OBISOccurrence[];
}

interface OBISOccurrence {
  id: number;
  datasetID: string;
  decimalLongitude: number;
  decimalLatitude: number;
  eventDate: string;
  coordinateUncertaintyInMeters?: number;
  depth?: number;
  minimumDepthInMeters?: number;
  maximumDepthInMeters?: number;
  scientificName: string;
  originalScientificName?: string;
  scientificNameAuthorship?: string;
  aphiaID?: number; // WoRMS AphiaID
  taxonRank: string;
  kingdom: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
  species?: string;
  basisOfRecord: string;
  locality?: string;
  country?: string;
  recordedBy?: string;
  identifiedBy?: string;
  catalogNumber?: string;
  collectionCode?: string;
  institutionCode: string;
  datasetName: string;
  bibliographicCitation?: string;
  references?: string;
  year?: number;
  month?: number;
  day?: number;
}

// Taxon 검색 응답 타입
interface OBISTaxonResponse {
  total: number;
  results: OBISTaxon[];
}

interface OBISTaxon {
  taxonID: number;
  scientificName: string;
  scientificNameAuthorship?: string;
  acceptedNameUsage?: string;
  acceptedNameUsageID?: number;
  taxonomicStatus?: string;
  taxonRank: string;
  kingdom: string;
  records: number;
}

/**
 * 딜레이 유틸리티
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * OBIS API 클라이언트
 */
export class OBISClient implements ILiteratureClient {
  readonly source = 'obis' as const;
  private lastRequestTime = 0;

  /**
   * 학명으로 해양생물 분포 데이터 검색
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
      // 1. 먼저 taxon 검색으로 AphiaID 획득
      const taxonId = await this.findTaxonId(query);

      // 2. 한국 해역 occurrence 검색
      const occurrences = await this.searchOccurrences(
        taxonId ? { taxonId } : { scientificName: query },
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
      // OBIS는 이미 geometry로 한국 해역만 조회하므로 Korea 키워드 필터 불필요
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
      console.error('[OBIS] Search error:', error);
      throw error;
    }
  }

  /**
   * Taxon ID (AphiaID) 조회
   */
  private async findTaxonId(scientificName: string): Promise<number | null> {
    await this.rateLimit();

    const params = new URLSearchParams({
      scientificname: scientificName,
    });

    const url = `${OBIS_API_BASE}/taxon?${params}`;

    const response = await fetch(url);
    if (!response.ok) {
      // 404는 정상 (해당 학명이 OBIS에 없음)
      if (response.status === 404) {
        console.log(`[OBIS] Taxon "${scientificName}" not found in OBIS database (404) - will search by scientific name`);
      } else {
        console.warn(`[OBIS] Taxon search failed for "${scientificName}": HTTP ${response.status}`);
      }
      return null;
    }

    const data: OBISTaxonResponse = await response.json();
    if (data.results.length === 0) {
      console.log(`[OBIS] No taxon results for "${scientificName}" - will search by scientific name`);
      return null;
    }

    const taxonId = data.results[0].taxonID;
    console.log(`[OBIS] Found taxon ID ${taxonId} for "${scientificName}"`);
    return taxonId;
  }

  /**
   * 한국 해역 occurrence 검색
   */
  private async searchOccurrences(
    searchParams: { taxonId?: number; scientificName?: string },
    options: SearchOptions
  ): Promise<OBISOccurrence[]> {
    await this.rateLimit();

    const params = new URLSearchParams({
      geometry: KOREA_WATERS_GEOMETRY, // 한국 해역
      size: '100',
    });

    if (searchParams.taxonId) {
      params.append('taxonid', searchParams.taxonId.toString());
    } else if (searchParams.scientificName) {
      params.append('scientificname', searchParams.scientificName);
    }

    // 연도 필터
    if (options.yearFrom) {
      params.append('startdate', `${options.yearFrom}-01-01`);
    }
    if (options.yearTo) {
      params.append('enddate', `${options.yearTo}-12-31`);
    }

    const url = `${OBIS_API_BASE}/occurrence?${params}`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`OBIS API error: ${response.status}`);
    }

    const data: OBISOccurrenceResponse = await response.json();
    return data.results;
  }

  /**
   * OBIS Occurrence를 LiteratureItem으로 변환
   */
  private convertToLiteratureItem(occ: OBISOccurrence, searchedName: string): LiteratureItem | null {
    // 기본 정보가 없으면 제외
    if (!occ.scientificName) return null;

    // 제목 생성
    const title = this.generateTitle(occ);

    // 저자 (기록자)
    const authors: string[] = [];
    if (occ.recordedBy) {
      authors.push(occ.recordedBy);
    }
    if (occ.identifiedBy && occ.identifiedBy !== occ.recordedBy) {
      authors.push(`(ID: ${occ.identifiedBy})`);
    }

    // 위치 정보
    const locality = this.generateLocationInfo(occ);

    // 좌표
    const coordinates =
      occ.decimalLatitude && occ.decimalLongitude
        ? { lat: occ.decimalLatitude, lng: occ.decimalLongitude }
        : undefined;

    return {
      id: `obis_${occ.id}`,
      source: 'obis',
      title,
      authors,
      year: occ.year || null,
      journal: occ.datasetName || occ.institutionCode,
      url: `https://obis.org/occurrence/${occ.id}`,
      searchedName,
      // OBIS 전용 필드
      locality,
      coordinates,
      basisOfRecord: occ.basisOfRecord,
      institutionCode: occ.institutionCode,
      catalogNumber: occ.catalogNumber,
      eventDate: occ.eventDate,
    };
  }

  /**
   * 제목 생성
   */
  private generateTitle(occ: OBISOccurrence): string {
    const parts: string[] = [occ.scientificName];

    if (occ.scientificNameAuthorship) {
      parts.push(occ.scientificNameAuthorship);
    }

    if (occ.institutionCode) {
      parts.push(`[${occ.institutionCode}]`);
    }

    if (occ.catalogNumber) {
      parts.push(occ.catalogNumber);
    }

    return parts.join(' ');
  }

  /**
   * 위치 정보 생성
   */
  private generateLocationInfo(occ: OBISOccurrence): string {
    const parts: string[] = [];

    if (occ.locality) {
      parts.push(occ.locality);
    } else if (occ.country) {
      parts.push(occ.country);
    }

    if (occ.decimalLatitude && occ.decimalLongitude) {
      parts.push(`(${occ.decimalLatitude.toFixed(2)}°N, ${occ.decimalLongitude.toFixed(2)}°E)`);
    }

    return parts.length > 0 ? parts.join(' ') : 'Korean waters';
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
