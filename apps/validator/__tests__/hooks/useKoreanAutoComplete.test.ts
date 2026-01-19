/**
 * useKoreanAutoComplete Hook 테스트
 *
 * 테스트 항목:
 * 1. 공백 있는 국명 검색
 * 2. 공백 없는 국명 검색
 * 3. 부분 검색
 * 4. 정확한 국명 조회
 */

import { describe, it, expect } from '@jest/globals';

// 테스트용 Mock 데이터
const mockMappingData = {
  koreanToScientific: {
    '귀신고래': 'Eschrichtius robustus',
    '투명유리 가리비': 'Delectopecten vitreus',
    '참돔': 'Pagrus major',
    '참조기': 'Larimichthys polyactis'
  } as Record<string, string>,
  scientificToKorean: {
    'Eschrichtius robustus': '귀신고래',
    'Delectopecten vitreus': '투명유리 가리비',
    'Pagrus major': '참돔',
    'Larimichthys polyactis': '참조기'
  } as Record<string, string>,
  metadata: {
    totalMappings: 4,
    lastUpdated: '2025-01-01'
  }
};

// searchKoreanNames 로직 (Hook에서 추출)
function searchKoreanNames(
  mappingData: typeof mockMappingData,
  query: string,
  limit: number = 10
): Array<{ koreanName: string; scientificName: string; isExactMatch: boolean }> {
  if (!mappingData || !query.trim()) return [];

  const mapping = mappingData.koreanToScientific;
  const normalizedQuery = query.trim();

  // 정확 매칭 체크
  if (mapping[normalizedQuery]) {
    return [{
      koreanName: normalizedQuery,
      scientificName: mapping[normalizedQuery],
      isExactMatch: true
    }];
  }

  // 부분 일치하는 것들 추가
  const results: Array<{ koreanName: string; scientificName: string; isExactMatch: boolean }> = [];
  const normalizedQueryLower = normalizedQuery.toLowerCase();
  const queryNoSpace = normalizedQuery.replace(/\s+/g, '');

  for (const [koreanName, scientificName] of Object.entries(mapping)) {
    const koreanNameLower = koreanName.toLowerCase();
    const koreanNameNoSpace = koreanName.replace(/\s+/g, '');

    // 원본 또는 공백 제거 버전으로 매칭
    if (koreanNameLower.includes(normalizedQueryLower) ||
        koreanNameNoSpace.toLowerCase().includes(queryNoSpace.toLowerCase())) {
      results.push({
        koreanName,
        scientificName,
        isExactMatch: false
      });

      if (results.length >= limit) break;
    }
  }

  return results;
}

// getScientificName 로직 (Hook에서 추출)
function getScientificName(
  mappingData: typeof mockMappingData,
  koreanName: string
): string | null {
  if (!mappingData) return null;
  const mapping = mappingData.koreanToScientific;
  const normalized = koreanName.trim();

  // 1. 정확 매칭 시도
  if (mapping[normalized]) return mapping[normalized];

  // 2. 공백 제거 후 매칭 시도
  const noSpace = normalized.replace(/\s+/g, '');
  for (const [key, value] of Object.entries(mapping)) {
    if (key.replace(/\s+/g, '') === noSpace) {
      return value;
    }
  }

  return null;
}

describe('useKoreanAutoComplete - searchKoreanNames', () => {
  it('공백 있는 국명을 정확히 입력하면 매칭 성공', () => {
    const results = searchKoreanNames(mockMappingData, '투명유리 가리비');

    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({
      koreanName: '투명유리 가리비',
      scientificName: 'Delectopecten vitreus',
      isExactMatch: true
    });
  });

  it('공백 없이 입력해도 공백 있는 국명 매칭 성공', () => {
    const results = searchKoreanNames(mockMappingData, '투명유리가리비');

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].koreanName).toBe('투명유리 가리비');
    expect(results[0].scientificName).toBe('Delectopecten vitreus');
  });

  it('공백 없는 국명을 정확히 입력하면 매칭 성공', () => {
    const results = searchKoreanNames(mockMappingData, '귀신고래');

    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({
      koreanName: '귀신고래',
      scientificName: 'Eschrichtius robustus',
      isExactMatch: true
    });
  });

  it('부분 검색 - 앞부분 매칭', () => {
    const results = searchKoreanNames(mockMappingData, '참', 10);

    expect(results.length).toBeGreaterThanOrEqual(2);
    const koreanNames = results.map(r => r.koreanName);
    expect(koreanNames).toContain('참돔');
    expect(koreanNames).toContain('참조기');
  });

  it('부분 검색 - 공백 제거 버전으로도 매칭', () => {
    const results = searchKoreanNames(mockMappingData, '투명유리', 10);

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].koreanName).toBe('투명유리 가리비');
  });

  it('앞뒤 공백은 자동 제거', () => {
    const results = searchKoreanNames(mockMappingData, '  귀신고래  ');

    expect(results).toHaveLength(1);
    expect(results[0].koreanName).toBe('귀신고래');
  });

  it('빈 문자열은 빈 배열 반환', () => {
    const results = searchKoreanNames(mockMappingData, '');
    expect(results).toEqual([]);
  });

  it('공백만 있는 문자열은 빈 배열 반환', () => {
    const results = searchKoreanNames(mockMappingData, '   ');
    expect(results).toEqual([]);
  });

  it('limit 파라미터로 결과 개수 제한', () => {
    const results = searchKoreanNames(mockMappingData, '참', 1);
    expect(results).toHaveLength(1);
  });
});

describe('useKoreanAutoComplete - getScientificName', () => {
  it('정확한 국명으로 학명 조회 성공', () => {
    const result = getScientificName(mockMappingData, '귀신고래');
    expect(result).toBe('Eschrichtius robustus');
  });

  it('공백 있는 국명으로 학명 조회 성공', () => {
    const result = getScientificName(mockMappingData, '투명유리 가리비');
    expect(result).toBe('Delectopecten vitreus');
  });

  it('공백 없이 입력해도 공백 있는 국명의 학명 조회 성공', () => {
    const result = getScientificName(mockMappingData, '투명유리가리비');
    expect(result).toBe('Delectopecten vitreus');
  });

  it('앞뒤 공백은 자동 제거', () => {
    const result = getScientificName(mockMappingData, '  귀신고래  ');
    expect(result).toBe('Eschrichtius robustus');
  });

  it('존재하지 않는 국명은 null 반환', () => {
    const result = getScientificName(mockMappingData, '존재하지않는국명');
    expect(result).toBeNull();
  });

  it('빈 문자열은 null 반환', () => {
    const result = getScientificName(mockMappingData, '');
    expect(result).toBeNull();
  });
});
