// 데이터베이스 상세 정보 중앙 관리
// UserGuide 등 상세 설명이 필요한 곳에서 사용
// 참고: UI 표시용 간소화 버전은 lib/ui-constants.ts의 DATABASE_INFO 사용

export interface DatabaseInfo {
  id: string;
  name: string;
  fullName: string;
  description: string;
  coverage: string;
  features: string[];
  advantages: string;
  recommended: string;
  caution?: string;
  website: string;
}

export const DATABASE_INFO: DatabaseInfo[] = [
  {
    id: "worms",
    name: "WoRMS",
    fullName: "World Register of Marine Species",
    description: "WoRMS API를 통한 IRMNG 데이터 활용으로 전 환경 생물 검증",
    coverage: "해양, 담수, 기수, 육상 환경의 모든 생물",
    features: [
      "50만 개 이상의 생물 학명 (IRMNG 포함)",
      "분류학적 계층구조 제공 (계~속)",
      "이명(synonyms) 및 원기재명(basionym) 정보",
      "환경 구분 (해양/담수/기수/육상)",
      "AphiaID 기반 정확한 링크 제공",
      "명명자 정보 및 원기재 문헌 링크"
    ],
    advantages: "✅ 포괄적 환경 커버리지, 빠른 업데이트, 높은 정확도",
    recommended: "모든 환경의 생물 검증에 권장 (해양생물 특히 우수)",
    caution: "⚠️ WoRMS 웹사이트는 기본적으로 'Marine only'와 'Extant only' 필터가 켜져 있어, 비해양생물이나 멸종종은 필터를 해제해야 볼 수 있습니다.",
    website: "https://www.marinespecies.org/"
  },
  {
    id: "lpsn",
    name: "LPSN",
    fullName: "List of Prokaryotic names with Standing in Nomenclature",
    description: "원핵생물(세균, 고세균) 학명의 공식 목록 (주기적으로 동기화된 데이터)",
    coverage: "모든 원핵생물 (세균 및 고세균)",
    features: [
      "공식 승인된 원핵생물 학명",
      "명명법적 상태 정보 (validly published 등)",
      "기준 균주(Type strain) 상세 정보 및 균주은행 링크",
      "분류학적 개정 이력",
      "국제 세균 명명 규약(ICNP) 준수",
      "레코드 번호 제공",
      "매주 금요일 자동 업데이트"
    ],
    advantages: "✅ 박테리아 권위 명명기관, 정확한 검증, 안정적인 서비스",
    recommended: "박테리아/고세균 검증 시 우선 권장",
    website: "https://lpsn.dsmz.de/"
  },
  {
    id: "col",
    name: "CoL",
    fullName: "Catalogue of Life",
    description: "지구상 모든 생물종의 포괄적 목록",
    coverage: "전 지구적 생물다양성 (동물, 식물, 균류, 미생물)",
    features: [
      "190만 개 이상의 생물종 정보",
      "전문가 검증된 분류 체계",
      "연간 업데이트되는 체크리스트",
      "다양한 분류군별 전문 데이터베이스 통합",
      "GBIF 등 국제기구에서 표준으로 사용"
    ],
    advantages: "✅ 포괄적 범위, 다양한 전문 DB 통합",
    recommended: "전체 생물군 검증, 기타 생물 우선 사용",
    caution: "⚠️ 최신 분류 변경사항 반영이 늦을 수 있음",
    website: "https://www.catalogueoflife.org/"
  },
  {
    id: "mbris",
    name: "MBRIS",
    fullName: "해양수산생물종목록 (Marine Biodiversity Resources Information System)",
    description: "해양수산부 소관 해양생물 및 담수생물의 국명과 학명을 연결하는 참조 데이터베이스",
    coverage: "해양생물 및 담수생물 16,216종 (2024년 기준)",
    features: [
      "한국명 ↔ 학명 양방향 검색",
      "다중 검색 지원 (쉼표, 줄바꿈 구분)",
      "해양생물, 담수생물 전문 수록",
      "어류, 갑각류, 연체동물, 극피동물 등 해양 생태계 중심",
      "검색 결과에서 학명 검증 연동 기능"
    ],
    advantages: "✅ 해양·담수생물 전문, 국명 검색 지원, 무료 이용",
    recommended: "한국 해양·담수생물의 국명 확인, 학명-국명 변환 시 사용",
    caution: "⚠️ 학명 검증 기능이 아닌 참조용 데이터입니다. 연 1-2회 수동 업데이트되므로 최신성에 제약이 있을 수 있습니다.",
    website: "https://www.mbris.kr/"
  },
  {
    id: "nibr",
    name: "국립생물자원관",
    fullName: "국가생물종목록 (National List of Species of Korea)",
    description: "한국 서식 생물의 국명과 학명을 연결하는 참조 데이터베이스",
    coverage: "한국에 서식하는 61,230종의 생물 (2024년 기준)",
    features: [
      "한국명 ↔ 학명 양방향 검색",
      "다중 검색 지원 (쉼표, 줄바꿈 구분)",
      "61,230종 포괄적 수록",
      "동물, 식물, 균류, 미생물 등 전체 분류군",
      "검색 결과에서 학명 검증 연동 기능",
      "공공누리 제1유형 라이선스"
    ],
    advantages: "✅ 한국 생물 특화, 국명 검색 지원, 무료 이용",
    recommended: "한국 생물의 국명 확인, 학명-국명 변환 시 사용",
    caution: "⚠️ 학명 검증 기능이 아닌 참조용 데이터입니다. 연 1-2회 수동 업데이트되므로 최신성에 제약이 있을 수 있습니다.",
    website: "https://species.nibr.go.kr/"
  }
];

// 간단한 조회 함수
export function getDatabaseById(id: string): DatabaseInfo | undefined {
  return DATABASE_INFO.find(db => db.id === id);
}

export function getDatabasesByIds(ids: string[]): DatabaseInfo[] {
  return DATABASE_INFO.filter(db => ids.includes(db.id));
}
