/**
 * 글로벌 API Rate Limiter
 *
 * 다중 사용자 환경에서 외부 API(WoRMS, CoL)로 나가는 요청을
 * 서버 레벨에서 제어하여 API 차단을 방지합니다.
 *
 * @example
 * // WoRMS API 호출
 * const result = await globalAPILimiter.executeWoRMS(async () => {
 *   return await fetch('https://marinespecies.org/...');
 * });
 */

type APIType = 'worms' | 'col';

interface QueueItem<T> {
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
  enqueuedAt: number;
  userId?: string; // IP 기반 사용자 식별
}

interface QueueStats {
  queueLength: number;
  processing: boolean;
  totalProcessed: number;
  averageWaitTime: number;
  currentDelay: number;
}

export class GlobalAPIRateLimiter {
  // API별 요청 큐
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private wormsQueue: Array<QueueItem<any>> = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private colQueue: Array<QueueItem<any>> = [];

  // 처리 중 플래그
  private wormsProcessing = false;
  private colProcessing = false;

  // 통계
  private stats = {
    worms: {
      totalProcessed: 0,
      totalWaitTime: 0,
      lastProcessedAt: 0
    },
    col: {
      totalProcessed: 0,
      totalWaitTime: 0,
      lastProcessedAt: 0
    }
  };

  // API별 최소 지연 시간 (ms)
  private readonly MIN_DELAYS = {
    worms: 1000,  // WoRMS: 1초 (초당 1회)
    col: 800      // CoL: 0.8초 (초당 1.25회)
  };

  // 최대 큐 길이 (DoS 방지)
  private readonly MAX_QUEUE_LENGTH = 1000;

  /**
   * WoRMS API 호출 (큐 시스템 사용)
   */
  async executeWoRMS<T>(
    fn: () => Promise<T>,
    userId?: string
  ): Promise<T> {
    return this.enqueue('worms', fn, userId);
  }

  /**
   * CoL API 호출 (큐 시스템 사용)
   */
  async executeCOL<T>(
    fn: () => Promise<T>,
    userId?: string
  ): Promise<T> {
    return this.enqueue('col', fn, userId);
  }

  /**
   * 요청을 큐에 추가하고 처리 대기
   */
  private enqueue<T>(
    apiType: APIType,
    fn: () => Promise<T>,
    userId?: string
  ): Promise<T> {
    const queue = apiType === 'worms' ? this.wormsQueue : this.colQueue;

    // DoS 방지: 큐가 너무 길면 거부
    if (queue.length >= this.MAX_QUEUE_LENGTH) {
      return Promise.reject(
        new Error(
          `서버가 현재 많은 요청을 처리 중입니다. ` +
          `${apiType.toUpperCase()} 대기열: ${queue.length}개. ` +
          `잠시 후 다시 시도해주세요.`
        )
      );
    }

    return new Promise<T>((resolve, reject) => {
      const item: QueueItem<T> = {
        execute: fn,
        resolve,
        reject,
        enqueuedAt: Date.now(),
        userId
      };

      queue.push(item);

      // 큐 처리 시작 (await 하지 않음 - 백그라운드 처리)
      // processWormsQueue/processColQueue 내부에서 wormsProcessing 플래그로 중복 실행 방지
      if (apiType === 'worms' && !this.wormsProcessing) {
        this.processWormsQueue().catch(err => {
          console.error('[GlobalAPILimiter] WoRMS queue processing error:', err);
        });
      } else if (apiType === 'col' && !this.colProcessing) {
        this.processColQueue().catch(err => {
          console.error('[GlobalAPILimiter] CoL queue processing error:', err);
        });
      }
    });
  }

  /**
   * WoRMS 큐 처리
   */
  private async processWormsQueue(): Promise<void> {
    if (this.wormsProcessing || this.wormsQueue.length === 0) {
      return;
    }

    this.wormsProcessing = true;

    while (this.wormsQueue.length > 0) {
      const item = this.wormsQueue.shift();
      if (!item) break;

      const waitTime = Date.now() - item.enqueuedAt;

      try {
        // 실제 API 호출
        const result = await item.execute();
        item.resolve(result);

        // 통계 업데이트
        this.stats.worms.totalProcessed++;
        this.stats.worms.totalWaitTime += waitTime;
        this.stats.worms.lastProcessedAt = Date.now();

        // API 보호를 위한 지연
        if (this.wormsQueue.length > 0) {
          await this.delay(this.MIN_DELAYS.worms);
        }
      } catch (error) {
        item.reject(error as Error);
      }
    }

    this.wormsProcessing = false;
  }

