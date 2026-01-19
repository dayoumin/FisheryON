/**
 * WoRMS API 연간 사용 쿼터 관리
 *
 * WoRMS는 대량 검증을 연간 3회로 제한합니다.
 * 이는 API 서버 부하를 고려한 권장 사항입니다.
 */

export interface WormsQuotaJob {
  id: string;
  name: string;
  createdAt: string; // ISO 8601
  totalSpecies: number;
  startDate: string;
  endDate: string;
}

export interface WormsQuota {
  year: number;
  usedCount: number;
  maxCount: number; // 항상 3
  jobs: WormsQuotaJob[];
  nextResetDate: string; // 다음 해 1월 1일
}

const WORMS_MAX_ANNUAL_JOBS = 3;

export class WormsQuotaManager {
  private static getStorageKey(year: number): string {
    return `worms-quota-${year}`;
  }

  /**
   * 현재 연도의 쿼터 정보 조회
   */
  static getCurrentYearQuota(): WormsQuota {
    const year = new Date().getFullYear();
    const stored = localStorage.getItem(this.getStorageKey(year));

    if (!stored) {
      return this.createEmptyQuota(year);
    }

    try {
      return JSON.parse(stored);
    } catch (error) {
      console.error('Failed to parse WoRMS quota:', error);
      return this.createEmptyQuota(year);
    }
  }

  /**
   * 빈 쿼터 객체 생성
   */
  private static createEmptyQuota(year: number): WormsQuota {
    const nextResetDate = new Date(year + 1, 0, 1).toISOString();

    return {
      year,
      usedCount: 0,
      maxCount: WORMS_MAX_ANNUAL_JOBS,
      jobs: [],
      nextResetDate,
    };
  }

  /**
   * WoRMS 작업 생성 가능 여부 확인
   */
  static canCreateJob(): { allowed: boolean; message: string; remaining: number } {
    const quota = this.getCurrentYearQuota();
    const remaining = quota.maxCount - quota.usedCount;

    if (quota.usedCount >= quota.maxCount) {
      const resetDate = new Date(quota.nextResetDate).toLocaleDateString('ko-KR');
      return {
        allowed: false,
        message: `WoRMS 연간 제한(${quota.maxCount}회)에 도달했습니다.\n다음 초기화: ${resetDate}`,
        remaining: 0,
      };
    }

    return {
      allowed: true,
      message: `${remaining}회 남았습니다.`,
      remaining,
    };
  }

  /**
   * WoRMS 작업 등록
   */
  static registerJob(
    jobId: string,
    name: string,
    totalSpecies: number,
    startDate: string,
    endDate: string
  ): void {
    const quota = this.getCurrentYearQuota();

    if (quota.usedCount >= quota.maxCount) {
      throw new Error('WoRMS 연간 쿼터를 초과했습니다.');
    }

    quota.usedCount++;
    quota.jobs.push({
      id: jobId,
      name,
      createdAt: new Date().toISOString(),
      totalSpecies,
      startDate,
      endDate,
    });

    localStorage.setItem(this.getStorageKey(quota.year), JSON.stringify(quota));
  }

  /**
   * WoRMS 작업 삭제 (쿼터 복원)
   */
  static unregisterJob(jobId: string): void {
    const quota = this.getCurrentYearQuota();
    const jobIndex = quota.jobs.findIndex((job) => job.id === jobId);

    if (jobIndex === -1) {
      return; // 작업이 없으면 무시
    }

    quota.jobs.splice(jobIndex, 1);
    quota.usedCount = Math.max(0, quota.usedCount - 1);

    localStorage.setItem(this.getStorageKey(quota.year), JSON.stringify(quota));
  }

  /**
   * 과거 연도 쿼터 정보 조회 (통계용)
   */
  static getQuotaHistory(years: number = 3): WormsQuota[] {
    const currentYear = new Date().getFullYear();
    const history: WormsQuota[] = [];

    for (let i = 0; i < years; i++) {
      const year = currentYear - i;
      const stored = localStorage.getItem(this.getStorageKey(year));

      if (stored) {
        try {
          history.push(JSON.parse(stored));
        } catch (error) {
          console.error(`Failed to parse quota for year ${year}:`, error);
        }
      }
    }

    return history;
  }

  /**
   * 쿼터 초기화 (테스트용)
   */
  static resetQuota(year?: number): void {
    const targetYear = year || new Date().getFullYear();
    localStorage.removeItem(this.getStorageKey(targetYear));
  }
}
