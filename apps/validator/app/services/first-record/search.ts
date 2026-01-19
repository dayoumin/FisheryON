/**
 * 문헌 검색 URL 생성
 */

import type { SynonymExtractionResult } from './worms';

// 한국 관련 검색 키워드 (역사적 표기 포함)
export const KOREA_KEYWORDS = [
  // 영문 표기
  'Korea', 'Korean', 'Corea', 'Corean', 'Koria',
  // 한글 표기
  '한국', '조선', '대한민국', '남한',
  // 일본어 표기 (식민지 시대)
  '朝鮮', 'Chosen', 'Tyosen',
  '済州', '釜山', '仁川', '元山',
  // 해역/수역
  'Korean waters', 'Korea Strait', 'East Sea', 'Yellow Sea',
  '日本海', '黄海', '朝鮮海峡',
  // 주요 지역명
  'Busan', 'Pusan', 'Fuzan',
  'Jeju', 'Cheju', 'Quelpart', 'Saishu',
  'Dokdo', 'Ulleungdo', 'Dagelet',
  'Incheon', 'Chemulpo', 'Jinsen',
  'Pohang', 'Tongyeong', 'Yeosu', 'Mokpo',
  '부산', '제주', '독도', '울릉도', '인천', '포항', '통영', '여수', '목포'
];

interface SearchOptions {
  yearFrom?: number;
  yearTo?: number;
  customKeywords?: string;
  includeKoreaKeywords?: boolean;
}

export interface SearchUrl {
  name: string;
  scholar: string;
  kci: string;
}

/**
 * Google Scholar 검색 URL 생성
 */
export function generateGoogleScholarUrl(
  searchTerm: string,
  options: { yearFrom?: number; yearTo?: number; koreanOnly?: boolean } = {}
): string {
  const { yearFrom, yearTo, koreanOnly } = options;

  let query = `"${searchTerm}"`;

  if (koreanOnly) {
    query += ' (Korea OR Korean OR Corea OR 한국 OR 조선 OR 朝鮮 OR Chosen OR "Korean waters" OR "East Sea" OR Busan OR Fuzan OR Jeju OR Quelpart)';
  }

  let url = `https://scholar.google.com/scholar?q=${encodeURIComponent(query)}`;

  if (yearFrom) url += `&as_ylo=${yearFrom}`;
  if (yearTo) url += `&as_yhi=${yearTo}`;

  return url;
}

/**
 * KCI 검색 URL 생성
 */
export function generateKciUrl(searchTerm: string): string {
  return `https://www.kci.go.kr/kciportal/search/search.kci?q=${encodeURIComponent(searchTerm)}`;
}

/**
 * 검색 URL 목록 생성
 */
export function generateSearchUrls(
  synonymResult: SynonymExtractionResult,
  options: SearchOptions = {}
): SearchUrl[] {
  if (!synonymResult.success) return [];

  const { yearFrom, yearTo, customKeywords, includeKoreaKeywords = true } = options;

  return synonymResult.synonyms.map(syn => {
    let searchTerm = `"${syn.name}"`;

    if (includeKoreaKeywords) {
      searchTerm += ' (Korea OR Korean OR Corea OR 한국 OR 조선 OR 朝鮮 OR Chosen OR "Korean waters" OR "East Sea" OR Busan OR Fuzan OR Jeju OR Quelpart)';
    }

    if (customKeywords && customKeywords.trim()) {
      const keywords = customKeywords
        .split(',')
        .map(k => k.trim())
        .filter(k => k.length > 0)
        .map(k => k.includes(' ') ? `"${k}"` : k);

      if (keywords.length > 0) {
        searchTerm += ` (${keywords.join(' OR ')})`;
      }
    }

    let scholarUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(searchTerm)}`;
    if (yearFrom) scholarUrl += `&as_ylo=${yearFrom}`;
    if (yearTo) scholarUrl += `&as_yhi=${yearTo}`;

    const kciUrl = `https://www.kci.go.kr/kciportal/search/search.kci?q=${encodeURIComponent(syn.name)}`;

    return {
      name: syn.name,
      scholar: scholarUrl,
      kci: kciUrl
    };
  });
}
