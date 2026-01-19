/**
 * 자동 검증 스케줄러 타입 정의
 * @module app/types/scheduler
 * @description 대량 학명 데이터 백그라운드 자동 검증을 위한 타입 시스템
 */

// ============================================================================
// 기본 타입 정의
// ============================================================================

export type ValidationStatusType =
  | 'pending'      // 대기 중
  | 'scheduled'    // 스케줄 예약됨
  | 'in_progress'  // 처리 중
  | 'success'      // 성공
  | 'failed'       // 실패
  | 'skipped';     // 건너뜀

export type JobStatusType =
  | 'pending'      // 시작 대기
  | 'running'      // 실행 중
  | 'paused'       // 일시 정지
  | 'completed'    // 완료
  | 'failed';      // 실패

export type StartModeType =
  | 'immediate'    // 즉시 시작
  | 'scheduled';   // 예약 시작

export type PriorityType =
  | 'high'         // 높음 (빠른 처리)
  | 'normal'       // 보통
  | 'low';         // 낮음 (야간 전용 등)

export type ErrorType =
  | 'file_not_found'
  | 'invalid_format'
  | 'network_error'
  | 'database_error'
  | 'rate_limit'
  | 'validation_error'
  | 'unknown';

export type DataSourceType =
  | 'worms'        // WoRMS API
  | 'col'          // Catalogue of Life
  | 'lpsn'         // LPSN (Supabase)
  | 'nibr';        // NIBR (Supabase)

/**
 * 스케줄러에서 지원하는 데이터베이스 (CoL 제외)
 */
export type SchedulerDatabaseType = Extract<DataSourceType, 'worms' | 'lpsn'>;

// ============================================================================
// 스케줄 설정
// ============================================================================

/**
 * 자동 검증 스케줄 설정
 */
export interface ScheduleConfig {
  /** 작업 이름 (예: "2025년 연간 업데이트") */
  jobName: string;

  /** 전체 종 수 */
  totalSpecies: number;

  /** 일일 처리 할당량 */
  dailyQuota: number;

  /** 처리 기간 (일) */
  durationDays: number;

  /** 시작 시간 설정 */
  startSchedule: {
    /** 시작 모드 */
    mode: StartModeType;

    /** 예약 시작 시간 (ISO 8601 with timezone) */
    startDateTime?: string;

    /** 타임존 (IANA timezone, 예: "Asia/Seoul") */
    timezone: string;

    /** PC 부팅 시 자동 재개 */
    autoStart: boolean;
  };

  /** 근무 시간 설정 */
  workingHours: {
    /** 시작 시간 (0-23) */
    start: number;

    /** 종료 시간 (0-23) */
    end: number;
  };

  /** 배치 크기 (한 번에 처리할 종 수) */
  batchSize: number;

  /** 배치 간격 (분 단위) */
  batchInterval: number;

  /** 최대 재시도 횟수 */
  maxRetries: number;

  /** 재시도 지연 시간 (초 단위) */
  retryDelay: number;

  /** 우선순위 */
  priority: PriorityType;

  /** 알림 설정 */
  notifications: {
    /** 작업 완료 시 알림 */
    onComplete: boolean;

    /** 일일 할당량 달성 시 알림 */
    onDailyQuotaReached: boolean;

    /** 에러 발생 시 알림 */
    onError: boolean;

    /** 소리 알림 활성화 */
    soundEnabled: boolean;
  };

  /** 레이트 리미팅 설정 (선택) */
  rateLimiting?: {
    /** 분당 최대 요청 수 */
    maxRequestsPerMinute: number;

    /** 서버 제한 준수 (429 응답 시 자동 대기) */
    respectServerLimits: boolean;
  };
}

// ============================================================================
// 데이터 모델
// ============================================================================

/**
 * 검증 대상 종 항목
 */
export interface SpeciesItem {
  /** Excel 행 번호 (1-based) */
  rowId: number;

  /** 학명 (필수) */
  scientificName: string;

  /** 국명 (선택) */
  koreanName?: string;

  /** 분류군 (선택, 예: "Magnoliopsida") */
  taxonomyClass?: string;

  /** 현재 상태 */
  status: ValidationStatusType;

  /** 검증 결과 */
  result?: ValidationResult;

  /** 시도 횟수 */
  attempts: number;

  /** 마지막 시도 시간 (ISO 8601) */
  lastAttempt?: string;

  /** 스케줄 예정 시간 (ISO 8601) */
  scheduledAt: string;

  /** 에러 정보 (실패 시) */
  error?: ApiError;
}

/**
 * 검증 결과
 */
export interface ValidationResult {
  /** 유효한 학명 여부 */
  isValid: boolean;

  /** 매칭된 학명 (정규화된 이름) */
  matchedName?: string;

  /** 분류 정보 */
  taxonomyInfo?: TaxonomyInfo;

