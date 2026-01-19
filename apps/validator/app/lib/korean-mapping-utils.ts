/**
 * 국명-학명 매핑 유틸리티 함수
 */

import type { AutoCompleteResult } from '@/app/types/korean-mapping';

/**
 * 정확 매칭 검색 (국명 또는 학명)
 *
 * @param mapping 매핑 객체 (키 → 값)
 * @param query 검색 쿼리
 * @param isReverse true면 키가 학명, false면 키가 국명
 * @returns 정확히 일치하는 결과 또는 null
 */
export function findExactMatch(
  mapping: Record<string, string>,
  query: string,
  isReverse: boolean
): AutoCompleteResult | null {
  const normalizedQuery = query.toLowerCase();

  for (const [key, value] of Object.entries(mapping)) {
    if (key.toLowerCase() === normalizedQuery) {
      return {
        koreanName: isReverse ? value : key,
        scientificName: isReverse ? key : value,
        isExactMatch: true
      };
    }
  }

  return null;
}

/**
 * 정확 매칭 검색 (캐시 활용 버전)
 *
 * @param mapping 매핑 객체
 * @param cache 소문자 → 원본 키 캐시
 * @param query 검색 쿼리
 * @param isReverse true면 키가 학명, false면 키가 국명
 * @returns 정확히 일치하는 결과 또는 null
 */
export function findExactMatchCached(
  mapping: Record<string, string>,
  cache: Map<string, string>,
  query: string,
  isReverse: boolean
): AutoCompleteResult | null {
  const normalizedQuery = query.toLowerCase();
  const exactKey = cache.get(normalizedQuery);

  if (!exactKey) return null;

  return {
    koreanName: isReverse ? mapping[exactKey] : exactKey,
    scientificName: isReverse ? exactKey : mapping[exactKey],
    isExactMatch: true
  };
}
