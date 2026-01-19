export interface Basionym {
  name: string;
  link?: string;
}

export interface Synonym {
  name: string;
  link?: string;
}

export interface Authority {
    name: string;
    link?: string;
}

export interface NomenclaturalStatus {
    status: string;
    link?: string;
}

export interface TypeStrain {
    strain: string;
    link?: string;
}

export interface ColResult {
  valid: boolean;
  link: string;
  id?: string;
  url?: string;
  linkSource?: string;
  originalLink?: string;
  dateSource?: string;
  colUrl?: string;      // CoL 페이지 직접 링크
  sourceUrl?: string;   // 원본 DB 링크 (WoRMS, LPSN 등)
  kingdom?: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
  updatedAt?: string;
  synonyms?: Synonym[];
  error?: string;
  details?: {
    status: string;
    message: string;
    suggestion?: string;
  };
  basionym?: Basionym;
}

export interface ValidationResult {
  original: string;
  scientificName: string
  isValid: boolean
  status: string; // '유효', '무효', '결과 없음' 등
  acceptedName?: string
  authority?: Authority
  domain?: string  // 미생물 분류에서 사용 (Bacteria, Archaea 등)
  kingdom?: string
  phylum?:string
  class?: string
  order?: string
  family?: string
  genus?: string
  commonName?: string
  lastModified?: string
  rank?: string
  riskGroup?: number  // 위험도 그룹 (0, 1, 2, 3)
  riskNotes?: string  // 위험도 관련 참고사항
  warnings?: string[]  // 자동 수정 경고 메시지
  suggestions?: string[]  // 유사한 학명 제안
  synonymInfo?: {
    currentName?: string
    originalName?: string
    note?: string
  }
  worms?: {
    valid: boolean
    link: string
    aphiaId?: string
    error?: string
    warning?: string
    basionym?: Basionym;
    synonyms?: Synonym[];
    isNonMarine?: boolean;
  }
  lpsn?: {
    valid: boolean
    link: string
    lpsnId?: string
    error?: string
    method?: string
    details?: {
      status: string
      message: string
      suggestion?: string
    }
    basionym?: Basionym;
    synonyms?: Synonym[];
    typeStrain?: TypeStrain;
    nomenclaturalStatus?: NomenclaturalStatus;
    riskGroup?: number;
    riskNotes?: string;
    recordNo?: string;
    recordLink?: string;
  }
  col?: ColResult;
  isCached?: boolean;     // 캐시된 데이터인지 표시
  searchedAt?: number;    // 실제 API 검색 시점 (timestamp)
}