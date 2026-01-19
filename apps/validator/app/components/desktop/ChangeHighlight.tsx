/**
 * 변경사항 강조 표시 컴포넌트
 *
 * 변경된 필드를 시각적으로 강조하고 이전 값과 비교 표시
 */
'use client';

import React from 'react';
import { StatusChange, ValidationStatus } from '@/app/types/monitoring';
import { AlertTriangle, Info, AlertCircle } from 'lucide-react';

export interface ChangeHighlightProps {
  change: StatusChange;
  compact?: boolean; // 간결한 표시 모드
}

/**
 * 변경 심각도 계산
 */
function getChangeSeverity(change: StatusChange): 'critical' | 'warning' | 'info' {
  const { oldStatus, newStatus } = change;

  // Critical: valid → invalid/unaccepted
  if (oldStatus === 'valid' && (newStatus === 'invalid' || newStatus === 'unaccepted')) {
    return 'critical';
  }

  // Critical: accepted → synonym/invalid
  if (oldStatus !== 'synonym' && newStatus === 'synonym') {
    return 'critical';
  }

  // Warning: status 변경 (다른 경우)
  if (oldStatus !== newStatus) {
    return 'warning';
  }

  // Info: acceptedName만 변경
  if (change.oldAcceptedName !== change.newAcceptedName) {
    return 'info';
  }

  return 'info';
}

/**
 * 심각도별 스타일 클래스
 */
function getSeverityStyle(severity: 'critical' | 'warning' | 'info'): {
  container: string;
  icon: React.ReactElement;
  label: string;
} {
  switch (severity) {
    case 'critical':
      return {
        container: 'bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500',
        icon: <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />,
        label: 'Critical',
      };
    case 'warning':
      return {
        container: 'bg-yellow-50 dark:bg-yellow-900/20 border-l-4 border-yellow-500',
        icon: <AlertTriangle className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />,
        label: 'Warning',
      };
    case 'info':
      return {
        container: 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500',
        icon: <Info className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        label: 'Info',
      };
  }
}

/**
 * 상태 한글 변환
 */
function getStatusLabel(status: ValidationStatus): string {
  switch (status) {
    case 'valid': return '유효';
    case 'invalid': return '무효';
    case 'synonym': return '동의어';
    case 'unaccepted': return '미승인';
    case 'pending': return '보류';
    default: return status;
  }
}

/**
 * 변경사항 강조 표시 컴포넌트
 *
 * React.memo 최적화: change 객체가 변경되지 않으면 re-render 방지
 */
const ChangeHighlight = React.memo(function ChangeHighlight({ change, compact = false }: ChangeHighlightProps) {
  const severity = getChangeSeverity(change);
  const style = getSeverityStyle(severity);

  if (compact) {
    // 간결한 표시 모드 (목록에서 사용)
    return (
      <div className={`flex items-center gap-2 p-2 rounded ${style.container}`}>
        {style.icon}
        <div className="flex-1 text-sm">
          <span className="font-medium text-gray-700 dark:text-gray-300">
            {getStatusLabel(change.oldStatus)} → {getStatusLabel(change.newStatus)}
          </span>
          {change.oldAcceptedName !== change.newAcceptedName && (
            <span className="ml-2 text-gray-600 dark:text-gray-400">
              ({change.oldAcceptedName || '없음'} → {change.newAcceptedName || '없음'})
            </span>
          )}
        </div>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {new Date(change.changedAt).toLocaleDateString('ko-KR')}
        </span>
      </div>
    );
  }

  // 상세 표시 모드
  return (
    <div className={`p-3 rounded-lg ${style.container}`}>
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {style.icon}
          <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
            {style.label}
          </span>
        </div>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {new Date(change.changedAt).toLocaleString('ko-KR')}
        </span>
      </div>

      {/* 변경 내용 */}
      <div className="space-y-2">
        {/* 상태 변경 */}
        {change.oldStatus !== change.newStatus && (
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-gray-700 dark:text-gray-300">상태:</span>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-white dark:bg-gray-800 rounded text-gray-700 dark:text-gray-300">
                {getStatusLabel(change.oldStatus)}
              </span>
              <span className="text-gray-400">→</span>
              <span className="px-2 py-0.5 bg-white dark:bg-gray-800 rounded font-semibold text-gray-900 dark:text-gray-100">
                {getStatusLabel(change.newStatus)}
              </span>
            </div>
          </div>
        )}

        {/* 승인명 변경 */}
        {change.oldAcceptedName !== change.newAcceptedName && (
          <div className="flex items-start gap-2 text-sm">
            <span className="font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">승인명:</span>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="text-gray-500 dark:text-gray-400">이전:</span>
                <span className="italic text-gray-700 dark:text-gray-300">
                  {change.oldAcceptedName || '없음'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500 dark:text-gray-400">현재:</span>
                <span className="italic font-semibold text-gray-900 dark:text-gray-100">
                  {change.newAcceptedName || '없음'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Rank 변경 */}
        {change.oldRank !== change.newRank && change.oldRank && change.newRank && (
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-gray-700 dark:text-gray-300">분류:</span>
            <div className="flex items-center gap-2">
              <span className="text-gray-700 dark:text-gray-300">{change.oldRank}</span>
              <span className="text-gray-400">→</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">{change.newRank}</span>
            </div>
          </div>
        )}

        {/* 설명 */}
        {change.description && (
          <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
            <p className="text-xs text-gray-600 dark:text-gray-400">
              {change.description}
            </p>
          </div>
        )}
      </div>
    </div>
  );
});

export default ChangeHighlight;

/**
 * 변경사항 목록 표시 컴포넌트
 *
 * React.memo 최적화: changes 배열이 변경되지 않으면 re-render 방지
 */
export const ChangeHighlightList = React.memo(function ChangeHighlightList({ changes, maxItems = 3 }: { changes: StatusChange[], maxItems?: number }) {
  if (changes.length === 0) {
    return null;
  }

  const displayChanges = changes.slice(0, maxItems);
  const hasMore = changes.length > maxItems;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          변경 기록 ({changes.length}건)
        </span>
        {hasMore && (
          <span className="text-xs text-gray-500 dark:text-gray-400">
            외 {changes.length - maxItems}건 더보기
          </span>
        )}
      </div>
      <div className="space-y-2">
        {displayChanges.map((change, idx) => (
          <ChangeHighlight key={idx} change={change} compact />
        ))}
      </div>
    </div>
  );
});
