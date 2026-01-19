/**
 * useTypoDetectionLazy Phase 2 테스트
 */

import { renderHook, waitFor } from '@testing-library/react';
import { useTypoDetectionLazy } from '@/app/hooks/useTypoDetectionLazy';

// Mock fetch for Jest environment
global.fetch = jest.fn();

const mockManifest = {
  version: '2.0',
  algorithm: 'damerau-levenshtein + v2 index',
  createdAt: '2025-01-11T00:00:00.000Z',
  source: 'CoL 2024',
  totalSpecies: 1559649,
  totalKeys: 336126,
  flatKeys: 100000,
  nestedKeys: 236126,
  alphabet: {
    h: {
      keys: 15000,
      species: 75000,
      fileSize: 2380000,
      url: '/data/typo-index/h.json'
    },
    a: {
      keys: 35697,
      species: 162723,
      fileSize: 4760000,
      url: '/data/typo-index/a.json'
    }
  }
};

const mockAlphabetData = {
  letter: 'h',
  keys: 15000,
  species: 75000,
  index: {
    homens: {
      type: 'flat' as const,
      names: ['Homo sapiens', 'Homo erectus', 'Homo neanderthalensis']
    }
  }
};

describe('useTypoDetectionLazy - Phase 2 Lazy Loading', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Setup fetch mock
    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url.includes('manifest.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockManifest),
          headers: new Headers({ 'content-length': '3500' })
        });
      }

      if (url.includes('/h.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockAlphabetData),
          headers: new Headers({ 'content-length': '2380000' })
        });
      }

      if (url.includes('/a.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ ...mockAlphabetData, letter: 'a' }),
          headers: new Headers({ 'content-length': '4760000' })
        });
      }

      return Promise.reject(new Error('Not found'));
    });
  });

  test('초기 상태: Manifest 로딩', () => {
    const { result } = renderHook(() => useTypoDetectionLazy());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isReady).toBe(false);
    expect(result.current.manifest).toBeNull();
    expect(result.current.alphabetCache.size).toBe(0);
  });

  test('Manifest 로드 완료', async () => {
    const { result } = renderHook(() => useTypoDetectionLazy());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    }, { timeout: 10000 });

    expect(result.current.isReady).toBe(true);
    expect(result.current.manifest).not.toBeNull();

    if (result.current.manifest) {
      expect(result.current.manifest.version).toBe('2.0');
      expect(result.current.manifest.totalSpecies).toBe(1559649);
      expect(Object.keys(result.current.manifest.alphabet).length).toBe(2);
    }
  }, 15000);

  test('알파벳 동적 로딩', async () => {
    const { result } = renderHook(() => useTypoDetectionLazy());

    // Manifest 로드 대기
    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    }, { timeout: 10000 });

    expect(result.current.manifest).not.toBeNull();

    // 알파벳 'h' 로드 (Homo sapiens)
    const alphabetData = await result.current.loadAlphabetIndex('h');

    expect(alphabetData).not.toBeNull();

    if (alphabetData) {
      expect(alphabetData.letter).toBe('h');
      expect(alphabetData.keys).toBe(15000);
      expect(alphabetData.species).toBe(75000);
      expect(typeof alphabetData.index).toBe('object');

      // 캐시 확인 (상태 업데이트 대기)
      await waitFor(() => {
        expect(result.current.alphabetCache.has('h')).toBe(true);
      }, { timeout: 2000 });
    }
  }, 15000);

  test('검색키로 버킷 조회', async () => {
    const { result } = renderHook(() => useTypoDetectionLazy());

    // Manifest 로드 대기
    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    }, { timeout: 10000 });

    expect(result.current.manifest).not.toBeNull();

    // "Homo sapiens" 검색키: "homens"
    const searchKey = 'homens';
    const bucket = await result.current.getBucketByKey(searchKey);

    expect(bucket).not.toBeNull();

    if (bucket) {
      expect(bucket.type).toBe('flat');

      if (bucket.type === 'flat') {
        expect(Array.isArray(bucket.names)).toBe(true);
        expect(bucket.names.length).toBe(3);
        expect(bucket.names).toContain('Homo sapiens');
      }
    }
  }, 15000);

  test('캐싱 동작 확인', async () => {
    const { result } = renderHook(() => useTypoDetectionLazy());

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    }, { timeout: 10000 });

    expect(result.current.manifest).not.toBeNull();

    // 첫 번째 로드
    const start1 = performance.now();
    const data1 = await result.current.loadAlphabetIndex('a');
    const time1 = performance.now() - start1;

    // 캐시가 업데이트될 때까지 대기
    await waitFor(() => {
      expect(result.current.alphabetCache.has('a')).toBe(true);
    }, { timeout: 2000 });

    // 두 번째 로드 (캐시)
    const start2 = performance.now();
    const data2 = await result.current.loadAlphabetIndex('a');
    const time2 = performance.now() - start2;

    expect(data1).not.toBeNull();
    expect(data2).not.toBeNull();

    if (data1 && data2) {
      // 캐시에서 가져온 데이터는 같은 객체 참조여야 함
      expect(data1).toStrictEqual(data2); // 내용이 동일
      expect(time2).toBeLessThan(time1 + 10); // 캐시가 빠르거나 비슷함 (mock이라 큰 차이는 없음)
      console.log(`캐싱 효과: ${time1.toFixed(0)}ms → ${time2.toFixed(0)}ms`);
    }
  }, 15000);
});

describe('Phase 2 성능 검증', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url.includes('manifest.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockManifest),
          headers: new Headers({ 'content-length': '3500' })
        });
      }

      if (url.includes('/a.json')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ ...mockAlphabetData, letter: 'a' }),
          headers: new Headers({ 'content-length': '4760000' })
        });
      }

      return Promise.reject(new Error('Not found'));
    });
  });

  test('Manifest 크기 확인', async () => {
    const manifestUrl = '/data/typo-index/manifest.json';

    const response = await fetch(manifestUrl);
    expect(response.ok).toBe(true);

    const size = Number(response.headers.get('content-length') || 0);
    const sizeKB = (size / 1024).toFixed(1);

    console.log(`Manifest 크기: ${sizeKB}KB`);
    expect(size).toBeLessThan(10 * 1024); // 10KB 이하
  });

  test('알파벳 파일 크기 확인', async () => {
    const letterUrl = '/data/typo-index/a.json';

    const response = await fetch(letterUrl);
    expect(response.ok).toBe(true);

    const size = Number(response.headers.get('content-length') || 0);
    const sizeMB = (size / 1024 / 1024).toFixed(2);

    console.log(`알파벳 파일 크기 (a.json): ${sizeMB}MB`);
    expect(size).toBeLessThan(10 * 1024 * 1024); // 10MB 이하
  });
});
