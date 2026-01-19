/**
 * 무료 버전 제한 안내 배너
 * 모니터링 추가 시 점진적 제한 정책 안내
 */

import React from 'react';
import { AlertCircle, Info } from 'lucide-react';
import { getProgressiveLimitPolicy, getProgressivePolicyExplanation } from '@/app/lib/monitoring-limits';
import { MonitoringItem } from '@/app/types/monitoring';

interface FreeTierLimitBannerProps {
  items: MonitoringItem[];
  className?: string;
}

/**
 * 무료 버전 제한 안내 배너
 *
 * 표시 내용:
 * - 현재 사용량 (예: "3/10종 사용 중")
 * - 다음 추가 시 검증 주기 (예: "4종째는 4일마다 검증")
 * - 제한 도달 시 경고 (예: "최대 10종까지 가능")
 */
export function FreeTierLimitBanner({ items, className = '' }: FreeTierLimitBannerProps): React.ReactElement {
  const policy = getProgressiveLimitPolicy(items.filter(item => item.isActive).length);

  // 제한 도달 시 경고 배너
  if (!policy.canAdd) {
    return (
      <div
        className={`flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg ${className}`}
        role="alert"
      >
        <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="font-semibold text-red-800 dark:text-red-200 mb-1">
            무료 버전 제한 도달
          </p>
          <p className="text-sm text-red-700 dark:text-red-300">{policy.message}</p>
        </div>
      </div>
    );
  }

  // 일반 안내 배너
  return (
    <div
      className={`flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-lg ${className}`}
    >
      <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="font-semibold text-blue-800 dark:text-blue-200 mb-1">
          무료 버전: {policy.currentCount}/{policy.maxCount}종 사용 중
        </p>
        <p className="text-sm text-blue-700 dark:text-blue-300 mb-2">{policy.message}</p>
        <details className="text-xs text-blue-600 dark:text-blue-400">
          <summary className="cursor-pointer hover:underline">점진적 제한 정책 보기</summary>
          <div className="mt-2 pl-4 space-y-1">
            {getProgressivePolicyExplanation().map((line, index) => (
              <p key={index}>{line}</p>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}

/**
 * 간단한 인라인 제한 안내 (작은 공간용)
 */
export function FreeTierLimitInline({ items }: { items: MonitoringItem[] }): React.ReactElement {
  const policy = getProgressiveLimitPolicy(items.filter(item => item.isActive).length);

  if (!policy.canAdd) {
    return (
      <span className="text-sm text-red-600 dark:text-red-400 font-medium">
        ⚠️ 최대 {policy.maxCount}종 도달
      </span>
    );
  }

  return (
    <span className="text-sm text-gray-600 dark:text-gray-400">
      {policy.currentCount}/{policy.maxCount}종 (다음: {policy.requiredIntervalDays}일마다)
    </span>
  );
}
