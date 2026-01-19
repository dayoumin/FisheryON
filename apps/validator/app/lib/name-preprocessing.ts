/**
 * 학명 전처리 유틸리티
 * 오타 검출 및 검증 API 호출 전에 학명을 정규화
 */

/**
 * 속명 약어 사전 (일반적인 세균 속명)
 * @example "E. coli" → "Escherichia coli"
 */
export const COMMON_GENUS_ABBR: Record<string, string> = {
  'E.': 'Escherichia',
  'S.': 'Staphylococcus',
  'B.': 'Bacillus',
  'P.': 'Pseudomonas',
  'C.': 'Clostridium',
  'L.': 'Lactobacillus',
  'M.': 'Mycobacterium',
  'A.': 'Acinetobacter',
  'K.': 'Klebsiella',
  'V.': 'Vibrio',
};

/**
 * 학명 전처리: 속명 약어 확장
 * @param name - 원본 학명 (예: "E. coli")
 * @returns 전처리된 학명 (예: "Escherichia coli")
 *
 * @example
 * preprocessScientificName("E. coli") // "Escherichia coli"
 * preprocessScientificName("Homo sapiens") // "Homo sapiens" (변경 없음)
 * preprocessScientificName("E.  coli") // "Escherichia coli" (공백 정규화)
 */
export function preprocessScientificName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name.trim();

  const genus = parts[0];

  // 속명이 약어 형식인지 확인 (대문자 + 마침표)
  if (genus.endsWith('.') && COMMON_GENUS_ABBR[genus]) {
    const expandedGenus = COMMON_GENUS_ABBR[genus];
    return [expandedGenus, ...parts.slice(1)].join(' ');
  }

  return name.trim();
}

/**
 * 배치 전처리: 여러 학명을 한 번에 전처리
 * @param names - 학명 배열
 * @returns 전처리된 학명 배열
 */
export function preprocessScientificNames(names: string[]): string[] {
  return names.map(preprocessScientificName);
}