  /** 데이터 소스 */
  source: DataSourceType;

  /** 검증 시간 (ISO 8601) */
  validatedAt: string;

  /** 추가 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * 분류 정보
 */
export interface TaxonomyInfo {
  kingdom?: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
  species?: string;
  authority?: string;
  rank?: string;
}

/**
 * API 에러
 */
export interface ApiError {
  /** 에러 타입 */
  errorType: ErrorType;

  /** 에러 메시지 */
  message: string;

  /** 상세 정보 (선택) */
  details?: string;

  /** 에러 코드 (HTTP 상태 코드 등) */
  code?: number;

  /** 발생 시간 (ISO 8601) */
  timestamp?: string;
}

// ============================================================================
// 작업 상태
// ============================================================================

/**
 * 검증 작업 정보
 */
export interface ValidationJob {
  /** 작업 ID (UUID) */
  id: string;

  /** 작업 이름 */
  name: string;

  /** 데이터베이스 (WoRMS/LPSN만 지원, CoL 제외) */
  database: SchedulerDatabaseType;

  /** 전체 종 수 */
  totalCount: number;

  /** 일일 할당량 */
  dailyQuota: number;

  /** 처리 기간 (일) */
  durationDays: number;

  /** 시작 일시 (ISO 8601) */
  startDate: string;

  /** 종료 예정 일시 (ISO 8601) */
  endDate: string;

  /** 작업 상태 */
  status: JobStatusType;

  /** 스케줄 설정 */
  config: ScheduleConfig;

  /** 생성 시간 (ISO 8601) */
  createdAt: string;

  /** 마지막 업데이트 시간 (ISO 8601) */
  updatedAt: string;

  /** 진행률 (0-100, UI 표시용) */
  progress?: number;
}

/**
 * 스케줄러 실시간 상태
 */
export interface SchedulerStatus {
  /** 작업 ID */
  jobId: string;

  /** 작업 이름 */
  jobName: string;

  /** 작업 상태 */
  jobStatus: JobStatusType;

  /** 전체 종 수 */
  totalCount: number;

  /** 완료된 종 수 */
  completedCount: number;

  /** 성공한 종 수 */
  successCount: number;

  /** 실패한 종 수 */
  failedCount: number;

  /** 오늘 완료한 종 수 */
  todayCompleted: number;

  /** 일일 할당량 */
  dailyQuota: number;

  /** 전체 진행률 (0-100) */
  progress: number;

  /** 예상 완료 시간 (ISO 8601) */
  estimatedCompletion: string;

  /** 현재 처리 중인 학명 목록 */
  currentBatch: string[];

  /** 마지막 업데이트 시간 (ISO 8601) */
  lastUpdated: string;

  /** 평균 처리 시간 (초) */
  averageProcessingTime?: number;

  /** 에러율 (0-100) */
  errorRate?: number;
}

// ============================================================================
// 알림
// ============================================================================

/**
 * 알림 타입
 */
export type NotificationType =
  | 'job_complete'
  | 'daily_quota_reached'
  | 'error'
  | 'warning'
  | 'info';

/**
 * 알림 메시지
 */
export interface Notification {
  /** 알림 ID */
  id: string;

  /** 알림 제목 */
  title: string;

  /** 알림 내용 */
  message: string;

  /** 알림 타입 */
  notificationType: NotificationType;

  /** 발생 시간 (ISO 8601) */
  timestamp: string;

  /** 읽음 여부 */
  read: boolean;

  /** 관련 작업 ID */
  jobId?: string;
}

// ============================================================================
// 통계
// ============================================================================

/**
 * 작업 통계
 */
export interface JobStatistics {
  /** 작업 ID */
  jobId: string;

  /** 전체 종 수 */
  totalSpecies: number;

  /** 성공률 (0-100) */
  successRate: number;

  /** 평균 처리 시간 (초) */
  averageProcessingTime: number;

  /** 일별 통계 */
  dailyStats: DailyStatistics[];

  /** 에러 분포 */
  errorDistribution: Record<ErrorType, number>;

  /** 데이터 소스별 분포 */
  sourceDistribution: Record<DataSourceType, number>;
}

/**
 * 일별 통계
 */
export interface DailyStatistics {
  /** 날짜 (YYYY-MM-DD) */
  date: string;

  /** 처리한 종 수 */
  processedCount: number;

  /** 성공한 종 수 */
  successCount: number;

  /** 실패한 종 수 */
  failedCount: number;

  /** 평균 처리 시간 (초) */
  averageTime: number;
}

// ============================================================================
// Excel 관련
// ============================================================================

/**
 * Excel 파일 정보
 */
export interface ExcelFileInfo {
  /** 파일 경로 */
  filePath: string;

  /** 파일 이름 */
  fileName: string;

  /** 파일 크기 (bytes) */
  fileSize: number;

  /** 시트 이름 */
  sheetName: string;

