'use client';

import { useState, useEffect, useMemo } from 'react';
import type { KoreanMapping, AutoCompleteResult } from '@/app/types/korean-mapping';
import { useSettings } from '@/app/hooks/useSettings';

export function useKoreanAutoComplete() {
  const { koreanNameDataSource } = useSettings();
  const [mappingData, setMappingData] = useState<KoreanMapping | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 데이터 로드 - DB 선택에 따라 다른 파일 로드
  useEffect(() => {
    const loadMappingData = async () => {
      try {
        // DB에 따라 다른 파일 선택 (v2 우선, 없으면 v1)
        const dataFileV2 = koreanNameDataSource === 'MBRIS'
          ? '/data/mbris-names-v2.json'
          : '/data/korean-names-v2.json';
        const dataFileV1 = koreanNameDataSource === 'MBRIS'
          ? '/data/mbris-names.json'
          : '/data/korean-names.json';

        console.log(`[useKoreanAutoComplete] Loading ${koreanNameDataSource} data (trying v2 first)`);

        // v2 시도, 실패 시 v1 로드
        let response = await fetch(dataFileV2);
        if (!response.ok) {
          console.log('[useKoreanAutoComplete] v2 not found, falling back to v1');
          response = await fetch(dataFileV1);
        }

        if (response.ok) {
          const data: KoreanMapping = await response.json();
          setMappingData(data);
          const version = data.metadata?.version || 1;
          console.log(`[useKoreanAutoComplete] Loaded ${Object.keys(data.koreanToScientific || data.mappings || {}).length} mappings (v${version}) from ${koreanNameDataSource}`);
        } else {
          console.warn('국명 매핑 데이터를 로드할 수 없습니다.');
        }
      } catch (error) {
        console.warn('국명 매핑 데이터 로드 실패:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadMappingData();
  }, [koreanNameDataSource]); // koreanNameDataSource가 변경되면 다시 로드

  // 국명 자동완성 검색
  const searchKoreanNames = useMemo(() => {
    return (query: string, limit: number = 10): AutoCompleteResult[] => {
      if (!mappingData || !query.trim()) return [];

      const mapping = mappingData.koreanToScientific || mappingData.mappings || {};
      // 앞뒤 공백만 제거 (중간 공백은 유지: "투명유리 가리비")
      const normalizedQuery = query.trim();
      const normalizedQueryLower = normalizedQuery.toLowerCase();
      const queryNoSpace = normalizedQuery.replace(/\s+/g, '').toLowerCase();

      // 부분 일치하는 것들 수집
      const results: AutoCompleteResult[] = [];

      for (const [koreanName, scientificNameOrArray] of Object.entries(mapping)) {
        const koreanNameLower = koreanName.toLowerCase();

        // 정확 매칭 체크
        const isExactMatch = koreanNameLower === normalizedQueryLower;

        // 원본 매칭 또는 공백 제거 버전 매칭
        const matchesOriginal = koreanNameLower.includes(normalizedQueryLower);
        const matchesNoSpace = queryNoSpace && koreanName.replace(/\s+/g, '').toLowerCase().includes(queryNoSpace);

        if (matchesOriginal || matchesNoSpace) {
          // v2: array (중복 국명) vs v1: string (단일 매핑)
          if (Array.isArray(scientificNameOrArray)) {
            // 중복 국명: 각 학명마다 결과 추가
            scientificNameOrArray.forEach((entry) => {
              const classKr = entry.class_kr || entry.class || null;
              const displayName = classKr ? `${koreanName} (${classKr})` : koreanName;

              results.push({
                koreanName,
                scientificName: entry.scientific,
                isExactMatch,
                taxonomyClass: entry.class || null,
                displayName,
                hasMultipleMatches: true
              });
            });
          } else {
            // v1: 단일 매핑 (기존 호환)
            const taxonomy = mappingData.taxonomy || {};
            results.push({
              koreanName,
              scientificName: scientificNameOrArray,
              isExactMatch,
              taxonomyClass: taxonomy[scientificNameOrArray]?.class || null,
              hasMultipleMatches: false
            });
          }

          if (results.length >= limit) break;
        }
      }

      // 정확 매칭을 맨 앞으로 정렬
      results.sort((a, b) => {
        if (a.isExactMatch && !b.isExactMatch) return -1;
        if (!a.isExactMatch && b.isExactMatch) return 1;
        return 0;
      });

      return results;
    };
  }, [mappingData]);

  // 공백 제거 매핑 캐시 생성 (성능 최적화: O(n) → O(1))
  const noSpaceMapping = useMemo(() => {
    if (!mappingData) return new Map<string, string>();

    const mapping = mappingData.koreanToScientific || mappingData.mappings || {};
    const cache = new Map<string, string>(); // 공백제거국명 → 학명

    for (const [koreanName, scientificNameOrArray] of Object.entries(mapping)) {
      const noSpace = koreanName.replace(/\s+/g, '').toLowerCase();
      // Handle both string and ScientificNameEntry[] types
      const scientificName = typeof scientificNameOrArray === 'string'
        ? scientificNameOrArray
        : scientificNameOrArray[0]?.scientific || '';
      cache.set(noSpace, scientificName);
    }

    return cache;
  }, [mappingData]);

  // 정렬된 학명 목록 + 소문자 캐시 사전 생성 (성능 최적화)
  const { sortedScientificNames, lowerCaseCache } = useMemo(() => {
    if (!mappingData) return { sortedScientificNames: [], lowerCaseCache: new Map<string, string>() };

    const mapping = mappingData.scientificToKorean || {};
    const cache = new Map<string, string>(); // 소문자 → 원본 매핑

    const sorted = Object.keys(mapping).sort((a, b) => {
      const aLower = a.toLowerCase();
      const bLower = b.toLowerCase();
      cache.set(aLower, a); // 캐시에 저장
      return aLower.localeCompare(bLower);
    });

    return { sortedScientificNames: sorted, lowerCaseCache: cache };
  }, [mappingData]);

  // 학명 자동완성 검색 (역방향) - 이진 탐색 + 소문자 캐시 최적화
  const searchScientificNames = useMemo(() => {
    return (query: string, limit: number = 10): AutoCompleteResult[] => {
      if (!mappingData || !query.trim()) return [];

      const mapping = mappingData.scientificToKorean || {};
      const normalizedQuery = query.trim().toLowerCase();

      // 이진 탐색으로 시작 위치 찾기 (O(log n))
      let left = 0;
      let right = sortedScientificNames.length;

      while (left < right) {
        const mid = Math.floor((left + right) / 2);
        const midKey = sortedScientificNames[mid];
        const midLower = lowerCaseCache.get(midKey.toLowerCase())
          ? midKey.toLowerCase()
          : midKey.toLowerCase(); // 폴백

        if (midLower < normalizedQuery) {
          left = mid + 1;
        } else {
          right = mid;
        }
      }

      // startsWith 매칭 수집 (O(k), k = 결과 수) - 캐시된 소문자 사용
      const results: AutoCompleteResult[] = [];
      for (let i = left; i < sortedScientificNames.length && results.length < limit; i++) {
        const key = sortedScientificNames[i];
        const keyLower = key.toLowerCase(); // 이미 정렬 시 캐시됨

        // startsWith 체크
        if (!keyLower.startsWith(normalizedQuery)) {
          break; // 정렬되어 있으므로 이후 항목도 매칭 안됨
        }

        // 정확 매칭 여부 표시
        const isExactMatch = keyLower === normalizedQuery;

        results.push({
          koreanName: mapping[key],
          scientificName: key,
          isExactMatch
        });
      }

      return results;
    };
  }, [mappingData, sortedScientificNames, lowerCaseCache]);

  // 속명으로 모든 종 검색 (예: "Parablennius" → Parablennius 속의 모든 종)
  const searchByGenus = useMemo(() => {
    const GENUS_SEARCH_LIMIT = 100; // 성능 최적화: 1000 → 100
    const GENUS_SEARCH_WARNING_THRESHOLD = 50;

    return (genus: string, limit: number = GENUS_SEARCH_LIMIT): AutoCompleteResult[] => {
      if (!mappingData || !genus.trim()) return [];

      const mapping = mappingData.scientificToKorean || {};
      const taxonomy = mappingData.taxonomy || {};
      const normalizedGenus = genus.trim();

      // 속명이 첫 글자 대문자인지 확인 (학명 규칙)
      if (!/^[A-Z][a-z]+$/.test(normalizedGenus)) return [];

      const results: AutoCompleteResult[] = [];
      const genusLower = normalizedGenus.toLowerCase();

      // 정렬된 목록에서 속명으로 시작하는 모든 학명 찾기
      for (const key of sortedScientificNames) {
        const parts = key.split(' ');
        if (parts.length >= 2 && parts[0].toLowerCase() === genusLower) {
          results.push({
            koreanName: mapping[key],
            scientificName: key,
            isExactMatch: false,
            taxonomyClass: taxonomy[key]?.class || null
          });

          if (results.length >= limit) break;
        }
      }

      // 성능 경고 (많은 결과)
      if (results.length >= GENUS_SEARCH_WARNING_THRESHOLD) {
        console.warn(`[Performance] 속명 검색 결과가 많습니다: ${results.length}개 (속명: ${normalizedGenus})`);
        console.warn(`[Performance] 페이지네이션을 사용하여 렌더링 부하를 줄입니다.`);
      }

      return results;
    };
  }, [mappingData, sortedScientificNames]);

  // 정확한 국명에서 학명 조회
  const getScientificName = useMemo(() => {
    return (koreanName: string): string | null => {
      if (!mappingData) return null;
      const mapping = mappingData.koreanToScientific || mappingData.mappings || {};
      const normalized = koreanName.trim();

      // 1. 정확 매칭 시도 (O(1))
      if (mapping[normalized]) {
        const result = mapping[normalized];
        // Handle both string and ScientificNameEntry[] types
        return typeof result === 'string' ? result : result[0]?.scientific || null;
      }

      // 2. 공백 제거 후 매칭 시도 (O(1) - 캐시 활용)
      const noSpace = normalized.replace(/\s+/g, '').toLowerCase();
      return noSpaceMapping.get(noSpace) || null;
    };
  }, [mappingData, noSpaceMapping]);

  // 정확한 학명에서 국명 조회 (역방향)
  const getKoreanName = useMemo(() => {
    return (scientificName: string): string | null => {
      if (!mappingData) return null;
      const mapping = mappingData.scientificToKorean || {};
      return mapping[scientificName] || null;
    };
  }, [mappingData]);

  // 국명인지 확인 (한글 포함 여부)
  const isKoreanName = (input: string): boolean => {
    return /[가-힣]/.test(input);
  };

  // 자동 변환 (국명이면 학명으로 변환)
  const autoConvert = (input: string): string => {
    if (!isKoreanName(input)) return input;

    const scientificName = getScientificName(input.trim());
    return scientificName || input;
  };

  // 커서 위치에서 현재 단어 추출
  const getCurrentWord = (text: string, cursorPos: number) => {
    // 커서 앞뒤로 단어 경계 찾기
    const beforeCursor = text.slice(0, cursorPos);
    const afterCursor = text.slice(cursorPos);

    // 커서 앞에서 가장 가까운 구분자 찾기 (쉼표, 줄바꿈, 공백)
    const beforeMatch = beforeCursor.match(/[,\n\s]([^,\n\s]*)$/);
    const beforeWord = beforeMatch ? beforeMatch[1] : beforeCursor;

    // 커서 뒤에서 가장 가까운 구분자 찾기
    const afterMatch = afterCursor.match(/^([^,\n\s]*)/);
    const afterWord = afterMatch ? afterMatch[1] : '';

    const currentWord = beforeWord + afterWord;
    const wordStart = cursorPos - beforeWord.length;
    const wordEnd = cursorPos + afterWord.length;

    return {
      word: currentWord.trim(),
      start: wordStart,
      end: wordEnd
    };
  };

  // 텍스트에서 특정 위치의 단어를 교체
  const replaceWordAtPosition = (text: string, newWord: string, wordStart: number, wordEnd: number): string => {
    return text.slice(0, wordStart) + newWord + text.slice(wordEnd);
  };

  return {
    isLoading,
    isReady: !isLoading && mappingData !== null,
    totalMappings: mappingData?.metadata.totalMappings || 0,
    mappingData, // 추가: 속명 전처리용 매핑 데이터 노출
    searchKoreanNames,
    searchScientificNames, // 추가: 학명 검색
    searchByGenus, // 추가: 속명으로 모든 종 검색
    getScientificName,
    getKoreanName, // 추가: 학명 → 국명
    isKoreanName,
    autoConvert,
    getCurrentWord,
    replaceWordAtPosition
  };
}