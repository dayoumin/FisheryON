/**
 * useTypoDetectionLazy - Phase 2: Lazy Loading 버전
 *
 * 특징:
 * - 초기 로딩: manifest.json (3.5KB)만 로드
 * - 검색 시: 해당 알파벳 파일만 동적 로드 (~2MB)
 * - 이후: IndexedDB 캐싱으로 즉시 사용
 *
 * 성능:
 * - 초기 로딩: 46MB → 3.5KB (99.99% 감소)
 * - 첫 검색: ~2초 지연 (2MB 로드)
 * - 이후 검색: 즉시 (캐싱)
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { ColTypoIndex } from './useTypoDetection';

interface AlphabetManifest {
  version: string;
  algorithm: string;
  createdAt: string;
  source: string;
  totalSpecies: number;
  totalKeys: number;
  flatKeys?: number;
  nestedKeys?: number;
  alphabet: Record<string, {
    keys: number;
    species: number;
    fileSize: number;
    url: string;
  }>;
}

interface AlphabetIndexData {
  letter: string;
  keys: number;
  species: number;
  index: ColTypoIndex['index'];
}

// IndexedDB 캐시 키
const DB_NAME = 'ColTypoIndexLazyDB';
const DB_VERSION = 1;
const STORE_NAME = 'alphabetIndex';

async function openLazyDB(): Promise<IDBDatabase> {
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

async function getCachedAlphabet(letter: string): Promise<AlphabetIndexData | null> {
  try {
    const db = await openLazyDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.get(letter);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  } catch (error) {
    console.warn(`IndexedDB 캐시 읽기 실패 (${letter}):`, error);
    return null;
  }
}

async function saveCachedAlphabet(letter: string, data: AlphabetIndexData): Promise<void> {
  try {
    const db = await openLazyDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.put(data, letter);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (error) {
    console.warn(`IndexedDB 캐시 저장 실패 (${letter}):`, error);
  }
}

export function useTypoDetectionLazy() {
  const [manifest, setManifest] = useState<AlphabetManifest | null>(null);
  const [isManifestLoading, setIsManifestLoading] = useState(true);
  const [alphabetCache, setAlphabetCache] = useState<Map<string, AlphabetIndexData>>(new Map());
  const [loadingLetters, setLoadingLetters] = useState<Set<string>>(new Set());

  // Track in-flight loading promises to avoid busy-wait
  const loadingPromises = useRef<Map<string, Promise<AlphabetIndexData | null>>>(new Map());

  // 1단계: Manifest 로드 (초기 1회만)
  useEffect(() => {
    const loadManifest = async () => {
      try {
        const MANIFEST_URL = process.env.NEXT_PUBLIC_COL_MANIFEST_URL || '/data/typo-index/manifest.json';
        console.log(`📋 Manifest 로딩 중 (3.5KB): ${MANIFEST_URL}`);

        const response = await fetch(MANIFEST_URL);
        if (!response.ok) {
          throw new Error(`Manifest 로드 실패: ${response.status}`);
        }

        const data: AlphabetManifest = await response.json();
        setManifest(data);

        const alphabetCount = Object.keys(data.alphabet).length;
        console.log(`✅ Manifest 로드 완료: ${alphabetCount}개 알파벳, ${data.totalSpecies.toLocaleString()}개 학명`);
        console.log(`💡 검색 시 필요한 알파벳 파일만 자동 로드됩니다`);
      } catch (error) {
        console.error('❌ Manifest 로드 실패:', error);
        setManifest(null);
      } finally {
        setIsManifestLoading(false);
      }
    };

    loadManifest();
  }, []);

  // 2단계: 알파벳 파일 동적 로드
  const loadAlphabetIndex = useCallback(async (letter: string): Promise<AlphabetIndexData | null> => {
    letter = letter.toLowerCase();

    // 이미 로드됨
    const cached = alphabetCache.get(letter);
    if (cached !== undefined) {
      return cached;
    }

    // 로딩 중 - return existing promise instead of busy-wait
    const existingPromise = loadingPromises.current.get(letter);
    if (existingPromise) {
      console.log(`⏳ 알파벳 ${letter.toUpperCase()} 로딩 대기 중...`);
      return existingPromise;
    }

    if (!manifest) {
      console.warn('⚠️ Manifest 로드되지 않음');
      return null;
    }

    if (!manifest.alphabet[letter]) {
      console.warn(`⚠️ 알파벳 ${letter.toUpperCase()} 데이터 없음`);
      return null;
    }

    // 로딩 시작 - create and store promise to avoid concurrent loads
    const loadPromise = (async (): Promise<AlphabetIndexData | null> => {
      setLoadingLetters(prev => new Set(prev).add(letter));

      try {
      // 1. 캐시 확인
      const cached = await getCachedAlphabet(letter);
      if (cached) {
        console.log(`✅ 알파벳 ${letter.toUpperCase()} 캐시 로드: ${cached.species.toLocaleString()}개 학명`);
        setAlphabetCache(prev => new Map(prev).set(letter, cached));
        setLoadingLetters(prev => {
          const next = new Set(prev);
          next.delete(letter);
          return next;
        });
        return cached;
      }

      // 2. 네트워크에서 로드
      const url = manifest.alphabet[letter].url;
      const sizeMB = (manifest.alphabet[letter].fileSize / 1024 / 1024).toFixed(2);
      console.log(`📥 알파벳 ${letter.toUpperCase()} 다운로드 중 (${sizeMB}MB): ${url}`);

      const startTime = performance.now();
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: AlphabetIndexData = await response.json();
      const loadTime = performance.now() - startTime;

      console.log(`✅ 알파벳 ${letter.toUpperCase()} 로드 완료 (${loadTime.toFixed(0)}ms): ${data.species.toLocaleString()}개 학명`);

      // 3. 캐시 저장
      await saveCachedAlphabet(letter, data);

      // 4. 메모리 캐시 업데이트
      setAlphabetCache(prev => new Map(prev).set(letter, data));
      setLoadingLetters(prev => {
        const next = new Set(prev);
        next.delete(letter);
        return next;
      });

        return data;
      } catch (error) {
        console.error(`❌ 알파벳 ${letter.toUpperCase()} 로드 실패:`, error);
        setLoadingLetters(prev => {
          const next = new Set(prev);
          next.delete(letter);
          return next;
        });
        return null;
      }
    })();

    // Store promise and clean up when done
    loadingPromises.current.set(letter, loadPromise);

    try {
      return await loadPromise;
    } finally {
      loadingPromises.current.delete(letter);
    }
  }, [manifest, alphabetCache]);

  // 3단계: 검색키로 버킷 조회
  const getBucketByKey = useCallback(async (searchKey: string) => {
    if (!searchKey || searchKey.length < 3) return null;

    const firstLetter = searchKey[0].toLowerCase();

    // 알파벳 인덱스 로드 (필요 시)
    const alphabetData = await loadAlphabetIndex(firstLetter);
    if (!alphabetData) {
      return null;
    }

    // 버킷 반환
    return alphabetData.index[searchKey] || null;
  }, [loadAlphabetIndex]);

  // 4단계: 상태 반환
  return {
    isReady: !isManifestLoading && manifest !== null,
    isLoading: isManifestLoading,
    manifest,
    alphabetCache,
    loadingLetters: Array.from(loadingLetters),
    loadAlphabetIndex,
    getBucketByKey
  };
}
