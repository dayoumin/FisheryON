/**
 * 문헌 검색 소스 설정
 *
 * 각 데이터베이스의 활성화 상태와 API 키 요구사항을 관리합니다.
 */

export type LiteratureSource =
  // 무료 글로벌 DB
  | 'openalex'    // OpenAlex - 2.5억+ 논문 (무료)
  | 'gbif'        // GBIF - 21억+ 표본 기록 (무료)
  | 'obis'        // OBIS - 1억+ 해양 출현 기록 (무료)
  // 무료 한국 DB
  | 'nanet'       // 국회도서관 국가학술정보 (무료, API 키 필요)
  // API 키 필요 (비활성화)
  | 'kci'         // 한국학술지인용색인 (API 키 발급 어려움)
  | 'scienceon'   // ScienceON/KISTI (클라이언트 ID + 토큰 필요)
  | 'riss'        // RISS 학술연구정보 (API 키 필요)
  // 해외 전문 DB (선택적)
  | 'bhl'         // Biodiversity Heritage Library (역사적 문헌)
  | 'jstage'      // 일본 J-STAGE (일본 논문)
  | 'cinii'       // 일본 CINII (일본 인덱스)
  | 'semantic';   // Semantic Scholar (의미 검색)

export interface LiteratureSourceConfig {
  /** 데이터베이스 이름 */
  name: string;
  /** 설명 */
  description: string;
  /** 기본 활성화 여부 */
  enabled: boolean;
  /** API 키 필요 여부 */
  requiresApiKey: boolean;
  /** 환경 변수 이름 (API 키가 필요한 경우) */
  envVar?: string;
  /** 관련 링크 */
  links?: {
    website?: string;
    apiDocs?: string;
    signup?: string;
  };
}

/**
 * 문헌 소스 설정
 */
export const LITERATURE_SOURCES: Record<LiteratureSource, LiteratureSourceConfig> = {
  // ===== 무료 글로벌 DB (기본 활성화) =====
  openalex: {
    name: 'OpenAlex',
    description: '현대 논문 (2.5억+건, 초록 포함)',
    enabled: true,
    requiresApiKey: false,
    links: {
      website: 'https://openalex.org',
      apiDocs: 'https://docs.openalex.org',
    },
  },

  gbif: {
    name: 'GBIF',
    description: '표본 기록 (21억+건, 채집 날짜/위치)',
    enabled: true,
    requiresApiKey: false,
    links: {
      website: 'https://www.gbif.org',
      apiDocs: 'https://www.gbif.org/developer/summary',
    },
  },

  obis: {
    name: 'OBIS',
    description: '해양 출현 기록 (1억+건)',
    enabled: true,
    requiresApiKey: false,
    links: {
      website: 'https://obis.org',
      apiDocs: 'https://api.obis.org',
    },
  },

  // ===== 무료 한국 DB (API 키 필요) =====
  nanet: {
    name: '국회도서관',
    description: '한국 학술논문 통합검색 (무료)',
    enabled: false, // API 키 발급 후 활성화
    requiresApiKey: true,
    envVar: 'NANET_API_KEY',
    links: {
      website: 'https://losi-open.nanet.go.kr',
      apiDocs: 'https://losi-open.nanet.go.kr/user/guide/guideList.do',
      signup: 'https://www.data.go.kr/data/15040835/openapi.do',
    },
  },

  // ===== 유료/승인 필요 한국 DB (비활성화) =====
  kci: {
    name: 'KCI',
    description: '한국학술지인용색인 (API 키 발급 어려움)',
    enabled: false,
    requiresApiKey: true,
    envVar: 'KCI_API_KEY',
    links: {
      website: 'https://www.kci.go.kr',
      signup: 'https://www.data.go.kr/data/3049042/openapi.do',
    },
  },

  scienceon: {
    name: 'ScienceON',
    description: '한국 과학기술정보 (클라이언트 ID + 토큰 필요)',
    enabled: false,
    requiresApiKey: true,
    envVar: 'SCIENCEON_CLIENT_ID', // + SCIENCEON_API_KEY
    links: {
      website: 'https://scienceon.kisti.re.kr',
      apiDocs: 'https://scienceon.kisti.re.kr/apigateway',
    },
  },

  riss: {
    name: 'RISS',
    description: '학술연구정보서비스 (학위논문 + 학술논문)',
    enabled: false,
    requiresApiKey: true,
    envVar: 'RISS_API_KEY',
    links: {
      website: 'https://www.riss.kr',
      apiDocs: 'http://sam.riss.kr/openApiSearchSample.do',
    },
  },

  // ===== 해외 전문 DB (선택적) =====
  bhl: {
    name: 'BHL',
    description: 'Biodiversity Heritage Library (역사적 문헌, 1800년대~)',
    enabled: false,
    requiresApiKey: true,
    envVar: 'BHL_API_KEY',
    links: {
      website: 'https://www.biodiversitylibrary.org',
      apiDocs: 'https://www.biodiversitylibrary.org/docs/api3.html',
    },
  },

  jstage: {
    name: 'J-STAGE',
    description: '일본 학술논문 플랫폼',
    enabled: false,
    requiresApiKey: true,
    envVar: 'JSTAGE_API_KEY',
    links: {
      website: 'https://www.jstage.jst.go.jp',
    },
  },

  cinii: {
    name: 'CiNii',
    description: '일본 논문 인덱스',
    enabled: false,
    requiresApiKey: true,
    envVar: 'CINII_API_KEY',
    links: {
      website: 'https://cir.nii.ac.jp',
    },
  },

  semantic: {
    name: 'Semantic Scholar',
    description: '의미 검색 엔진',
    enabled: false,
    requiresApiKey: false,
    links: {
      website: 'https://www.semanticscholar.org',
      apiDocs: 'https://api.semanticscholar.org',
    },
  },
};

/**
 * 활성화된 소스 목록 가져오기
 */
export function getEnabledSources(): LiteratureSource[] {
  return (Object.entries(LITERATURE_SOURCES) as [LiteratureSource, LiteratureSourceConfig][])
    .filter(([_, config]) => {
      if (!config.enabled) return false;

      // API 키가 필요한 경우 환경 변수 확인
      if (config.requiresApiKey && config.envVar) {
        return !!process.env[config.envVar];
      }

      return true;
    })
    .map(([source]) => source);
}

/**
 * 특정 소스가 사용 가능한지 확인
 */
export function isSourceAvailable(source: LiteratureSource): boolean {
  const config = LITERATURE_SOURCES[source];

  if (!config.enabled) return false;

  if (config.requiresApiKey && config.envVar) {
    return !!process.env[config.envVar];
  }

  return true;
}

/**
 * 소스별 설정 정보 가져오기
 */
export function getSourceConfig(source: LiteratureSource): LiteratureSourceConfig {
  return LITERATURE_SOURCES[source];
}

/**
 * 기본 활성화 소스 (API 키 없이 사용 가능)
 */
export const DEFAULT_SOURCES: LiteratureSource[] = ['openalex', 'gbif', 'obis'];

/**
 * 한국 특화 소스 (API 키 필요)
 */
export const KOREAN_SOURCES: LiteratureSource[] = ['nanet', 'kci', 'scienceon', 'riss'];

/**
 * 해외 전문 소스
 */
export const INTERNATIONAL_SOURCES: LiteratureSource[] = ['bhl', 'jstage', 'cinii', 'semantic'];
