'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { COMMON_GENUS_ABBR } from '@/app/lib/name-preprocessing';
import { damerauLevenshtein } from '@/app/lib/damerau-levenshtein';

// v2 인덱스 타입 정의 (2차 해싱 지원) - Export for lazy loading hook
export type BucketType = 'flat' | 'nested';

export interface FlatBucket {
  type: 'flat';
  names: string[];
}

export interface NestedBucket {
  type: 'nested';
  count: number;
  index: Record<string, string[]>; // 2차 키 -> 학명 배열
}

export type IndexBucket = FlatBucket | NestedBucket;

export interface ColTypoIndex {
  metadata: {
    source: string;
    createdAt: string;
    totalSpecies: number;
    indexedSpecies: number;
    totalKeys?: number;
    avgBucketSize?: number;
    maxBucketSize?: number;
    version?: string; // v2 필드
    flatKeys?: number; // v2 필드
    nestedKeys?: number; // v2 필드
    worstCaseBefore?: number; // v2 필드
    worstCaseAfter?: number; // v2 필드
    improvement?: number; // v2 필드
  };
  // Fix: Allow undefined for missing buckets (used in if (!bucket) checks)
  index: Record<string, IndexBucket | undefined>; // v2: 검색키 -> flat/nested 버킷
}

interface TypoSuggestion {
  scientificName: string;
  editDistance: number;
  confidence: 'high' | 'medium' | 'low'; // 편집거리 기반 신뢰도
}

interface TypoDetectionResult {
  isTypo: boolean;
  suggestions: TypoSuggestion[];
  searchKey?: string;
  candidatesCount?: number;
}

// IndexedDB 캐시 함수들
const DB_NAME = 'ColTypoIndexDB';
const DB_VERSION = 1;
const STORE_NAME = 'typoIndex';
const CACHE_KEY = 'col-typo-index';

// 환경변수 기반 튜닝 값 (없으면 안전한 기본값 사용)
// Next.js에서는 빌드 타임에 process.env.NEXT_PUBLIC_* 가 치환되므로
// 동적 키 접근이 아니라 정적 참조를 사용해야 함.
const envNum = (v: string | undefined, d: number) => {
  const n = v !== undefined && v !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : d;
};

// THRESHOLD_RATIO는 getDynamicThreshold 함수에서 하드코딩됨 (0.20/0.15)
const SHORT_MIN = envNum(process.env.NEXT_PUBLIC_TYPO_SHORT_MIN, 2);
const KEYDIST_MAX = envNum(process.env.NEXT_PUBLIC_TYPO_KEYDIST_MAX, 2);
const GENUS_KEYS_MAX = envNum(process.env.NEXT_PUBLIC_TYPO_GENUS_KEYS_MAX, 2000);
const FAST_PREFIX3_CAND_MAX = envNum(process.env.NEXT_PUBLIC_TYPO_FAST_PREFIX3_CAND_MAX, 400);
const PREFIX2_KEYS_MAX = envNum(process.env.NEXT_PUBLIC_TYPO_PREFIX2_KEYS_MAX, 500);
const PREFIX2_CAND_MAX = envNum(process.env.NEXT_PUBLIC_TYPO_PREFIX2_CAND_MAX, 200);
const TIME_BUDGET_MS = envNum(process.env.NEXT_PUBLIC_TYPO_TIME_BUDGET_MS, 0); // 0 = 비활성

async function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
}

// 캐시 삭제를 위한 별도 유틸리티 함수
async function deleteCachedIndexData(): Promise<void> {
  try {
    const db = await openIndexedDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.delete(CACHE_KEY);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (error) {
    console.warn('IndexedDB 캐시 삭제 실패:', error);
  }
}

async function getCachedIndexData(): Promise<ColTypoIndex | null> {
  try {
    const db = await openIndexedDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.get(CACHE_KEY);
      request.onerror = () => reject(request.error);
      request.onsuccess = async () => {
        const result = request.result;
        if (result && (result.data || result.payload)) {
          // 캐시된 데이터 사용 (자동 삭제 정책 적용 예정)
          // 새로운 압축 형식 처리
          if (result.format === 'gzip' && result.payload) {
            try {
              console.log('압축된 데이터 해제 중..');
              const startTime = performance.now();

              // gzip 압축 해제
              const stream = new Blob([result.payload]).stream();
              const decompressionStream = new DecompressionStream('gzip');
              const decompressedStream = stream.pipeThrough(decompressionStream);
              const decompressedText = await new Response(decompressedStream).text();
              const data = JSON.parse(decompressedText);

              const endTime = performance.now();
              console.log(`압축 해제 완료: ${(endTime - startTime).toFixed(0)}ms`);
              console.log(`용량 복원: ${(result.compressedSize / 1024 / 1024).toFixed(1)}MB → ${(result.originalSize / 1024 / 1024).toFixed(1)}MB`);

              resolve(data);
            } catch (compressionError) {
              console.warn('압축 해제 실패, 캐시 삭제:', compressionError);
              // 별도 트랜잭션에서 삭제 실행
              deleteCachedIndexData();
              resolve(null);
            }
          }
          // 이전 비압축 형식 (호환성)
          else if (result.data) {
            console.log('기존 비압축 캐시 데이터 로드');
            resolve(result.data);
          }
          // 새로운 비압축 형식
          else if (result.format === 'json' && result.payload) {
            console.log('기존 비압축 캐시 데이터 로드');
            resolve(result.payload);
          } else {
            resolve(null);
          }
        } else {
          resolve(null);
        }
      };
    });
  } catch (error) {
    console.warn('IndexedDB 캐시 읽기 실패:', error);
    return null;
  }
}

