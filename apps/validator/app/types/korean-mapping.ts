/**
 * 국명-학명 매핑 관련 타입 정의
 *
 * useKoreanAutoComplete Hook과 관련 컴포넌트에서 사용
 */

/**
 * 학명 매핑 항목 (중복 국명 지원)
 */
export interface ScientificNameEntry {
  /** 학명 */
  scientific: string;
  /** 분류군 (Class) */
  class?: string;
  /** 분류군 한글명 */
  class_kr?: string;
  /** 목 (Order) */
  order?: string;
  /** 과 (Family) */
  family?: string;
}

/**
 * 국명-학명 매핑 JSON 구조 (v2 - 중복 국명 지원)
 */
export interface KoreanMapping {
  metadata: {
    source: string;
    createdAt: string;
    totalMappings: number;
    duplicatesRemoved?: number;
    bidirectional?: boolean;
    koreanToScientificCount?: number;
    scientificToKoreanCount?: number;
    generatedAt?: string;
    taxonomyAdded?: string;
    taxonomyFields?: string[];
    version?: number; // 2 = 중복 국명 지원
  };
  /** @deprecated 구버전 호환용 - koreanToScientific 사용 권장 */
  mappings?: Record<string, string>;
  /** 국명 → 학명 매핑 (string | array 지원) */
  koreanToScientific?: Record<string, string | ScientificNameEntry[]>;
  /** 학명 → 국명 매핑 (역방향) */
  scientificToKorean?: Record<string, string>;
  /** 학명 → Taxonomy 매핑 (Class 정보) */
  taxonomy?: Record<string, { class: string }>;
}

/**
 * 자동완성 결과 항목
 */
export interface AutoCompleteResult {
  /** 국명 (예: 넙치) */
  koreanName: string;
  /** 학명 (예: Paralichthys olivaceus) */
  scientificName: string;
  /** 정확히 일치하는지 여부 */
  isExactMatch: boolean;
  /** 분류군 (Class, 예: Mammalia, Actinopterygii) */
  taxonomyClass?: string | null;
  /** 표시용 국명 (중복 시 분류군 포함, 예: "뜸부기 (조강)") */
  displayName?: string;
  /** 동일 국명의 다른 매칭 여부 */
  hasMultipleMatches?: boolean;
}

/**
 * 자동완성 검색 함수 타입
 */
export type SearchFunction = (query: string, limit?: number) => AutoCompleteResult[];

/**
 * 정확 매칭 조회 함수 타입
 */
export type GetMappingFunction = (name: string) => string | null;
