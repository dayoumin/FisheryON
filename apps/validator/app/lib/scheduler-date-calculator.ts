/**
 * 자동 검증 스케줄러 일정 계산 유틸리티
 *
 * 지원 데이터베이스:
 * - WoRMS: 실시간 API (연간 3회 제한)
 * - LPSN: Supabase 데이터
 * - CoL: 제외 (주기적 업데이트에 맞지 않음)
 */

import type { SchedulerDatabaseType } from '@/app/types/scheduler';

export interface ScheduleCalculation {
  // 날짜 계산
  minEndDate: Date; // 최대 속도 기준 종료일
  recommendedEndDate: Date; // 권장 속도 기준 종료일
  customEndDate: Date; // 사용자 설정 종료일

  // 일일 할당량
  minDailyQuota: number; // DB 기준 최소 할당량
  recommendedDailyQuota: number; // DB 권장 할당량
  maxDailyQuota: number; // DB 기준 최대 할당량

  // 기간
  minDays: number; // 최소 일수
  recommendedDays: number; // 권장 일수
  customDays: number; // 사용자 설정 일수

  // 통계
  totalSpecies: number;
  database: SchedulerDatabaseType;
  hoursPerDay: number;
  customDailyQuota: number;
  customHourlyRate: number;
  recommendedHourlyRate: number;
  maxHourlyRate: number;
}

/**
 * 데이터베이스별 권장 설정
 */
const DB_LIMITS: Record<
  SchedulerDatabaseType,
  {
    maxDailyQuota: number;
    recommendedDailyQuota: number;
    minDailyQuota: number;
    workingHoursPerDay: number;
  }
> = {
  worms: {
    maxDailyQuota: 300, // WoRMS API 안정성 고려
    recommendedDailyQuota: 200,
    minDailyQuota: 50,
    workingHoursPerDay: 5, // 하루 5시간 분산 처리
  },
  lpsn: {
    maxDailyQuota: 1000, // Supabase 기반, 제한 완화
    recommendedDailyQuota: 500,
    minDailyQuota: 100,
    workingHoursPerDay: 8,
  },
  // CoL은 제외 (주기적 업데이트에 맞지 않음)
} as const;

/**
 * 일정 계산 (핵심 로직)
 */
export function calculateSchedule(
  totalSpecies: number,
  startDate: Date,
  dailyQuota: number,
  database: SchedulerDatabaseType
): ScheduleCalculation {
  const limits = DB_LIMITS[database];
  const normalizedDailyQuota = clampDailyQuota(dailyQuota, database);

  // 최소 일수 (최대 속도)
  const minDays = Math.ceil(totalSpecies / limits.maxDailyQuota);
  const minEndDate = new Date(startDate);
  minEndDate.setDate(minEndDate.getDate() + minDays);

  // 권장 일수
  const recommendedDays = Math.ceil(totalSpecies / limits.recommendedDailyQuota);
  const recommendedEndDate = new Date(startDate);
  recommendedEndDate.setDate(recommendedEndDate.getDate() + recommendedDays);

  // 사용자 설정 일수
  const customDays = Math.ceil(totalSpecies / normalizedDailyQuota);
  const customEndDate = new Date(startDate);
  customEndDate.setDate(customEndDate.getDate() + customDays);

  return {
    minEndDate,
    recommendedEndDate,
    customEndDate,
    minDailyQuota: limits.minDailyQuota,
    recommendedDailyQuota: limits.recommendedDailyQuota,
    maxDailyQuota: limits.maxDailyQuota,
    minDays,
    recommendedDays,
    customDays,
    totalSpecies,
    database,
    hoursPerDay: limits.workingHoursPerDay,
    customDailyQuota: normalizedDailyQuota,
    customHourlyRate: normalizedDailyQuota / limits.workingHoursPerDay,
    recommendedHourlyRate: limits.recommendedDailyQuota / limits.workingHoursPerDay,
    maxHourlyRate: limits.maxDailyQuota / limits.workingHoursPerDay,
  };
}

/**
 * 종료일 기반 일일 할당량 계산 (역계산)
 */
export function calculateDailyQuotaFromEndDate(
  totalSpecies: number,
  startDate: Date,
  endDate: Date
): number {
  const diffTime = endDate.getTime() - startDate.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    throw new Error('종료일은 시작일보다 이후여야 합니다.');
  }

  return Math.ceil(totalSpecies / diffDays);
}

/**
 * 일정 유효성 검증
 */
export function validateSchedule(
  calculation: ScheduleCalculation,
  startDate: Date,
  endDate: Date
): { valid: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 종료일이 시작일보다 이전인지 확인
  if (endDate <= startDate) {
    errors.push('종료일은 시작일보다 이후여야 합니다.');
  }

  // 최소 기간보다 짧은지 확인
  if (endDate < calculation.minEndDate) {
    const minDateStr = calculation.minEndDate.toLocaleDateString('ko-KR');
    errors.push(
      `종료일이 너무 빠릅니다. 최소 ${calculation.minDays}일 필요 (${minDateStr} 이후)`
    );
  }

  // 권장 기간보다 짧은지 경고
  if (endDate < calculation.recommendedEndDate) {
    const recDateStr = calculation.recommendedEndDate.toLocaleDateString('ko-KR');
    warnings.push(
      `권장 기간보다 짧습니다. 권장: ${calculation.recommendedDays}일 (${recDateStr})`
    );
  }

  // 너무 긴 기간 경고 (1년 초과)
  const oneYearLater = new Date(startDate);
  oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

  if (endDate > oneYearLater) {
    warnings.push('작업 기간이 1년을 초과합니다. 더 짧은 기간을 권장합니다.');
  }

  // 시간당 처리 속도 검증 (하루 5시간/8시간 분산 처리)
  const speciesPerHour = calculation.customHourlyRate;

  // 시간당 60종 이상 = 1분당 1종 이상 처리 필요 (API 부담 경고)
  if (speciesPerHour > 60) {
    warnings.push(
      `시간당 ${Math.round(speciesPerHour)}종 처리 필요 (하루 ${calculation.hoursPerDay}시간 기준). ` +
      `1분에 1종 이상 처리해야 합니다. 일정을 늘리는 것을 권장합니다.`
    );
  }

  // 참고: 시간당 처리 속도가 느린 것은 백그라운드 자동 실행이므로 경고 불필요
  // 사용자는 지정 기간(startDate ~ endDate)만 신경 쓰면 됨

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * 날짜 범위 포맷팅 (UI 표시용)
 */
export function formatDateRange(startDate: Date | string, endDate: Date | string): string {
  const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
  const end = typeof endDate === 'string' ? new Date(endDate) : endDate;

  const startStr = `${start.getMonth() + 1}/${start.getDate()}`;
  const endStr = `${end.getMonth() + 1}/${end.getDate()}`;

  return `${startStr}~${endStr}`;
}

/**
 * 일일 할당량 슬라이더 값 검증
 */
export function clampDailyQuota(
  quota: number,
  database: SchedulerDatabaseType
): number {
  const limits = DB_LIMITS[database];
  return Math.max(limits.minDailyQuota, Math.min(limits.maxDailyQuota, quota));
}
