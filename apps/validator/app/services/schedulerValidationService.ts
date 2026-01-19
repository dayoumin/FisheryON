/**
 * 스케줄러 전용 검증 서비스
 *
 * 배치 단위로 학명을 검증하고 결과를 DB에 저장합니다.
 */

import { invoke } from '@tauri-apps/api/core';
import type { SpeciesItem } from '@/app/types/scheduler';
import { SchedulerLimitManager } from '@/app/lib/scheduler-limits';

interface ValidationResult {
  isValid: boolean;
  matchedName?: string;
  source: 'worms' | 'col' | 'lpsn' | 'nibr';
  validatedAt: string;
  metadata?: Record<string, unknown>;
}

/**
 * WoRMS API를 통한 학명 검증
 */
async function validateWithWoRMS(scientificName: string): Promise<ValidationResult | null> {
  try {
    const response = await fetch(`/api/validate/worms?name=${encodeURIComponent(scientificName)}`);

    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    if (!data.isValid) {
      return null;
    }

    return {
      isValid: true,
      matchedName: data.acceptedName || scientificName,
      source: 'worms',
      validatedAt: new Date().toISOString(),
      metadata: {
        taxonId: data.taxonId,
        rank: data.rank,
        status: data.status,
      },
    };
  } catch (error) {
    console.error('[WoRMS] Validation error:', error);
    return null;
  }
}

/**
 * CoL API를 통한 학명 검증
 */
async function validateWithCoL(scientificName: string): Promise<ValidationResult | null> {
  try {
    const response = await fetch(`/api/validate/col?name=${encodeURIComponent(scientificName)}`);

    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    if (!data.isValid) {
      return null;
    }

    return {
      isValid: true,
      matchedName: data.acceptedName || scientificName,
      source: 'col',
      validatedAt: new Date().toISOString(),
      metadata: {
        taxonId: data.taxonId,
        rank: data.rank,
        status: data.status,
      },
    };
  } catch (error) {
    console.error('[CoL] Validation error:', error);
    return null;
  }
}

/**
 * 단일 학명 검증 (WoRMS -> CoL 순서)
 */
export async function validateSpecies(
  scientificName: string,
  dataSources: Array<'worms' | 'col' | 'lpsn' | 'nibr'> = ['worms', 'col']
): Promise<ValidationResult | null> {
  // WoRMS 우선 시도
  if (dataSources.includes('worms')) {
    const wormsResult = await validateWithWoRMS(scientificName);
    if (wormsResult) {
      return wormsResult;
    }
  }

  // CoL 시도
  if (dataSources.includes('col')) {
    const colResult = await validateWithCoL(scientificName);
    if (colResult) {
      return colResult;
    }
  }

  // 모두 실패
  return null;
}

/**
 * 배치 단위 학명 검증
 *
 * @param jobId - 작업 ID
 * @param items - 검증할 종 항목 배치
 * @param onProgress - 진행 상황 콜백 (현재 인덱스, 전체 개수)
 * @returns 성공/실패 개수
 */
export async function validateBatch(
  jobId: string,
  items: SpeciesItem[],
  onProgress?: (current: number, total: number) => void
): Promise<{ successCount: number; failedCount: number }> {
  let successCount = 0;
  let failedCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];

    try {
      // 진행 상황 보고
      onProgress?.(i + 1, items.length);

      // 검증 수행
      const result = await validateSpecies(item.scientificName);

      if (result) {
        // 성공: DB 업데이트
        await invoke('update_species_result', {
          jobId,
          rowId: item.rowId,
          status: 'success',
          result: JSON.stringify(result),
          error: null,
        });
        successCount++;
      } else {
        // 실패: DB 업데이트 (재시도 카운트는 DB에서 자동 증가)
        await invoke('update_species_result', {
          jobId,
          rowId: item.rowId,
          status: 'failed',
          result: null,
          error: 'No matching result found',
        });
        failedCount++;
      }

      // 레이트 리미팅: 요청 간 딜레이 (1초)
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`[Batch] Validation error for ${item.scientificName}:`, error);

      // 에러: DB 업데이트
      await invoke('update_species_result', {
        jobId,
        rowId: item.rowId,
        status: 'failed',
        result: null,
        error: error instanceof Error ? error.message : String(error),
      });

      failedCount++;
    }
  }

  return { successCount, failedCount };
}

/**
 * 스케줄러 작업 실행기
 *
 * 주기적으로 배치를 가져와서 검증을 수행합니다.
 */
export class SchedulerExecutor {
  private jobId: string;
  private isRunning: boolean = false;
  private intervalId: NodeJS.Timeout | null = null;

  constructor(jobId: string) {
    this.jobId = jobId;
  }