  /** 총 행 수 (헤더 제외) */
  totalRows: number;

  /** 유효한 행 수 (빈 행 제외) */
  validRows: number;

  /** 업로드 시간 (ISO 8601) */
  uploadedAt: string;
}

/**
 * Excel 내보내기 옵션
 */
export interface ExcelExportOptions {
  /** 포함할 상태 (빈 배열 = 전체) */
  includeStatuses: ValidationStatusType[];

  /** 컬럼 선택 */
  columns: {
    rowId: boolean;
    scientificName: boolean;
    koreanName: boolean;
    taxonomyClass: boolean;
    status: boolean;
    result: boolean;
    error: boolean;
  };

  /** 정렬 기준 */
  sortBy: 'rowId' | 'scientificName' | 'status';

  /** 정렬 방향 */
  sortOrder: 'asc' | 'desc';
}

// ============================================================================
// Tauri Command 응답 타입
// ============================================================================

/**
 * Tauri command 성공 응답
 */
export interface TauriSuccessResponse<T> {
  success: true;
  data: T;
}

/**
 * Tauri command 에러 응답
 */
export interface TauriErrorResponse {
  success: false;
  error: ApiError;
}

/**
 * Tauri command 응답 (제네릭)
 */
export type TauriResponse<T> = TauriSuccessResponse<T> | TauriErrorResponse;

// ============================================================================
// 타입 가드
// ============================================================================

/**
 * 성공 응답 타입 가드
 */
export function isSuccessResponse<T>(
  response: TauriResponse<T>
): response is TauriSuccessResponse<T> {
  return response.success === true;
}

/**
 * 에러 응답 타입 가드
 */
export function isErrorResponse<T>(
  response: TauriResponse<T>
): response is TauriErrorResponse {
  return response.success === false;
}

/**
 * 유효한 ISO 8601 문자열 검증
 * @param dateString - ISO 8601 형식 문자열
 * @returns 유효한 ISO 8601 문자열 여부
 */
export function isValidISOString(dateString: string): boolean {
  try {
    if (!dateString || typeof dateString !== 'string') return false;

    const date = new Date(dateString);
    if (isNaN(date.getTime())) return false;

    // ISO 8601 형식 확인 (최소한 T나 Z가 포함되어야 함)
    const iso8601Pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
    return iso8601Pattern.test(dateString);
  } catch {
    return false;
  }
}

// ============================================================================
// 유틸리티 함수
// ============================================================================

/**
 * 기본 스케줄 설정 생성
 */
export function createDefaultScheduleConfig(): ScheduleConfig {
  return {
    jobName: '학명 검증 작업',
    totalSpecies: 0,
    dailyQuota: 200,
    durationDays: 15,
    startSchedule: {
      mode: 'immediate',
      timezone: 'Asia/Seoul',
      autoStart: true,
    },
    workingHours: {
      start: 9,
      end: 18,
    },
    batchSize: 8,
    batchInterval: 30,
    maxRetries: 3,
    retryDelay: 60,
    priority: 'normal',
    notifications: {
      onComplete: true,
      onDailyQuotaReached: false,
      onError: true,
      soundEnabled: true,
    },
    rateLimiting: {
      maxRequestsPerMinute: 60,
      respectServerLimits: true,
    },
  };
}

/**
 * 진행률 계산
 */
export function calculateProgress(completed: number, total: number): number {
  if (total === 0) return 0;
  return Math.min(100, Math.round((completed / total) * 100));
}

/**
 * 예상 완료 시간 계산
 * @param remainingCount - 남은 항목 수
 * @param averageTimePerItem - 항목당 평균 처리 시간 (초)
 * @param dailyQuota - 일일 할당량
 * @param workingHoursPerDay - 하루 근무 시간
 * @returns 예상 완료 시간
 */
export function estimateCompletionTime(
  remainingCount: number,
  averageTimePerItem: number,
  dailyQuota: number,
  workingHoursPerDay: number
): Date {
  // 시간당 처리 가능한 최대 개수
  const itemsPerHour = Math.floor((60 * 60) / averageTimePerItem);

  // 하루에 처리 가능한 최대 개수 (근무 시간 기준)
  const maxItemsPerDay = itemsPerHour * workingHoursPerDay;

  // 실제 하루 처리량 (일일 할당량과 물리적 처리 능력 중 작은 값)
  const itemsPerDay = Math.min(dailyQuota, maxItemsPerDay);

  // 필요한 일수 계산
  const daysNeeded = Math.ceil(remainingCount / itemsPerDay);

  // 완료 예정 날짜 계산
  const completion = new Date();
  completion.setDate(completion.getDate() + daysNeeded);
  return completion;
}

/**
 * 에러율 계산
 */
export function calculateErrorRate(failedCount: number, totalCount: number): number {
  if (totalCount === 0) return 0;
  return Math.round((failedCount / totalCount) * 100);
}
