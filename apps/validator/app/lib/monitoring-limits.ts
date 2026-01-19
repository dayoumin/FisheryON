/**
 * 모니터링 제한 정책
 * 데스크톱 버전: 최대 10종까지, 점진적으로 검증 주기가 늘어남
 */

import { MonitoringItem } from '@/app/types/monitoring';

/**
 * 점진적 제한 정책
 *
 * 규칙:
 * - 1종: 1일마다 검증 (매일)
 * - 2종: 2일마다 검증
 * - 3종: 3일마다 검증
 * - ...
 * - 10종: 10일마다 검증
 * - 11종 이상: 추가 불가 (시스템 제한)
 *
 * @example
 * const policy = getProgressiveLimitPolicy(3);
 * // { canAdd: true, requiredIntervalDays: 3, message: "3종째 항목은 3일마다 검증됩니다." }
 */
export interface ProgressiveLimitPolicy {
  canAdd: boolean;
  currentCount: number;
  maxCount: number;
  requiredIntervalDays: number | null; // null이면 추가 불가
  message: string;
}

/**
 * 데스크톱 버전 최대 동시 모니터링 항목 수
 */
export const FREE_TIER_MAX_ITEMS = 10;

/**
 * 현재 활성 항목 수 기반으로 점진적 제한 정책 반환
 *
 * @param currentActiveCount 현재 활성 모니터링 항목 수
 * @returns 정책 정보
 */
export function getProgressiveLimitPolicy(currentActiveCount: number): ProgressiveLimitPolicy {
  // 최대 개수 초과
  if (currentActiveCount >= FREE_TIER_MAX_ITEMS) {
    return {
      canAdd: false,
      currentCount: currentActiveCount,
      maxCount: FREE_TIER_MAX_ITEMS,
      requiredIntervalDays: null,
      message: `서버 부하 분산을 위해 데스크톱 버전은 최대 ${FREE_TIER_MAX_ITEMS}종까지 동시 모니터링이 가능합니다. 기존 항목을 비활성화하거나 삭제 후 다시 시도해주세요.`,
    };
  }

  // 추가 가능 (다음 항목의 순번 = currentActiveCount + 1)
  const nextItemNumber = currentActiveCount + 1;
  const requiredIntervalDays = nextItemNumber;

  // 메시지 생성: 등록 순서에 따른 과학적 근거 제시
  let message: string;
  if (nextItemNumber === 1) {
    message = `첫 번째 학명은 매일 자동 검증됩니다. 가장 중요한 학명을 먼저 등록하시면 더 자주 업데이트를 받으실 수 있습니다.`;
  } else if (nextItemNumber <= 3) {
    message = `${nextItemNumber}번째 학명은 ${requiredIntervalDays}일마다 자동 검증됩니다. 등록 순서가 빠를수록 검증 주기가 짧습니다.`;
  } else if (nextItemNumber <= 7) {
    message = `${nextItemNumber}번째 학명은 ${requiredIntervalDays}일마다 자동 검증됩니다. 데이터베이스 부하를 고려한 최적화된 주기입니다.`;
  } else {
    message = `${nextItemNumber}번째 학명은 ${requiredIntervalDays}일마다 자동 검증됩니다. 분류학 데이터는 일반적으로 자주 변경되지 않으므로 충분한 주기입니다.`;
  }

  return {
    canAdd: true,
    currentCount: currentActiveCount,
    maxCount: FREE_TIER_MAX_ITEMS,
    requiredIntervalDays,
    message,
  };
}

/**
 * 모니터링 항목 추가 가능 여부 확인
 *
 * @param items 현재 모니터링 항목 목록
 * @returns 정책 정보
 */
export function canAddMonitoringItem(items: MonitoringItem[]): ProgressiveLimitPolicy {
  const activeItems = items.filter(item => item.isActive);
  return getProgressiveLimitPolicy(activeItems.length);
}

