/**
 * 학명 모니터링 시스템 타입 정의
 * 연구자가 특정 학명의 상태 변화를 추적하기 위한 타입
 */

export type DatabaseType = 'worms' | 'col' | 'lpsn' | 'nibr';
export type ValidationStatus = 'valid' | 'invalid' | 'synonym' | 'unaccepted' | 'pending';
export type CheckInterval = 'daily' | 'weekly' | 'bimonthly' | 'monthly' | 'manual' | 'custom';

/**
 * 학명 상태 변경 기록
 */
export interface StatusChange {
  changedAt: string; // ISO 8601 date string
  oldStatus: ValidationStatus;
  newStatus: ValidationStatus;
  oldAcceptedName?: string;
  newAcceptedName?: string;
  oldRank?: string;
  newRank?: string;
  description?: string; // 변경 사유 (예: "재분류됨", "동의어로 변경됨")
}

/**
 * 모니터링 항목
 */
export interface MonitoringItem {
  id: string; // UUID
  scientificName: string;
  database: DatabaseType;

  // 초기 검증 결과
  initialStatus: ValidationStatus;
  initialAcceptedName?: string;
  initialRank?: string; // 예: "Species", "Genus"
  firstCheckedAt: string; // ISO 8601

  // 모니터링 설정
  checkInterval: CheckInterval;
  customIntervalDays?: number; // checkInterval이 'custom'일 때 사용 (1-10일)
  lastCheckedAt: string; // ISO 8601
  nextCheckAt?: string; // ISO 8601 (자동 계산)

  // 현재 상태
  currentStatus: ValidationStatus;
  currentAcceptedName?: string;
  currentRank?: string;

  // 변경 감지
  hasChanges: boolean;
  changes: StatusChange[];

  // 사용자 메타데이터
  note?: string;
  tags: string[]; // 예: ["논문작성중", "신종후보", "재분류확인필요"]

  // 관리 정보
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  isActive: boolean; // false면 모니터링 중단
}

/**
 * 모니터링 추가 요청
 */
export interface AddMonitoringRequest {
  scientificName: string;
  database: DatabaseType;
  checkInterval: CheckInterval;
  customIntervalDays?: number; // checkInterval이 'custom'일 때 사용할 일수
  note?: string;
  tags?: string[];

  // 초기 검증 결과 (검증 후 바로 추가할 때 사용)
  initialValidationResult?: {
    status: ValidationStatus;
    acceptedName?: string;
    rank?: string;
  };
}

/**
 * 모니터링 업데이트 요청
 */
export interface UpdateMonitoringRequest {
  id: string;
  checkInterval?: CheckInterval;
  note?: string;
  tags?: string[];
  isActive?: boolean;
}

/**
 * 모니터링 통계
 */
export interface MonitoringStats {
  totalItems: number;
  activeItems: number;
  itemsWithChanges: number;
  lastCheckDate?: string; // ISO 8601
  nextCheckDate?: string; // ISO 8601
  byDatabase: {
    worms: number;
    col: number;
    lpsn: number;
    nibr: number;
  };
}

/**
 * 재검증 결과
 */
export interface RecheckResult {
  itemId: string;
  scientificName: string;
  hasChanged: boolean;
  oldStatus: ValidationStatus;
  newStatus: ValidationStatus;
  oldAcceptedName?: string;
  newAcceptedName?: string;
  error?: string;
}

/**
 * 모니터링 필터 옵션
 */
export interface MonitoringFilter {
  database?: DatabaseType;
  hasChanges?: boolean;
  isActive?: boolean;
  tags?: string[];
  searchQuery?: string; // 학명 검색
}