  /**
   * 스케줄러 시작
   */
  async start(
    batchSize: number = 10,
    intervalMinutes: number = 25,
    dailyQuota: number = 200,
    workingHours?: { start: number; end: number }
  ): Promise<void> {
    if (this.isRunning) {
      console.warn('[Scheduler] Already running');
      return;
    }

    this.isRunning = true;

    // 즉시 첫 배치 실행
    await this.processBatch(batchSize, dailyQuota, workingHours);

    // 주기적 실행 설정
    this.intervalId = setInterval(async () => {
      if (this.isRunning) {
        await this.processBatch(batchSize, dailyQuota, workingHours);
      }
    }, intervalMinutes * 60 * 1000);

    console.log(`[Scheduler] Started for job ${this.jobId}`);
  }

  /**
   * 스케줄러 중지
   */
  stop(): void {
    this.isRunning = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    console.log(`[Scheduler] Stopped for job ${this.jobId}`);
  }

  /**
   * 배치 처리
   */
  private async processBatch(
    batchSize: number,
    dailyQuota: number,
    workingHours?: { start: number; end: number }
  ): Promise<void> {
    try {
      // 1. 근무 시간 체크
      if (workingHours) {
        const isWorkingTime = await invoke<boolean>('is_working_hours', {
          startHour: workingHours.start,
          endHour: workingHours.end,
        });

        if (!isWorkingTime) {
          console.log('[Scheduler] Outside working hours, skipping batch');
          return;
        }
      }

      // 2. 일일 할당량 예약 (원자적 연산으로 race condition 방지)
      const reservation = SchedulerLimitManager.reserveDailyQuota(batchSize);
      if (!reservation.reserved) {
        console.log(`[Scheduler] Daily quota exceeded: ${reservation.message}`);
        console.log(`[Scheduler] Available: ${reservation.available}, Requested: ${batchSize}`);
        return;
      }
      console.log(`[Scheduler] Reserved ${reservation.reservedAmount} species (${reservation.available} remaining)`);

      // 3. 기존 DB 기반 일일 할당량 체크
      const canProcess = await invoke<boolean>('check_daily_quota', {
        jobId: this.jobId,
        dailyQuota: Math.min(dailyQuota, 300), // 최대 300종 제한
      });

      if (!canProcess) {
        console.log('[Scheduler] Daily quota reached, stopping for today');
        // 예약한 할당량 반환 (Bug Fix #1: DB 할당량 초과로 조기 반환)
        SchedulerLimitManager.releaseDailyQuota(batchSize);
        console.log(`[Scheduler] Released ${batchSize} reserved quota`);
        return;
      }

      // 4. 다음 배치 가져오기
      const batch = await invoke<SpeciesItem[]>('get_next_batch', {
        jobId: this.jobId,
        batchSize,
      });

      if (batch.length === 0) {
        console.log('[Scheduler] No more items to process');

        // 예약한 할당량 반환 (Bug Fix #1: 빈 배치로 조기 반환)
        SchedulerLimitManager.releaseDailyQuota(batchSize);
        console.log(`[Scheduler] Released ${batchSize} reserved quota`);

        // 작업 완료 시 실행 기록 업데이트
        const status = await invoke<{ totalProcessed: number }>('get_job_total_processed', {
          jobId: this.jobId,
        });
        SchedulerLimitManager.completeExecutionRecord(this.jobId, status.totalProcessed);

        this.stop();
        return;
      }

      // Bug Fix #2: 실제 배치 크기가 예약량보다 작으면 초과분 반환
      if (batch.length < batchSize) {
        const excessReservation = batchSize - batch.length;
        SchedulerLimitManager.releaseDailyQuota(excessReservation);
        console.log(`[Scheduler] Released ${excessReservation} excess quota (reserved: ${batchSize}, actual: ${batch.length})`);
      }

      console.log(`[Scheduler] Processing batch of ${batch.length} items`);

      // 5. 배치 검증 수행
      const { successCount, failedCount } = await validateBatch(
        this.jobId,
        batch,
        (current, total) => {
          console.log(`[Scheduler] Progress: ${current}/${total}`);
        }
      );

      console.log(`[Scheduler] Batch completed: ${successCount} success, ${failedCount} failed`);

      // 6. 일일 할당량은 이미 reserveDailyQuota()에서 예약됨 (업데이트 불필요)
      // 7. 작업 상태는 DB에서 자동으로 업데이트됨 (update_species_result 호출 시)
    } catch (error) {
      console.error('[Scheduler] Batch processing error:', error);

      // Bug Fix #1: 에러 발생 시 예약한 할당량 반환
      // 이미 예약했지만 처리하지 못한 경우이므로 batchSize 전체를 반환
      SchedulerLimitManager.releaseDailyQuota(batchSize);
      console.log(`[Scheduler] Released ${batchSize} reserved quota due to error`);
    }
  }

  /**
   * 실행 중 여부
   */
  isActive(): boolean {
    return this.isRunning;
  }
}