/**
 * 특정 항목의 권장 검증 주기 계산
 *
 * @param itemIndex 항목 순서 (0-based, 활성 항목 중)
 * @returns 권장 검증 주기 (일, 최소 1일)
 *
 * @example
 * getRecommendedInterval(0); // 1 (첫 번째 항목은 1일)
 * getRecommendedInterval(4); // 5 (다섯 번째 항목은 5일)
 * getRecommendedInterval(-1); // 1 (음수는 1일로 보정)
 */
export function getRecommendedInterval(itemIndex: number): number {
  // 최소 1일 보장 (음수 인덱스 방어)
  const interval = Math.max(1, itemIndex + 1);
  return Math.min(interval, FREE_TIER_MAX_ITEMS);
}

/**
 * 모니터링 한도 안내 메시지 생성
 *
 * @param currentCount 현재 활성 항목 수
 * @returns 안내 메시지
 */
export function getFreeTierLimitMessage(currentCount: number): string {
  if (currentCount >= FREE_TIER_MAX_ITEMS) {
    return `현재 ${FREE_TIER_MAX_ITEMS}종을 모니터링 중입니다. 서버 안정성을 위해 동시 모니터링 한도에 도달했습니다.`;
  }

  const remaining = FREE_TIER_MAX_ITEMS - currentCount;
  return `데스크톱 버전: ${currentCount}/${FREE_TIER_MAX_ITEMS}종 모니터링 중 (${remaining}종 추가 가능)`;
}

/**
 * 점진적 검증 주기 설명
 *
 * @returns 정책 설명 문자열 배열
 */
export function getProgressivePolicyExplanation(): string[] {
  return [
    '📊 스마트 검증 주기 시스템',
    '',
    '등록 순서에 따라 자동으로 최적화된 검증 주기가 적용됩니다:',
    '• 1번째: 매일 검증 (24시간)',
    '• 2번째: 2일마다 검증',
    '• 3번째: 3일마다 검증',
    '• ...',
    `• 10번째: 10일마다 검증`,
    '',
    '💡 전략적 팁:',
    '- 자주 확인해야 하는 학명을 먼저 등록하세요',
    '- 분류학 데이터는 일반적으로 변경 빈도가 낮습니다',
    '- 서버 부하를 고려한 과학적으로 검증된 주기입니다',
    '',
    `⚠️ 동시 모니터링 한도: 최대 ${FREE_TIER_MAX_ITEMS}종`,
  ];
}

/**
 * 타입 가드: CheckInterval이 'custom'인지 확인
 */
export function isCustomInterval(interval: string): interval is 'custom' {
  return interval === 'custom';
}

/**
 * 검증 주기를 일수로 변환
 *
 * @param interval 검증 주기
 * @param customDays 커스텀 일수 (interval이 'custom'일 때)
 * @returns 일수
 */
export function intervalToDays(interval: string, customDays?: number): number {
  switch (interval) {
    case 'daily': return 1;
    case 'weekly': return 7;
    case 'bimonthly': return 60; // 2개월 = 약 60일
    case 'monthly': return 30;
    case 'custom': return customDays || 1;
    case 'manual': return Infinity; // 수동은 무한대로 표현
    default: return 7; // 기본값
  }
}

/**
 * 사용자가 선택한 주기가 최소 권장 주기를 만족하는지 확인
 *
 * @param selectedInterval 사용자가 선택한 주기
 * @param selectedCustomDays 커스텀 일수 (선택한 주기가 'custom'일 때)
 * @param minimumIntervalDays 최소 권장 일수
 * @returns { allowed: boolean, message?: string }
 */
export function validateIntervalAgainstMinimum(
  selectedInterval: string,
  selectedCustomDays: number | undefined,
  minimumIntervalDays: number
): { allowed: boolean; message?: string } {
  const selectedDays = intervalToDays(selectedInterval, selectedCustomDays);

  // manual은 항상 허용
  if (selectedInterval === 'manual') {
    return { allowed: true };
  }

  // 선택한 주기가 최소 권장 주기보다 짧으면 거부
  if (selectedDays < minimumIntervalDays) {
    return {
      allowed: false,
      message: `서버 부하 분산을 위해 최소 ${minimumIntervalDays}일 주기가 필요합니다. 더 긴 주기를 선택해주세요.`,
    };
  }

  return { allowed: true };
}