// 저장공간 체크 및 영구 권한 요청
async function checkStorageAndRequestPersist(): Promise<boolean> {
  try {
    // 1. 저장공간 사용 확인
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      const availableSpace = (estimate.quota || 0) - (estimate.usage || 0);
      const requiredSpace = 30 * 1024 * 1024; // 30MB (실제 15MB + 여유분)

      console.log(`저장공간 체크: 사용가능 ${(availableSpace / 1024 / 1024).toFixed(1)}MB / 필요 ${(requiredSpace / 1024 / 1024).toFixed(1)}MB`);

      if (availableSpace < requiredSpace) {
        console.warn('충분한 저장공간 부족, 캐시 건너뛰기');
        return false;
      }
    }

    // 2. 영구 권한 요청 (브라우저 방침)
    if ('storage' in navigator && 'persist' in navigator.storage) {
      const persistent = await navigator.storage.persist();
      if (persistent) {
        console.log('영구 권한 승인: 데이터가 자동 삭제되지 않습니다.');
      } else {
        console.log('충분한 영구 권한 거부: 저장공간 부족시 데이터가 삭제될 수 있습니다.');
      }
    }

    return true;
  } catch (error) {
    console.warn('저장공간 체크 실패:', error);
    return true; // 체크 실패해도 캐시 시도
  }
}

// 캐시 업데이트 중복 방지 플래그
let isCacheUpdateInProgress = false;

// 새로운 학명을 캐시에 추가하는 함수
async function addSpeciesToCache(speciesNames: string[]): Promise<void> {
  if (!speciesNames.length) return;

  // 동시성 방지: 다른 업데이트 중이면 대기
  if (isCacheUpdateInProgress) {
    console.log('다른 캐시 업데이트 진행 중 - 대기');
    return;
  }

  isCacheUpdateInProgress = true;

  try {
    const db = await openIndexedDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    // 기존 캐시 데이터 로드
    const request = store.get(CACHE_KEY);

    return new Promise((resolve, reject) => {
      request.onsuccess = async () => {
        try {
          const result = request.result;
          if (!result || !result.data && !result.payload) {
            console.log('캐시 데이터 없음 - 새 학명 추가 건너뛰기');
            resolve();
            return;
          }

          let indexData: ColTypoIndex;

          // 압축된 데이터 해제
          if (result.format === 'gzip' && result.payload) {
            const stream = new Blob([result.payload]).stream();
            const decompressionStream = new DecompressionStream('gzip');
            const decompressedStream = stream.pipeThrough(decompressionStream);
            const decompressedText = await new Response(decompressedStream).text();
            indexData = JSON.parse(decompressedText);
          } else if (result.data) {
            indexData = result.data;
          } else if (result.format === 'json' && result.payload) {
            indexData = result.payload;
          } else {
            console.log('캐시 형식 불명 - 새 학명 추가 건너뛰기');
            resolve();
            return;
          }

          // 새로운 학명들을 인덱스에 추가 (배치 처리)
          let added = 0;
          const uniqueSpecies = Array.from(new Set(speciesNames)); // 중복 제거

          for (const species of uniqueSpecies) {
            if (addSpeciesToIndex(indexData, species)) {
              added++;
            }
          }

          if (added > 0) {
            console.log(`신규 캐시 학명 ${added}개 추가`);
            // 업데이트된 데이터 다시 저장
            await saveCachedIndexData(indexData);
          }

          resolve();
        } catch (error) {
          console.error('캐시 업데이트 중 오류:', error);
          reject(error);
        }
      };

      request.onerror = () => {
        console.error('캐시 읽기 실패:', request.error);
        reject(request.error);
      };

      // 트랜잭션 완료 이벤트 처리
      transaction.oncomplete = () => {
        console.log('IndexedDB 트랜잭션 완료');
      };

      transaction.onerror = () => {
        console.error('IndexedDB 트랜잭션 오류:', transaction.error);
        reject(transaction.error);
      };
    });
  } catch (error) {
    console.error('새 학명 캐시 추가 실패:', error);
  } finally {
    // 중복 해제
    isCacheUpdateInProgress = false;
  }
}

