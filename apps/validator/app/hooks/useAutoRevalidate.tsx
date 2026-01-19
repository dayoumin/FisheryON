/**
 * 자동 재검증 Hook
 * MonitoringDashboard에서 자동 재검증 로직을 분리
 */
'use client';

import { MonitoringItem, ValidationStatus, StatusChange } from '@/app/types/monitoring';
import { MonitoringStorage } from '@/app/lib/monitoring-storage';
import * as validationAPI from '@/app/services/validationAPI';
import { ValidationResult } from '@/app/lib/types';

/**
 * 알림 콜백 타입
 */
export type NotificationCallback = (message: string) => void;

/**
 * 진행률 콜백 타입
 */
export type ProgressCallback = (current: number, total: number) => void;

/**
 * ValidationResult를 ValidationStatus로 변환
 */
export function getValidationStatus(result: ValidationResult): ValidationStatus {
  if (result.isValid) {
    if (result.acceptedName && result.acceptedName !== result.scientificName) {
      return 'synonym';
    }
    return 'valid';
  }
  return 'invalid';
}

/**
 * 자동 재검증 실행 (앱 시작 시)
 * @param shouldExitIfNoChanges - 변경사항 없을 때 앱 자동 종료 여부
 * @param onNotify - 알림 콜백 (기본값: alert)
 */
export async function checkAndAutoRevalidate(
  shouldExitIfNoChanges: boolean = false,
  onNotify: NotificationCallback = (msg) => alert(msg)
): Promise<{ changed: number; total: number }> {
  try {
    // 모든 활성 항목 로드
    const allItems = await MonitoringStorage.loadAll();
    const activeItems = allItems.filter((item) => item.isActive);

    if (activeItems.length === 0) {
      return { changed: 0, total: 0 };
    }

    // 재검증이 필요한 항목 찾기 (WoRMS, CoL만 자동 검증)
    const now = new Date();
    const itemsToRecheck = activeItems.filter((item) => {
      // WoRMS, CoL만 자동 검증 지원 (API 사용 가능한 DB)
      if (item.database !== 'worms' && item.database !== 'col') return false;
      // manual 항목은 자동 재검증 제외
      if (item.checkInterval === 'manual') return false;
      // pending 상태는 즉시 재검증 (DB 변경 시)
      if (item.currentStatus === 'pending') return true;
      if (!item.nextCheckAt) return false;
      const nextCheck = new Date(item.nextCheckAt);
      return nextCheck <= now;
    });

    if (itemsToRecheck.length === 0) {
      return { changed: 0, total: 0 };
    }

    // 자동 재검증 실행
    console.log(`자동 재검증 시작: ${itemsToRecheck.length}개 항목`);
    let changedCount = 0;

    // 현재 시간을 한 번만 생성 (중복 제거)
    const currentTime = new Date().toISOString();

    for (const item of itemsToRecheck) {
      try {
        const results = await validationAPI.validateNamesAPI(
          [item.scientificName],
          [item.database]
        );

        if (results && results.length > 0) {
          const result = results[0] as ValidationResult;
          const newStatus = getValidationStatus(result);
          const newAcceptedName = result.acceptedName || item.currentAcceptedName;
          const newRank = result.rank || item.currentRank;

          const hasStatusChanged = newStatus !== item.currentStatus;
          const hasAcceptedNameChanged = newAcceptedName !== item.currentAcceptedName;
          const hasRankChanged = newRank !== item.currentRank;

          const hasChanges = hasStatusChanged || hasAcceptedNameChanged || hasRankChanged;

          // pending → valid/invalid도 변경으로 간주 (첫 검증 결과)
          const isPendingToVerified = item.currentStatus === 'pending' && newStatus !== 'pending';

          if (hasChanges) {
            const change: StatusChange = {
              changedAt: currentTime,
              oldStatus: item.currentStatus,
              newStatus: newStatus,
              oldAcceptedName: item.currentAcceptedName,
              newAcceptedName: newAcceptedName,
              oldRank: item.currentRank,
              newRank: newRank,
            };

            await MonitoringStorage.update(item.id, {
              currentStatus: newStatus,
              currentAcceptedName: newAcceptedName,
              currentRank: newRank,
              lastCheckedAt: currentTime,
              nextCheckAt: MonitoringStorage.calculateNextCheck(
                item.checkInterval,
                currentTime,
                item.customIntervalDays
              ),
              // pending → 첫 검증일 때는 hasChanges를 false로 (baseline 설정)
              hasChanges: !isPendingToVerified,
              // pending → 첫 검증일 때는 히스토리에 기록하지 않음 (baseline)
              changes: isPendingToVerified ? item.changes : [...item.changes, change],
            });

            // pending → 첫 검증은 변경 카운트에 포함하지 않음
            if (!isPendingToVerified) {
              changedCount++;
            }
          } else {
            // 변경 없어도 lastCheckedAt, nextCheckAt 업데이트
            await MonitoringStorage.update(item.id, {
              lastCheckedAt: currentTime,
              nextCheckAt: MonitoringStorage.calculateNextCheck(
                item.checkInterval,
                currentTime,
                item.customIntervalDays
              ),
            });
          }
        }
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error(`Auto-recheck failed for ${item.scientificName}:`, message);
      }
    }

    // 변경사항 처리
    if (changedCount > 0) {
      onNotify(
        `자동 재검증 완료\n\n재검증 항목: ${itemsToRecheck.length}개\n변경 감지: ${changedCount}개`
      );
    } else {
      console.log(`자동 재검증 완료: ${itemsToRecheck.length}개 항목, 변경사항 없음`);

      // 자동 체크 모드에서 변경사항 없으면 앱 종료
      if (shouldExitIfNoChanges) {
        console.log('변경사항 없음 - 앱 종료');
        const { exit } = await import('@tauri-apps/plugin-process');
        await exit(0);
      }
    }

    return { changed: changedCount, total: itemsToRecheck.length };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Auto-revalidate check failed:', message);

    // 오류 발생 시에도 자동 체크 모드면 종료
    if (shouldExitIfNoChanges) {
      const { exit } = await import('@tauri-apps/plugin-process');
      await exit(1);
    }

    throw error;
  }
}

