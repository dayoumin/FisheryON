/**
 * 문헌 수집 통합 오케스트레이터
 *
 * 여러 소스에서 문헌을 검색하고 통합
 */

import { OpenAlexClient } from './clients/openalex';
import { GBIFClient } from './clients/gbif';
import { OBISClient } from './clients/obis';
import { NanetAdapter, isNanetAvailable } from './clients/nanet-adapter';
import { PubMedAdapter, isPubMedAvailable } from './clients/pubmed-adapter';
import { progressStore } from './progress-store';
import type { ILiteratureClient, LiteratureItem, LiteratureSource, CollectorOptions, SourceError, SourceProgress } from './types';

/**
 * 여러 소스에서 문헌 검색
 */
export async function searchLiterature(
  scientificName: string,
  synonyms: string[],
  options?: CollectorOptions & { sessionId?: string }
): Promise<{ items: LiteratureItem[]; errors: SourceError[] }> {
  // 입력 검증: 빈 문자열 방지
  const trimmedName = scientificName.trim();
  if (!trimmedName || trimmedName.length < 2) {
    return {
      items: [],
      errors: [{
        source: 'validator',
        error: '학명은 최소 2자 이상이어야 합니다.'
      }]
    };
  }

  // 기본 소스: 기존 3개 + NANET (한국 논문) + PubMed (국제 논문)
  const defaultSources: LiteratureSource[] = ['openalex', 'gbif', 'obis'];
  if (isNanetAvailable()) defaultSources.push('nanet');
  if (isPubMedAvailable()) defaultSources.push('pubmed');

  const targetSources = options?.sources || defaultSources;
  const maxResultsPerSource = options?.maxResultsPerSource || 10;
  const sessionId = options?.sessionId;

  // 클라이언트 초기화
  const allClients: Partial<Record<LiteratureSource, ILiteratureClient>> = {
    openalex: new OpenAlexClient(),
    gbif: new GBIFClient(),
    obis: new OBISClient(),
    nanet: isNanetAvailable() ? new NanetAdapter() : undefined,
    pubmed: isPubMedAvailable() ? new PubMedAdapter() : undefined,
  };

  // 실제 사용 가능한 클라이언트만 필터링
  const clients: Record<string, ILiteratureClient> = {};
  for (const source of targetSources) {
    const client = allClients[source];
    if (client) {
      clients[source] = client;
    }
  }

  const results: LiteratureItem[] = [];
  const errors: SourceError[] = [];

  // 진행 상황 초기화
  if (sessionId) {
    const initialSources: Record<string, SourceProgress> = {};
    targetSources.forEach(source => {
      initialSources[source] = {
        status: 'pending',
        resultCount: 0,
        elapsed: 0,
      };
    });

    progressStore.set(sessionId, {
      sessionId,
      sources: initialSources,
      totalResults: 0,
      completedSources: 0,
      totalSources: targetSources.length,
      isComplete: false,
    });
  }

  // 각 소스에서 병렬 검색 (유효명 + 이명들)
  const searchPromises = targetSources.map(async (source) => {
    const startTime = Date.now(); // 소스별 검색 시간 추적
    const client = clients[source];
    if (!client) {
      return {
        source,
        items: [],
        error: `Unknown source: ${source}`,
      };
    }

    try {
      console.log(`[Collector] Searching ${source}...`);

      // 검색 시작 상태 업데이트
      if (sessionId) {
        progressStore.updateSource(sessionId, source, {
          status: 'searching',
          resultCount: 0,
          elapsed: 0,
        });
      }

      // 유효명 먼저 검색 (trim 적용)
      const validNameResults = await client.search(trimmedName, {
        ...options,
        maxResults: maxResultsPerSource,
      });

      const sourceResults = [...validNameResults];

      // 결과가 적으면 이명으로도 검색
      // 각 클라이언트가 자체 rate limiting을 가지고 있으므로 추가 대기 불필요
      const minResultsForSynonymSearch = 5; // 유효명 검색 결과가 이보다 적으면 이명 검색
      const maxSynonymsToSearch = 3; // 최대 검색할 이명 수
      const maxResultsPerSynonym = 5; // 이명당 최대 결과 수

      if (validNameResults.length < minResultsForSynonymSearch && synonyms.length > 0) {
        // 이명 검색도 병렬화
        const synonymPromises = synonyms
          .slice(0, maxSynonymsToSearch)
          .map(synonym =>
            client.search(synonym, {
              ...options,
              maxResults: Math.min(maxResultsPerSynonym, maxResultsPerSource),
            })
          );

        const synonymResultsArray = await Promise.all(synonymPromises);
        for (const synonymResults of synonymResultsArray) {
          sourceResults.push(...synonymResults);
        }
      }

      const elapsed = Date.now() - startTime;
      console.log(`[Collector] ${source} completed: ${sourceResults.length} results in ${elapsed}ms`);

      // 완료 상태 업데이트
      if (sessionId) {
        progressStore.updateSource(sessionId, source, {
          status: 'completed',
          resultCount: sourceResults.length,
          elapsed: elapsed / 1000, // 초 단위
        });
      }

      return {
        source,
        items: sourceResults,
        error: null,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const elapsed = Date.now() - startTime;
      console.error(`[Collector] ${source} failed after ${elapsed}ms:`, errorMessage);

      // 에러 상태 업데이트
      if (sessionId) {
        progressStore.updateSource(sessionId, source, {
          status: 'error',
          resultCount: 0,
          elapsed: elapsed / 1000,
          error: errorMessage,
        });
      }

      return {
        source,
        items: [],
        error: errorMessage,
      };
    }
  });

  // 모든 소스 검색 완료 대기
  const searchResults = await Promise.all(searchPromises);

  // 결과 통합 및 중복 제거
  for (const { source, items, error } of searchResults) {
    if (error) {
      errors.push({ source, error });
    }
    addUniqueItems(results, items);
  }

  // 연도순 정렬 (오래된 것 먼저)
  results.sort((a, b) => (a.year || 9999) - (b.year || 9999));

  console.log(`[Collector] Total results: ${results.length} from ${targetSources.length} sources`);

  return { items: results, errors };
}

/**
 * 중복 제거하며 아이템 추가
 *
 * 중복 판정 우선순위:
 * 1. DOI가 있으면 DOI로 비교 (가장 정확)
 * 2. URL이 같으면 중복
 * 3. 제목 + 연도로 비교 (fallback)
 */
function addUniqueItems(target: LiteratureItem[], items: LiteratureItem[]): void {
  for (const item of items) {
    const isDuplicate = target.some(existing => {
      // 1. DOI 비교 (둘 다 있으면)
      if (item.doi && existing.doi) {
        return item.doi.toLowerCase() === existing.doi.toLowerCase();
      }

      // 2. URL 비교 (둘 다 있으면)
      if (item.url && existing.url) {
        // URL 정규화 (trailing slash, protocol 제거)
        const normalizeUrl = (url: string) =>
          url.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');

        if (normalizeUrl(item.url) === normalizeUrl(existing.url)) {
          return true;
        }
      }

      // 3. 제목 + 연도 비교 (fallback)
      return (
        existing.title.toLowerCase().trim() === item.title.toLowerCase().trim() &&
        existing.year === item.year
      );
    });

    if (!isDuplicate) {
      target.push(item);
    }
  }
}

/**
 * 소스별 사용 가능 여부 확인
 */
export function getAvailableSources(): LiteratureSource[] {
  const sources: LiteratureSource[] = ['openalex', 'gbif', 'obis'];
  if (isNanetAvailable()) sources.push('nanet');
  if (isPubMedAvailable()) sources.push('pubmed');
  return sources;
}