// 학명을 인덱스에 추가하는 헬퍼 함수
function addSpeciesToIndex(indexData: ColTypoIndex, scientificName: string): boolean {
  try {
    // 입력 검증 강화
    if (!scientificName || typeof scientificName !== 'string') {
      return false;
    }

    const cleanName = scientificName.toLowerCase().trim();

    // 학명형식 검증
    if (cleanName.length < 6 || !cleanName.includes(' ')) {
      return false;
    }

    // 특수문자나 숫자가 포함된 경우 제외
    if (!/^[a-z\s]+$/.test(cleanName)) {
      return false;
    }

    const parts = cleanName.split(/\s+/); // 연속 공백 처리
    if (parts.length < 2) return false;

    const genus = parts[0];
    const species = parts[1];

    // 속명과 종명 길이 검증
    if (genus.length < 3 || species.length < 3) {
      return false;
    }

    // 첫 글자 알파벳인지 확인
    if (!/^[a-z]/.test(genus) || !/^[a-z]/.test(species)) {
      return false;
    }

    // 검색키 생성 (기존 로직과 동일)
    const searchKey = genus.substring(0, 3) + species.substring(species.length - 3);

    // 원본 상태로 저장 (캐피털라이징 보존)
    const originalName = scientificName.trim();

    // v2: flat/nested 버킷 처리
    let bucket = indexData.index[searchKey];

    if (!bucket) {
      // 버킷이 없으면 새로 생성 (flat으로 시작)
      bucket = {
        type: 'flat',
        names: [originalName]
      };
      indexData.index[searchKey] = bucket;
      indexData.metadata.totalSpecies++;
      indexData.metadata.createdAt = new Date().toISOString();
      return true;
    }

    // flat 버킷 처리
    if (bucket.type === 'flat') {
      const existsAlready = bucket.names.some(
        (existing: string) => existing.toLowerCase() === cleanName
      );

      if (!existsAlready) {
        bucket.names.push(originalName);
        indexData.metadata.totalSpecies++;
        indexData.metadata.createdAt = new Date().toISOString();
        return true;
      }
    }

    // nested 버킷 처리
    if (bucket.type === 'nested') {
      const secondaryKey = originalName.substring(0, 6).toLowerCase();

      if (!bucket.index[secondaryKey]) {
        bucket.index[secondaryKey] = [];
      }

      const existsAlready = bucket.index[secondaryKey].some(
        (existing: string) => existing.toLowerCase() === cleanName
      );

      if (!existsAlready) {
        bucket.index[secondaryKey].push(originalName);
        bucket.count++;
        indexData.metadata.totalSpecies++;
        indexData.metadata.createdAt = new Date().toISOString();
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error('학명 인덱스 추가 실패:', error);
    return false;
  }
}

// 압축된 상태로 저장
async function saveCachedIndexData(data: ColTypoIndex): Promise<void> {
  try {
    // 저장공간 체크
    const canStore = await checkStorageAndRequestPersist();
    if (!canStore) {
      console.log('저장공간 부족으로 캐시를 건너뜁니다.');
      return;
    }

    // gzip 압축 지원 여부 확인
    const supportsCompression = 'CompressionStream' in window && 'DecompressionStream' in window;

    let cacheData;
    if (supportsCompression) {
      // gzip으로 압축하여 저장 (45MB → 12-15MB)
      console.log('압축 데이터를 압축하여 저장 중..');
      const jsonString = JSON.stringify(data);
      const originalBlob = new Blob([jsonString]);
      const originalSize = originalBlob.size;

      const stream = originalBlob.stream();
      const compressionStream = new CompressionStream('gzip');
      const compressedStream = stream.pipeThrough(compressionStream);
      const compressedArrayBuffer = await new Response(compressedStream).arrayBuffer();
      const compressedData = new Uint8Array(compressedArrayBuffer);

      cacheData = {
        format: 'gzip',
        payload: compressedData,
        timestamp: Date.now(),
        version: data.metadata.createdAt,
        originalSize: originalSize,
        compressedSize: compressedData.length
      };

      console.log(`압축 완료: ${(originalSize / 1024 / 1024).toFixed(1)}MB → ${(compressedData.length / 1024 / 1024).toFixed(1)}MB (${((1 - compressedData.length / originalSize) * 100).toFixed(1)}% 압축)`);
    } else {
      // 압축 미지원 브라우저 비압축 저장
      console.log('비압축 상태로 저장 (브라우저가 압축을 지원하지 않음)');
      cacheData = {
        format: 'json',
        payload: data,
        timestamp: Date.now(),
        version: data.metadata.createdAt
      };
    }

    // 압축 작업 완료 후 트랜잭션 생성
    const db = await openIndexedDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.put(cacheData, CACHE_KEY);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (error) {
    console.warn('IndexedDB 캐시 저장 실패:', error);
    // 캐시 저장 실패해도 기능은 정상 작동
  }
}

export function useTypoDetection() {
  const [indexData, setIndexData] = useState<ColTypoIndex | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 인덱스 데이터 로드 (IndexedDB 캐시 포함)
  useEffect(() => {
    const loadIndexData = async () => {
      try {
        // 1단계: IndexedDB에서 캐시된 데이터 확인
        const cachedData = await getCachedIndexData();
        if (cachedData) {
          setIndexData(cachedData);
          const keyCount = cachedData.metadata.totalKeys || (cachedData.metadata.flatKeys || 0) + (cachedData.metadata.nestedKeys || 0);
          console.log(`기존 CoL 오타 검출 인덱스 로드 (캐시): ${keyCount.toLocaleString()}개 키, ${cachedData.metadata.totalSpecies.toLocaleString()}개 학명 (v${cachedData.metadata.version || '1.0'})`);
          setIsLoading(false);
          return;
        }

        // 2단계: 캐시가 없으면 네트워크에서 다운로드 (v2 인덱스 사용)
        const INDEX_URL = process.env.NEXT_PUBLIC_COL_INDEX_URL || '/data/col-typo-index-v2.json';
        console.log(`새로운 CoL 오타 검출 인덱스 다운로드 중.. (45MB, 최초 1분): ${INDEX_URL}`);
        // URL 쿼리/로컬스토리지로 임시 오버라이드 허용(colIndexUrl)
        let __override = '';
        if (typeof window !== 'undefined') {
          try {
            const q = new URL(window.location.href).searchParams.get('colIndexUrl');
            if (q) {
              localStorage.setItem('COL_INDEX_URL', q);
              __override = q;
            } else {
              __override = localStorage.getItem('COL_INDEX_URL') || '';
            }
          } catch {}
        }
        const __finalUrl = __override || INDEX_URL;
        try { console.log(`CoL 인덱스 다운로드 URL: ${__finalUrl}`); } catch {}
        const response = await fetch(__finalUrl);
        if (response.ok) {
          const data: ColTypoIndex = await response.json();

          // 3단계: IndexedDB에 캐시 저장
          await saveCachedIndexData(data);

          setIndexData(data);
          const keyCount = data.metadata.totalKeys || (data.metadata.flatKeys || 0) + (data.metadata.nestedKeys || 0);
          console.log(`새로운 CoL 오타 검출 인덱스 다운로드 완료: ${keyCount.toLocaleString()}개 키, ${data.metadata.totalSpecies.toLocaleString()}개 학명 (v${data.metadata.version || '1.0'})`);
          console.log('다음 방문시에는 즉시 로드됩니다');
        } else {
          console.warn('충분한 CoL 오타 검출 인덱스를 로드할 수 없습니다.');
          console.warn('힌트: 공용 파일 배포에 포함되지 않으므로 NEXT_PUBLIC_COL_INDEX_URL 환경변수로 CDN/외부 URL을 지정하세요.');
        }
      } catch (error) {
        console.error('오타 검출 인덱스 로드 실패:', error);
        // 사용자에게는 기능 비활성화를 명확히 표시
        setIndexData(null);
      } finally {
        setIsLoading(false);
      }
    };

    loadIndexData();
  }, []);

  // 편집거리 계산 (최적화된 버전)
  const calculateEditDistance = useMemo(() => {
    return (str1: string, str2: string): number => {
      const len1 = str1.length;
      const len2 = str2.length;

      // 빈 문자열 처리
      if (len1 === 0) return len2;
      if (len2 === 0) return len1;

      // 짧은 문자열을 두번째로 (성능 향상)
      if (len1 < len2) return calculateEditDistance(str2, str1);

      // 1차원 배열로 메모리 최적화
      let prev = Array(len2 + 1).fill(0).map((_, i) => i);

      for (let i = 1; i <= len1; i++) {
        const curr = [i];
        for (let j = 1; j <= len2; j++) {
          const cost = str1[i - 1].toLowerCase() === str2[j - 1].toLowerCase() ? 0 : 1;
          curr[j] = Math.min(
            prev[j] + 1,        // 삭제
            curr[j - 1] + 1,    // 삽입
            prev[j - 1] + cost  // 치환
          );
        }
        prev = curr;
      }

      return prev[len2];
    };
  }, []);

  // v2: 버킷에서 학명 목록 추출 (flat/nested 대응)
  const getNamesFromBucket = useCallback((bucket: IndexBucket, secondaryKey?: string): string[] => {
    if (bucket.type === 'flat') {
      return bucket.names;
    }

    // nested 버킷
    if (secondaryKey) {
      // 2차 키가 지정된 경우 해당 부분만 반환
      return bucket.index[secondaryKey] || [];
    }

    // 2차 키가 없으면 전체 반환 (성능 주의!)
    const allNames: string[] = [];
    for (const names of Object.values(bucket.index)) {
      allNames.push(...names);
    }
    return allNames;
  }, []);

  // 2차 키 생성 (nested 버킷용)
  const generateSecondaryKey = (scientificName: string): string => {
    // Normalize whitespace: trim and replace multiple spaces with single space
    const normalized = scientificName.trim().replace(/\s+/g, ' ');
    return normalized.substring(0, 6).toLowerCase(); // 앞 6글자
  };

  // 검색키 생성
  const generateSearchKey = (scientificName: string): string | null => {
    const parts = scientificName.trim().split(/\s+/);
    if (parts.length < 2) return null;

    const genus = parts[0];
    const species = parts[1];

    // 속명과 종명이 모두 3글자 이상이어야 함
    if (genus.length < 3 || species.length < 3) return null;

    return genus.substring(0, 3).toLowerCase() +
           species.substring(species.length - 3).toLowerCase();
  };

  // 신뢰도 계산
  const getConfidence = (editDistance: number, nameLength: number): 'high' | 'medium' | 'low' => {
    const ratio = editDistance / nameLength;

    if (ratio <= 0.1) return 'high';    // 10% 이하 차이
    if (ratio <= 0.25) return 'medium'; // 25% 이하 차이
    return 'low';                       // 25% 초과 차이
  };

  // 편집거리(전치 지원) - Damerau-Levenshtein OSA (app/lib/damerau-levenshtein.ts 사용)
  const calcDL = useCallback((a: string, b: string): number => {
    return damerauLevenshtein(a, b);
  }, []);

  // 동적 임계값 (짧은 입력 보완) - Phase 1 개선: 짧은 학명에 더 관대하게
  const getDynamicThreshold = (len: number): number => {
    // 짧은 학명 (< 10자): 20% 허용, 긴 학명 (>= 10자): 15% 허용
    const ratio = len < 10 ? 0.20 : 0.15;
    const base = Math.floor(len * ratio);
    const lowerBound = len < 10 ? SHORT_MIN : 1;
    return Math.min(3, Math.max(lowerBound, base));
  };

  // 2+2 키 기반 확장 검색 (짧은 학명 지원)
  const prefix2Cache = useRef<Map<string, string[]>>(new Map());
  const suffix2Cache = useRef<Map<string, string[]>>(new Map());
  const genus3KeysCache = useRef<Map<string, string[]>>(new Map());
  const genus3SpeciesFirst3Cache = useRef<Map<string, string[]>>(new Map());

  const ensureGenus3Keys = useCallback((g3: string): string[] => {
    if (!indexData) return [];
    if (!genus3KeysCache.current.has(g3)) {
      const keys: string[] = [];
      for (const key of Object.keys(indexData.index)) {
        if (key.startsWith(g3)) keys.push(key);
        if (keys.length >= GENUS_KEYS_MAX) break; // safety cap
      }
      genus3KeysCache.current.set(g3, keys);
    }
    return genus3KeysCache.current.get(g3) ?? [];
  }, [indexData]);

  const ensureGenus3SpeciesFirst3 = useCallback((genusExact: string, spFirst3: string): string[] => {
    if (!indexData) return [];
    const g3 = genusExact.substring(0, 3).toLowerCase();
    const cacheKey = `${g3}|${spFirst3}`;
    if (!genus3SpeciesFirst3Cache.current.has(cacheKey)) {
      const keys = ensureGenus3Keys(g3);
      const names: string[] = [];
      for (const key of keys) {
        const bucket = indexData.index[key];
        if (!bucket) continue;

        // v2: flat/nested 버킷에서 전체 학명 추출
        const list = getNamesFromBucket(bucket);
        for (let i = 0; i < list.length && names.length < FAST_PREFIX3_CAND_MAX; i++) {
          const name = list[i];
          const parts = name.split(/\s+/);
          if (parts.length >= 2 &&
              parts[0].toLowerCase() === genusExact.toLowerCase() &&
              parts[1].toLowerCase().startsWith(spFirst3)) {
            names.push(name);
          }
        }
        if (names.length >= FAST_PREFIX3_CAND_MAX) break;
      }
      genus3SpeciesFirst3Cache.current.set(cacheKey, names);
    }
    return genus3SpeciesFirst3Cache.current.get(cacheKey) ?? [];
  }, [indexData, ensureGenus3Keys, getNamesFromBucket]);

  const collectCandidatesBy2x2 = useCallback((genus: string, species: string): string[] => {
    if (!indexData) return [];
    const currentIndex = indexData.index;
    const gp2 = genus.substring(0, 2).toLowerCase();
    const ss2 = species.substring(species.length - 2).toLowerCase();
    const result = new Set<string>();

    const tryAddFromKeys = (keys: string[]) => {
      for (const key of keys) {
        const bucket = currentIndex[key];
        if (!bucket) continue;

        // v2: flat/nested 버킷에서 전체 학명 추출
        const list = getNamesFromBucket(bucket);
        for (let i = 0; i < list.length && result.size < 200; i++) result.add(list[i]);
        if (result.size >= 200) break;
      }
    };

    const ensurePrefix2 = () => {
      if (!prefix2Cache.current.has(gp2)) {
        const keys: string[] = [];
        for (const key of Object.keys(currentIndex)) {
          if (key.startsWith(gp2)) keys.push(key);
          if (keys.length >= PREFIX2_KEYS_MAX) break;
        }
        prefix2Cache.current.set(gp2, keys);
      }
      return prefix2Cache.current.get(gp2) ?? [];
    };

    const ensureSuffix2 = () => {
      if (!suffix2Cache.current.has(ss2)) {
        const keys: string[] = [];
        for (const key of Object.keys(currentIndex)) {
          if (key.endsWith(ss2)) keys.push(key);
          if (keys.length >= PREFIX2_KEYS_MAX) break;
        }
        suffix2Cache.current.set(ss2, keys);
      }
      return suffix2Cache.current.get(ss2) ?? [];
    };

    const pKeys = ensurePrefix2();
    const sKeys = ensureSuffix2();
    const sSet = new Set(sKeys);
    const both: string[] = [];
    for (const k of pKeys) { if (sSet.has(k)) { both.push(k); if (both.length >= PREFIX2_CAND_MAX) break; } }
    if (both.length > 0) tryAddFromKeys(both);
    if (result.size < Math.min(60, PREFIX2_CAND_MAX)) tryAddFromKeys(pKeys.slice(0, PREFIX2_CAND_MAX));
    if (result.size < Math.min(120, PREFIX2_CAND_MAX * 2)) tryAddFromKeys(sKeys.slice(0, PREFIX2_CAND_MAX));
    return Array.from(result);
  }, [indexData, getNamesFromBucket]);

  // 오타 검출 실행 (개선된 버전 - 전단계 매치 + 동적 임계값)
  const detectTypos = useMemo(() => {
    return (scientificName: string): TypoDetectionResult => {
      const start = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (!indexData || !scientificName.trim()) {
        return { isTypo: false, suggestions: [] };
      }

      let cleanInput = scientificName.trim();

      // 🔧 개선 1: 공백 제거 오타 처리 (Homosapiens → Homo sapiens)
      if (!cleanInput.includes(' ') && cleanInput.length >= 6) {
        // 두 번째 대문자 위치 찾기 (속명 끝)
        const secondCapitalIndex = cleanInput.slice(1).search(/[A-Z]/);
        if (secondCapitalIndex > 0) {
          cleanInput = cleanInput.slice(0, secondCapitalIndex + 1) + ' ' + cleanInput.slice(secondCapitalIndex + 1);
        }
      }

      // 🔧 개선 2: 특수문자 제거 후 매칭 (Bacillus sp. → Bacillus)
      // 종명이 sp./cf. 등인 경우 전체 학명 제외 (속명만으로는 검증 불가)
      const cleanForSearch = cleanInput
        .replace(/\s+(sp\.|cf\.|var\.|subsp\.|f\.|aff\.)(\s+|$)/gi, ' ')
        .trim();

      const parts = cleanForSearch.split(/\s+/);

      // 특수문자 제거 후 종명이 사라진 경우 (예: "Bacillus sp.")
      if (parts.length < 2) {
        return { isTypo: false, suggestions: [] };
      }

      let genus = parts[0];
      const species = parts[1];

      // 🔧 개선 3: 속명 약어 확장 (E. coli → Escherichia coli)
      if (genus.endsWith('.') && COMMON_GENUS_ABBR[genus]) {
        genus = COMMON_GENUS_ABBR[genus];
        cleanInput = genus + ' ' + species;
      }

      const searchKey = generateSearchKey(cleanInput);

      if (!searchKey) {
        if (genus.length >= 2 && species.length >= 2) {
          const expandedCandidates = collectCandidatesBy2x2(genus, species);

        // 시간 예산 가드
        if (TIME_BUDGET_MS > 0 && (((typeof performance !== 'undefined') ? performance.now() : Date.now()) - start) > TIME_BUDGET_MS) {
          return { isTypo: false, suggestions: [], searchKey: undefined, candidatesCount: 0 };
        }
        if (expandedCandidates.length === 0) {
            return { isTypo: false, suggestions: [] };
          }
          const dyn = getDynamicThreshold(cleanInput.length);
          const suggestions: TypoSuggestion[] = expandedCandidates
            .map(candidate => ({
              scientificName: candidate,
              editDistance: calcDL(cleanInput, candidate),
            }))
            .filter(item => item.editDistance <= dyn)
            .sort((a, b) => a.editDistance - b.editDistance)
            .slice(0, 5)
            .map(item => ({
              ...item,
              confidence: getConfidence(item.editDistance, cleanInput.length)
            }));
          return { isTypo: suggestions.length > 0, suggestions, candidatesCount: expandedCandidates.length };
        }
        return { isTypo: false, suggestions: [] };
      }

      // 1단계: 구조 기반 후보 필터링 (v2: 2차 해싱 지원)
      const bucket = indexData.index[searchKey];
      if (!bucket) {
        // 버킷이 없으면 유사 키 검색으로 이동
      } else {
        // v2: 2차 키 생성 (nested 버킷 최적화)
        const secondaryKey = generateSecondaryKey(cleanInput);
        const candidates = getNamesFromBucket(bucket, bucket.type === 'nested' ? secondaryKey : undefined);

        // 정확한 매치가 있는지 확인
        const exactMatch = candidates.find(candidate =>
          candidate.toLowerCase() === cleanInput.toLowerCase()
        );

        if (exactMatch) {
          const totalCount = bucket.type === 'flat' ? bucket.names.length : bucket.count;
          return { isTypo: false, suggestions: [], searchKey, candidatesCount: totalCount };
        }
      }

      // 시간 예산 가드
      if (TIME_BUDGET_MS > 0 && (((typeof performance !== 'undefined') ? performance.now() : Date.now()) - start) > TIME_BUDGET_MS) {
        return { isTypo: false, suggestions: [], searchKey, candidatesCount: 0 };
      }

      // 2단계: 전단계 접두사 검색 (성능 최적화 genus 기준 범위 필터링)
      const prefixMatches: TypoSuggestion[] = [];
      const genusPrefix = genus.substring(0, 3).toLowerCase();
      const spFirst3 = species.substring(0, Math.min(3, species.length)).toLowerCase();
      const fastNames = ensureGenus3SpeciesFirst3(genus, spFirst3);
      for (const name of fastNames) {
        prefixMatches.push({ scientificName: name, editDistance: calcDL(cleanInput, name), confidence: 'high' });
      }
      if (prefixMatches.length === 0) {
        for (const [key, bucketData] of Object.entries(indexData.index)) {
          if (!key.startsWith(genusPrefix)) continue;
          if (!bucketData) continue; // Skip undefined buckets

          // v2: flat/nested 버킷에서 전체 학명 추출
          const nameList = getNamesFromBucket(bucketData);
          for (const name of nameList) {
            const nameParts = name.split(/\s+/);
            if (nameParts.length < 2) continue;
            const nameGenus = nameParts[0];
            const nameSpecies = nameParts[1];
            if (nameGenus.toLowerCase() === genus.toLowerCase() &&
                nameSpecies.toLowerCase().startsWith(species.toLowerCase()) &&
                nameSpecies.length > species.length) {
              prefixMatches.push({ scientificName: name, editDistance: calcDL(cleanInput, name), confidence: 'high' });
            }
          }
        }
      }
      if (prefixMatches.length > 0) {
        const suggestions = prefixMatches
          .sort((a, b) => a.editDistance - b.editDistance)
          .slice(0, 5);

        return {
          isTypo: true,
          suggestions,
          searchKey,
          candidatesCount: prefixMatches.length
        };
      }

      // 버킷이 없거나 빈 경우: 유사한 키들 검색
      if (!bucket) {
        // 유사한 키들 검색 (옵션)
        const searchPrefix = searchKey.substring(0, 3);
        const searchSuffix = searchKey.substring(3);

        const keysInGenus = ensureGenus3Keys(searchPrefix);
        const similarKeys = keysInGenus
          .filter(key => {
            const keySuffix = key.substring(3);
            return keySuffix === searchSuffix || calcDL(key, searchKey) <= KEYDIST_MAX;
          })
          .map(key => ({ key, editDistance: calcDL(key, searchKey) }))
          .sort((a, b) => a.editDistance - b.editDistance)
          .slice(0, 5)
          .map(item => item.key);

        const expandedCandidates: string[] = [];
        similarKeys.forEach(key => {
          const keyBucket = indexData.index[key];
          if (!keyBucket) return;

          // v2: flat/nested 버킷에서 최대 10개 추출
          const names = getNamesFromBucket(keyBucket);
          expandedCandidates.push(...names.slice(0, 10));
        });

        // 시간 예산 가드
        if (TIME_BUDGET_MS > 0 && (((typeof performance !== 'undefined') ? performance.now() : Date.now()) - start) > TIME_BUDGET_MS) {
          return { isTypo: false, suggestions: [], searchKey, candidatesCount: 0 };
        }
        if (expandedCandidates.length === 0) {
          return { isTypo: false, suggestions: [], searchKey, candidatesCount: 0 };
        }

        // 2단계: 편집거리 계산 및 정렬 (동적 임계값 적용)
        const dynamicThreshold = getDynamicThreshold(cleanInput.length);

        const suggestions: TypoSuggestion[] = expandedCandidates
          .map(candidate => ({
            scientificName: candidate,
            editDistance: calcDL(cleanInput, candidate),
          }))
          .filter(item => item.editDistance <= dynamicThreshold) // 동적 임계값 적용
          .sort((a, b) => a.editDistance - b.editDistance)
          .slice(0, 5) // 최대 5개 제안
          .map(item => ({
            ...item,
            confidence: getConfidence(item.editDistance, cleanInput.length)
          }));

        return {
          isTypo: suggestions.length > 0,
          suggestions,
          searchKey,
          candidatesCount: expandedCandidates.length
        };
      }

      // 버킷이 있는 경우: 편집거리 계산 및 정렬 (동적 임계값 적용)
      const secondaryKey = generateSecondaryKey(cleanInput);
      const finalCandidates = getNamesFromBucket(bucket, bucket.type === 'nested' ? secondaryKey : undefined);
      const dynamicThreshold = getDynamicThreshold(cleanInput.length);

      const suggestions: TypoSuggestion[] = finalCandidates
        .map((candidate: string) => ({
          scientificName: candidate,
          editDistance: calcDL(cleanInput, candidate),
        }))
        .filter((item: { editDistance: number }) => item.editDistance <= dynamicThreshold)
        .sort((a: { editDistance: number }, b: { editDistance: number }) => a.editDistance - b.editDistance)
        .slice(0, 5)
        .map((item: { scientificName: string; editDistance: number }) => ({
          ...item,
          confidence: getConfidence(item.editDistance, cleanInput.length)
        }));

      const totalCount = bucket.type === 'flat' ? bucket.names.length : bucket.count;
      return {
        isTypo: suggestions.length > 0,
        suggestions,
        searchKey,
        candidatesCount: totalCount
      };
    };
  }, [indexData, collectCandidatesBy2x2, ensureGenus3Keys, ensureGenus3SpeciesFirst3, calcDL, getNamesFromBucket]);

  // 유틸리티: 학명 형식 검증
  const isValidScientificNameFormat = (input: string): boolean => {
    const parts = input.trim().split(/\s+/);
    return parts.length >= 2 &&
           parts[0].length >= 2 &&
           parts[1].length >= 2 &&
           /^[A-Za-z]/.test(parts[0]) &&
           /^[a-z]/.test(parts[1]);
  };

  return {
    isLoading,
    isReady: !isLoading && indexData !== null,
    indexMetadata: indexData?.metadata,
    detectTypos,
    isValidScientificNameFormat,
    calculateEditDistance,
    clearCache: deleteCachedIndexData,
    addSpeciesToCache
  };
}