  /**
   * CoL 큐 처리
   */
  private async processColQueue(): Promise<void> {
    if (this.colProcessing || this.colQueue.length === 0) {
      return;
    }

    this.colProcessing = true;

    while (this.colQueue.length > 0) {
      const item = this.colQueue.shift();
      if (!item) break;

      const waitTime = Date.now() - item.enqueuedAt;

      try {
        // 실제 API 호출
        const result = await item.execute();
        item.resolve(result);

        // 통계 업데이트
        this.stats.col.totalProcessed++;
        this.stats.col.totalWaitTime += waitTime;
        this.stats.col.lastProcessedAt = Date.now();

        // API 보호를 위한 지연
        if (this.colQueue.length > 0) {
          await this.delay(this.MIN_DELAYS.col);
        }
      } catch (error) {
        item.reject(error as Error);
      }
    }

    this.colProcessing = false;
  }

  /**
   * 지연 함수
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 현재 큐 상태 조회 (관리자용)
   */
  getStats(): Record<APIType, QueueStats> {
    return {
      worms: {
        queueLength: this.wormsQueue.length,
        processing: this.wormsProcessing,
        totalProcessed: this.stats.worms.totalProcessed,
        averageWaitTime: this.stats.worms.totalProcessed > 0
          ? Math.round(this.stats.worms.totalWaitTime / this.stats.worms.totalProcessed)
          : 0,
        currentDelay: this.MIN_DELAYS.worms
      },
      col: {
        queueLength: this.colQueue.length,
        processing: this.colProcessing,
        totalProcessed: this.stats.col.totalProcessed,
        averageWaitTime: this.stats.col.totalProcessed > 0
          ? Math.round(this.stats.col.totalWaitTime / this.stats.col.totalProcessed)
          : 0,
        currentDelay: this.MIN_DELAYS.col
      }
    };
  }

  /**
   * 예상 대기 시간 계산 (초 단위)
   */
  getEstimatedWaitTime(apiType: APIType): number {
    const queue = apiType === 'worms' ? this.wormsQueue : this.colQueue;
    const delay = this.MIN_DELAYS[apiType];

    // 큐에 있는 요청 수 × 지연 시간 (밀리초 → 초)
    return Math.round((queue.length * delay) / 1000);
  }

  /**
   * 큐 상태를 사용자 친화적 메시지로 변환
   */
  getQueueMessage(apiType: APIType): string | null {
    const queueLength = apiType === 'worms'
      ? this.wormsQueue.length
      : this.colQueue.length;

    if (queueLength === 0) {
      return null;
    }

    const waitSeconds = this.getEstimatedWaitTime(apiType);
    const apiName = apiType === 'worms' ? 'WoRMS' : 'CoL';

    if (waitSeconds < 5) {
      return null; // 5초 미만은 표시 안 함
    } else if (waitSeconds < 60) {
      return `${apiName} 서버 보호를 위해 약 ${waitSeconds}초 대기 중입니다. (대기: ${queueLength}명)`;
    } else {
      const minutes = Math.round(waitSeconds / 60);
      return `${apiName} 서버 보호를 위해 약 ${minutes}분 대기 중입니다. (대기: ${queueLength}명)`;
    }
  }

  /**
   * 메모리 정리 (오래된 통계 리셋)
   */
  cleanup(): void {
    const oneDayAgo = Date.now() - 86400000;

    // 하루가 지난 통계는 리셋
    if (this.stats.worms.lastProcessedAt < oneDayAgo) {
      this.stats.worms = { totalProcessed: 0, totalWaitTime: 0, lastProcessedAt: 0 };
    }
    if (this.stats.col.lastProcessedAt < oneDayAgo) {
      this.stats.col = { totalProcessed: 0, totalWaitTime: 0, lastProcessedAt: 0 };
    }
  }
}

// 싱글톤 인스턴스
export const globalAPILimiter = new GlobalAPIRateLimiter();

// 정리 작업 스케줄링 (24시간마다)
if (typeof window === 'undefined') {
  setInterval(() => globalAPILimiter.cleanup(), 86400000);
}
