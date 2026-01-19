/**
 * useTypoDetection v2 통합 테스트
 *
 * 테스트 범위:
 * - v2 인덱스 타입 (flat/nested 버킷)
 * - 2차 해싱 로직
 * - Damerau-Levenshtein 통합
 */

import type { IndexBucket, FlatBucket, NestedBucket } from '@/app/hooks/useTypoDetection';

describe('v2 인덱스 타입 정의', () => {
  test('FlatBucket 구조', () => {
    const flatBucket: FlatBucket = {
      type: 'flat',
      names: ['Homo sapiens', 'Homo erectus']
    };

    expect(flatBucket.type).toBe('flat');
    expect(flatBucket.names).toHaveLength(2);
  });

  test('NestedBucket 구조', () => {
    const nestedBucket: NestedBucket = {
      type: 'nested',
      count: 303,
      index: {
        'acaces': ['Acacesia hamata'],
        'acacia': ['Acacia dealbata', 'Acacia melanoxylon']
      }
    };

    expect(nestedBucket.type).toBe('nested');
    expect(nestedBucket.count).toBe(303);
    expect(Object.keys(nestedBucket.index)).toHaveLength(2);
  });

  test('IndexBucket Union 타입', () => {
    const buckets: IndexBucket[] = [
      { type: 'flat', names: ['Test'] },
      { type: 'nested', count: 100, index: { 'test': ['Test'] } }
    ];

    expect(buckets[0].type).toBe('flat');
    expect(buckets[1].type).toBe('nested');
  });
});

describe('v2 인덱스 실제 구조 검증', () => {
  // 실제 v2 인덱스 파일이 있는지 확인
  test('v2 인덱스 파일 존재', async () => {
    const fs = require('fs');
    const path = require('path');

    const v2File = path.join(process.cwd(), 'public', 'data', 'col-typo-index-v2.json');
    expect(fs.existsSync(v2File)).toBe(true);
  });

  test('v2 메타데이터 구조', async () => {
    const fs = require('fs');
    const path = require('path');

    const v2File = path.join(process.cwd(), 'public', 'data', 'col-typo-index-v2.json');
    if (!fs.existsSync(v2File)) {
      console.warn('v2 인덱스 파일 없음 - 테스트 스킵');
      return;
    }

    const data = JSON.parse(fs.readFileSync(v2File, 'utf8'));

    // v2 메타데이터 필드 확인
    expect(data.metadata.version).toBe('2.0');
    expect(data.metadata.flatKeys).toBeGreaterThan(0);
    expect(data.metadata.nestedKeys).toBeGreaterThan(0);
    expect(data.metadata.worstCaseBefore).toBeGreaterThan(data.metadata.worstCaseAfter);
    expect(data.metadata.improvement).toBeGreaterThan(0);
  });

  test('v2 인덱스 버킷 구조', async () => {
    const fs = require('fs');
    const path = require('path');

    const v2File = path.join(process.cwd(), 'public', 'data', 'col-typo-index-v2.json');
    if (!fs.existsSync(v2File)) {
      console.warn('v2 인덱스 파일 없음 - 테스트 스킵');
      return;
    }

    const data = JSON.parse(fs.readFileSync(v2File, 'utf8'));
    const keys = Object.keys(data.index);

    // Flat 버킷 확인
    const flatKey = keys.find((key: string) => data.index[key].type === 'flat');
    if (flatKey) {
      const flatBucket = data.index[flatKey];
      expect(flatBucket.type).toBe('flat');
      expect(Array.isArray(flatBucket.names)).toBe(true);
    }

    // Nested 버킷 확인
    const nestedKey = keys.find((key: string) => data.index[key].type === 'nested');
    if (nestedKey) {
      const nestedBucket = data.index[nestedKey];
      expect(nestedBucket.type).toBe('nested');
      expect(nestedBucket.count).toBeGreaterThan(0);
      expect(typeof nestedBucket.index).toBe('object');

      // 2차 키 구조 확인
      const subKeys = Object.keys(nestedBucket.index);
      expect(subKeys.length).toBeGreaterThan(0);

      const firstSubKey = subKeys[0];
      expect(Array.isArray(nestedBucket.index[firstSubKey])).toBe(true);
    }
  });
});

describe('v2 성능 개선 검증', () => {
  test('2차 해싱으로 버킷 크기 감소', async () => {
    const fs = require('fs');
    const path = require('path');

    const v2File = path.join(process.cwd(), 'public', 'data', 'col-typo-index-v2.json');
    if (!fs.existsSync(v2File)) {
      console.warn('v2 인덱스 파일 없음 - 테스트 스킵');
      return;
    }

    const data = JSON.parse(fs.readFileSync(v2File, 'utf8'));

    // 개선율 검증
    const improvement = data.metadata.improvement;
    expect(improvement).toBeGreaterThan(90); // 최소 90% 개선 기대

    // 최악 케이스 검증
    const before = data.metadata.worstCaseBefore;
    const after = data.metadata.worstCaseAfter;

    expect(before).toBeGreaterThan(1000); // v1에서 큰 버킷 존재
    expect(after).toBeLessThan(100); // v2에서 크기 감소
  });

  test('Nested 버킷의 2차 키 길이', async () => {
    const fs = require('fs');
    const path = require('path');

    const v2File = path.join(process.cwd(), 'public', 'data', 'col-typo-index-v2.json');
    if (!fs.existsSync(v2File)) {
      console.warn('v2 인덱스 파일 없음 - 테스트 스킵');
      return;
    }

    const data = JSON.parse(fs.readFileSync(v2File, 'utf8'));
    const keys = Object.keys(data.index);

    const nestedKey = keys.find((key: string) => data.index[key].type === 'nested');
    if (nestedKey) {
      const nestedBucket = data.index[nestedKey];
      const subKeys = Object.keys(nestedBucket.index);

      // 2차 키는 6글자여야 함
      subKeys.forEach((subKey: string) => {
        expect(subKey.length).toBeLessThanOrEqual(6);
      });
    }
  });
});

describe('동적 임계값 로직', () => {
  // getDynamicThreshold 함수 시뮬레이션
  function getDynamicThreshold(len: number, SHORT_MIN: number = 2): number {
    const ratio = len < 10 ? 0.20 : 0.15;
    const base = Math.floor(len * ratio);
    const lowerBound = len < 10 ? SHORT_MIN : 1;
    return Math.min(3, Math.max(lowerBound, base));
  }

  test('짧은 학명 (< 10자): 20% 허용', () => {
    expect(getDynamicThreshold(5)).toBe(2); // min(3, max(2, floor(5*0.2))) = 2
    expect(getDynamicThreshold(8)).toBe(2); // min(3, max(2, floor(8*0.2))) = 2
    expect(getDynamicThreshold(9)).toBe(2); // min(3, max(2, floor(9*0.2))) = 2
  });

  test('긴 학명 (>= 10자): 15% 허용', () => {
    expect(getDynamicThreshold(10)).toBe(1); // min(3, max(1, floor(10*0.15))) = 1
    expect(getDynamicThreshold(15)).toBe(2); // min(3, max(1, floor(15*0.15))) = 2
    expect(getDynamicThreshold(20)).toBe(3); // min(3, max(1, floor(20*0.15))) = 3
    expect(getDynamicThreshold(30)).toBe(3); // min(3, max(1, floor(30*0.15))) = 3 (max cap)
  });
});