/**
 * 모든 활성 항목 재검증 (진행률 콜백 지원 + Rate Limiting)
 */
export async function recheckAllItems(
  items: MonitoringItem[],
  onProgress?: ProgressCallback,
  options?: { batchSize?: number; delayMs?: number }
): Promise<{ updated: number; errors: number }> {
  const activeItems = items.filter((item) => item.isActive);

  if (activeItems.length === 0) {
    return { updated: 0, errors: 0 };
  }

  let updatedCount = 0;
  let errorCount = 0;
  let processedCount = 0;

  // 현재 시간을 한 번만 생성 (중복 제거)
  const currentTime = new Date().toISOString();

  // Rate Limiting 설정 (기본값: 배치 크기 5, 배치 간 1초 대기)
  const batchSize = options?.batchSize || 5;
  const delayMs = options?.delayMs || 1000;

  // 배치 단위로 처리
  for (let i = 0; i < activeItems.length; i += batchSize) {
    const batch = activeItems.slice(i, Math.min(i + batchSize, activeItems.length));

    // 배치 내 항목들을 병렬로 처리
    await Promise.all(
      batch.map(async (item) => {
        try {
          const results = await validationAPI.validateNamesAPI(
            [item.scientificName],
            [item.database]
          );

          if (results && results.length > 0) {
            const result = results[0] as ValidationResult;
            const newStatus = getValidationStatus(result);
            const newAcceptedName = result.acceptedName || item.currentAcceptedName;
            const newRank = result.rank || item.currentRank;

            const hasStatusChanged = newStatus !== item.currentStatus;
            const hasAcceptedNameChanged = newAcceptedName !== item.currentAcceptedName;
            const hasRankChanged = newRank !== item.currentRank;

            const hasChanges = hasStatusChanged || hasAcceptedNameChanged || hasRankChanged;
            const isPendingToVerified = item.currentStatus === 'pending' && newStatus !== 'pending';

            if (hasChanges) {
              const change: StatusChange = {
                changedAt: currentTime,
                oldStatus: item.currentStatus,
                newStatus: newStatus,
                oldAcceptedName: item.currentAcceptedName,
                newAcceptedName: newAcceptedName,
                oldRank: item.currentRank,
                newRank: newRank,
              };

              await MonitoringStorage.update(item.id, {
                currentStatus: newStatus,
                currentAcceptedName: newAcceptedName,
                currentRank: newRank,
                lastCheckedAt: currentTime,
                nextCheckAt: MonitoringStorage.calculateNextCheck(
                  item.checkInterval,
                  currentTime,
                  item.customIntervalDays
                ),
                // pending → 첫 검증일 때는 hasChanges를 false로 (baseline 설정)
                hasChanges: !isPendingToVerified,
                // pending → 첫 검증일 때는 히스토리에 기록하지 않음 (baseline)
                changes: isPendingToVerified ? item.changes : [...item.changes, change],
              });

              // pending → 첫 검증은 변경 카운트에 포함하지 않음
              if (!isPendingToVerified) {
                updatedCount++;
              }
            } else {
              // 변경사항 없어도 lastCheckedAt와 nextCheckAt 모두 업데이트
              await MonitoringStorage.update(item.id, {
                lastCheckedAt: currentTime,
                nextCheckAt: MonitoringStorage.calculateNextCheck(
                  item.checkInterval,
                  currentTime,
                  item.customIntervalDays
                ),
              });
            }
          }
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Unknown error';
          console.error(`Failed to recheck ${item.scientificName}:`, message);
          errorCount++;
        } finally {
          // 진행률 업데이트 (성공/실패 상관없이)
          processedCount++;
          if (onProgress) {
            onProgress(processedCount, activeItems.length);
          }
        }
      })
    );

    // 배치 간 대기 (마지막 배치는 제외)
    if (i + batchSize < activeItems.length) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  return { updated: updatedCount, errors: errorCount };
}
