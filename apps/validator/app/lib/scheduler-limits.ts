/**
 * 자동 검증 스케줄러 할당량 관리 시스템
 *
 * 제한사항:
 * - 연간 최대 3회 실행
 * - 일일 최대 200종 검증 (외부 API: WoRMS, CoL만)
 * - LPSN: 월 50,000회, 일 3,000회 (Supabase Egress 보호)
 * - 1회 작업 최대 30일 연속 실행
 */

export interface ExecutionRecord {
  jobId: string;
  jobName: string;
  startDate: string;
  endDate: string | null;
  totalProcessed: number;
  status: 'running' | 'completed' | 'cancelled';
}

export interface DailyQuotaInfo {
  date: string; // YYYY-MM-DD
  used: number;
  limit: number;
}

export interface DailySupabaseQuota {
  date: string; // YYYY-MM-DD
  lpsnUsed: number;
  nibrUsed: number;
}

export interface MonthlySupabaseQuota {
  month: string; // YYYY-MM
  lpsnUsed: number;
  nibrUsed: number;
  monthlyLimit: number; // 50,000회/월
  dailyQuota: DailySupabaseQuota[]; // 일별 세부 내역
}

export interface SchedulerLimits {
  // 연간 제한
  yearly: {
    maxExecutions: number;
    currentYear: number;
    executionHistory: ExecutionRecord[];
  };

  // 일일 제한 (외부 API: WoRMS, CoL만)
  daily: {
    maxQuota: number;
    quotaInfo: DailyQuotaInfo[];
  };

  // 작업별 제한
  job: {
    maxDurationDays: number;
  };

  // Supabase 월별 제한 (LPSN, NIBR)
  // API는 무제한이지만 Egress(5GB/월) 보호를 위한 안전 장치
  supabase: {
    monthlyLimit: number; // 50,000회/월
    dailySoftLimit: number; // 3,000회/일 (권장)
    quotaInfo: MonthlySupabaseQuota[];
  };
}

export class SchedulerLimitManager {
  private static readonly STORAGE_KEY = 'desktop-scheduler-limits';
  private static readonly TIMEZONE = 'Asia/Seoul'; // KST

  /**
   * 로컬 날짜 가져오기 (KST 기준)
   * @returns YYYY-MM-DD 형식 문자열
   */
  private static getLocalDate(): string {
    return new Date().toLocaleDateString('ko-KR', {
      timeZone: this.TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).replace(/\. /g, '-').replace('.', '');
  }

  /**
   * Date 객체를 로컬 날짜 문자열로 변환 (KST 기준)
   */
  private static getLocalDateFromDate(date: Date): string {
    return date.toLocaleDateString('ko-KR', {
      timeZone: this.TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).replace(/\. /g, '-').replace('.', '');
  }

  /**
   * 현재 연도 가져오기 (KST 기준)
   */
  private static getLocalYear(): number {
    const dateStr = this.getLocalDate();
    return parseInt(dateStr.split('-')[0], 10);
  }

  /**
   * 현재 월 가져오기 (KST 기준)
   * @returns YYYY-MM 형식 문자열
   */
  private static getLocalMonth(): string {
    const dateStr = this.getLocalDate();
    const [year, month] = dateStr.split('-');
    return `${year}-${month}`;
  }

  // 기본 제한값 (getter로 변경하여 매번 새 객체 반환)
  private static getDefaultLimits(): SchedulerLimits {
    return {
      yearly: {
        maxExecutions: 3,
        currentYear: this.getLocalYear(),
        executionHistory: [],
      },
      daily: {
        maxQuota: 200,
        quotaInfo: [],
      },
      job: {
        maxDurationDays: 30,
      },
      supabase: {
        monthlyLimit: 50000,
        dailySoftLimit: 3000,
        quotaInfo: [],
      },
    };
  }

  /**
   * 제한 정보 가져오기
   */
  static getLimits(): SchedulerLimits {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY);
      if (saved) {
        const limits = JSON.parse(saved) as SchedulerLimits;

        // 연도가 바뀌었으면 초기화 (KST 기준)
        const currentYear = this.getLocalYear();
        if (limits.yearly.currentYear !== currentYear) {
          limits.yearly.currentYear = currentYear;
          limits.yearly.executionHistory = [];
          this.saveLimits(limits);
        }

        return limits;
      }
      // 새 객체 반환 (참조가 아닌 복사본)
      return this.getDefaultLimits();
    } catch {
      // 에러 시에도 새 객체 반환
      return this.getDefaultLimits();
    }
  }

  /**
   * 제한 정보 저장
   */
  static saveLimits(limits: SchedulerLimits): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(limits));
    } catch (error) {
      console.error('스케줄러 제한 정보 저장 실패:', error);
    }
  }

  /**
   * 연간 실행 횟수 확인
   *
   * 참고: getLimits()가 이미 현재 연도 데이터만 반환하므로 추가 필터링 불필요
   */
  static getYearlyExecutionCount(): number {
    const limits = this.getLimits();
    return limits.yearly.executionHistory.length;
  }

  /**
   * 연간 실행 가능 여부 확인
   */
  static canExecuteYearly(): { allowed: boolean; remaining: number; message?: string } {
    const limits = this.getLimits();
    const count = this.getYearlyExecutionCount();
    const remaining = limits.yearly.maxExecutions - count;

    if (remaining <= 0) {
      return {
        allowed: false,
        remaining: 0,
        message: `연간 최대 실행 횟수(${limits.yearly.maxExecutions}회)를 초과했습니다. 내년에 다시 시도하세요.`,
      };
    }

    return {
      allowed: true,
      remaining,
    };
  }

  /**
   * 일일 할당량 확인 (KST 기준)
   */
  static getDailyQuota(date?: string): DailyQuotaInfo {
    const limits = this.getLimits();
    const targetDate = date || this.getLocalDate();

    const existing = limits.daily.quotaInfo.find(q => q.date === targetDate);
    if (existing) {
      return existing;
    }

    return {
      date: targetDate,
      used: 0,
      limit: limits.daily.maxQuota,
    };
  }

  /**
   * 일일 할당량 사용 가능 여부 확인 (읽기 전용)
   *
   * ⚠️ 주의: 이 메서드는 race condition이 있습니다.
   * 동시에 여러 작업이 실행되면 할당량을 초과할 수 있습니다.
   * 실제 예약은 reserveDailyQuota()를 사용하세요.
   */
  static canUseDailyQuota(requestedAmount: number, date?: string): { allowed: boolean; available: number; message?: string } {
    const quota = this.getDailyQuota(date);
    const available = quota.limit - quota.used;

    if (requestedAmount > available) {
      return {
        allowed: false,
        available,
        message: `일일 할당량 초과: 사용 가능 ${available}종 / 요청 ${requestedAmount}종`,
      };
    }

    return {
      allowed: true,
      available,
    };
  }

  /**
   * 일일 할당량 예약 (원자적 연산)
   *
   * race condition을 방지하기 위해 체크와 업데이트를 동시에 수행합니다.
   *
   * @returns 예약 성공 여부 및 실제 예약된 양
   */
  static reserveDailyQuota(
    requestedAmount: number,
    date?: string
  ): {
    reserved: boolean;
    reservedAmount: number;
    available: number;
    message?: string
  } {
    const limits = this.getLimits();
    const targetDate = date || this.getLocalDate();

    const existingIndex = limits.daily.quotaInfo.findIndex(q => q.date === targetDate);

    let currentUsed = 0;
    if (existingIndex >= 0) {
      currentUsed = limits.daily.quotaInfo[existingIndex].used;
    }

    const available = limits.daily.maxQuota - currentUsed;

    // 요청량이 사용 가능량을 초과하면 차단
    if (requestedAmount > available) {
      return {
        reserved: false,
        reservedAmount: 0,
        available,
        message: `일일 할당량 초과: 사용 가능 ${available}종 / 요청 ${requestedAmount}종`,
      };
    }

    // 즉시 예약 (할당량 증가)
    if (existingIndex >= 0) {
      limits.daily.quotaInfo[existingIndex].used += requestedAmount;
    } else {
      limits.daily.quotaInfo.push({
        date: targetDate,
        used: requestedAmount,
        limit: limits.daily.maxQuota,
      });
    }

    // 30일 초과 데이터 삭제
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const cutoffDate = this.getLocalDateFromDate(thirtyDaysAgo);

    limits.daily.quotaInfo = limits.daily.quotaInfo.filter(
      q => q.date >= cutoffDate
    );

    // 저장
    this.saveLimits(limits);

    return {
      reserved: true,
      reservedAmount: requestedAmount,
      available: available - requestedAmount,
    };
  }

  /**
   * 일일 할당량 업데이트 (KST 기준)
   *
   * ⚠️ 주의: 이 메서드는 race condition이 있습니다.
   * 동시에 여러 작업이 실행되면 할당량을 초과할 수 있습니다.
   * 대신 reserveDailyQuota()를 사용하세요.
   */
  static updateDailyQuota(usedAmount: number, date?: string): void {
    const limits = this.getLimits();
    const targetDate = date || this.getLocalDate();

    const existingIndex = limits.daily.quotaInfo.findIndex(q => q.date === targetDate);

    if (existingIndex >= 0) {
      limits.daily.quotaInfo[existingIndex].used += usedAmount;
    } else {
      limits.daily.quotaInfo.push({
        date: targetDate,
        used: usedAmount,
        limit: limits.daily.maxQuota,
      });
    }

    // 30일 초과(31일 이상 된) 할당량 정보는 삭제 (용량 절약, KST 기준)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const cutoffDate = this.getLocalDateFromDate(thirtyDaysAgo);

    limits.daily.quotaInfo = limits.daily.quotaInfo.filter(
      q => q.date >= cutoffDate // 30일 이내 데이터 유지 (30일도 포함)
    );

    this.saveLimits(limits);
  }

  /**
   * 일일 할당량 반환 (예약 취소/조정)
   *
   * 예약 후 실제 처리량이 적거나 조기 반환되는 경우 사용합니다.
   *
   * @param returnAmount - 반환할 할당량
   * @param date - 날짜 (선택, 기본값: 오늘)
   */
  static releaseDailyQuota(returnAmount: number, date?: string): void {
    if (returnAmount <= 0) return;

    const limits = this.getLimits();
    const targetDate = date || this.getLocalDate();

    const existingIndex = limits.daily.quotaInfo.findIndex(q => q.date === targetDate);

    if (existingIndex >= 0) {
      // 음수가 되지 않도록 보호
      limits.daily.quotaInfo[existingIndex].used = Math.max(
        0,
        limits.daily.quotaInfo[existingIndex].used - returnAmount
      );
      this.saveLimits(limits);
    }
  }

  /**
   * 작업 실행 기록 추가
   */
  static addExecutionRecord(jobId: string, jobName: string): void {
    const limits = this.getLimits();

    limits.yearly.executionHistory.push({
      jobId,
      jobName,
      startDate: new Date().toISOString(),
      endDate: null,
      totalProcessed: 0,
      status: 'running',
    });

    this.saveLimits(limits);
  }

  /**
   * 작업 완료 기록 업데이트
   */
  static completeExecutionRecord(jobId: string, totalProcessed: number): void {
    const limits = this.getLimits();

    const record = limits.yearly.executionHistory.find(r => r.jobId === jobId);
    if (record) {
      record.endDate = new Date().toISOString();
      record.totalProcessed = totalProcessed;
      record.status = 'completed';
      this.saveLimits(limits);
    }
  }

  /**
   * 작업 취소 기록 업데이트
   */
  static cancelExecutionRecord(jobId: string): void {
    const limits = this.getLimits();

    const record = limits.yearly.executionHistory.find(r => r.jobId === jobId);
    if (record) {
      record.endDate = new Date().toISOString();
      record.status = 'cancelled';
      this.saveLimits(limits);
    }
  }

  /**
   * 작업 기간 검증
   */
  static validateJobDuration(durationDays: number): { valid: boolean; message?: string } {
    const limits = this.getLimits();

    if (durationDays > limits.job.maxDurationDays) {
      return {
        valid: false,
        message: `작업 기간이 최대 허용 기간(${limits.job.maxDurationDays}일)을 초과합니다.`,
      };
    }

    return { valid: true };
  }

  /**
   * 일일 할당량 검증 (작업 생성 시)
   */
  static validateDailyQuota(dailyQuota: number): { valid: boolean; message?: string } {
    const limits = this.getLimits();

    if (dailyQuota > limits.daily.maxQuota) {
      return {
        valid: false,
        message: `일일 할당량이 최대 허용량(${limits.daily.maxQuota}종)을 초과합니다.`,
      };
    }

    return { valid: true };
  }

  /**
   * 전체 검증 (작업 생성 전)
   */
  static validateJobCreation(dailyQuota: number, durationDays: number): {
    allowed: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 연간 실행 횟수 확인
    const yearlyCheck = this.canExecuteYearly();
    if (!yearlyCheck.allowed && yearlyCheck.message) {
      errors.push(yearlyCheck.message);
    } else if (yearlyCheck.remaining <= 2) {
      // 남은 횟수가 2회 이하일 때 경고
      const suffix = yearlyCheck.remaining === 1 ? ' (마지막)' : '';
      warnings.push(`올해 남은 실행 횟수: ${yearlyCheck.remaining}회${suffix}`);
    }

    // 일일 할당량 검증
    const quotaCheck = this.validateDailyQuota(dailyQuota);
    if (!quotaCheck.valid && quotaCheck.message) {
      errors.push(quotaCheck.message);
    }

    // 작업 기간 검증
    const durationCheck = this.validateJobDuration(durationDays);
    if (!durationCheck.valid && durationCheck.message) {
      errors.push(durationCheck.message);
    }

    return {
      allowed: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * 통계 정보 가져오기
   */
  static getStatistics(): {
    yearly: {
      executed: number;
      remaining: number;
      maxExecutions: number;
    };
    daily: {
      todayUsed: number;
      todayAvailable: number;
      maxQuota: number;
    };
  } {
    const limits = this.getLimits();
    const executed = this.getYearlyExecutionCount();
    const todayQuota = this.getDailyQuota();

    return {
      yearly: {
        executed,
        remaining: limits.yearly.maxExecutions - executed,
        maxExecutions: limits.yearly.maxExecutions,
      },
      daily: {
        todayUsed: todayQuota.used,
        todayAvailable: todayQuota.limit - todayQuota.used,
        maxQuota: limits.daily.maxQuota,
      },
    };
  }

  /**
   * 제한 정보 초기화 (테스트/디버그용)
   */
  static reset(): void {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
    } catch (error) {
      console.error('스케줄러 제한 정보 초기화 실패:', error);
    }
  }

  /**
   * 테스트용: 강제로 기본 상태 설정
   */
  static resetToDefaults(): void {
    try {
      this.saveLimits(this.getDefaultLimits());
    } catch (error) {
      console.error('스케줄러 기본 상태 설정 실패:', error);
    }
  }

  /**
   * Supabase 월별 할당량 조회 (KST 기준)
   */
  static getSupabaseMonthlyQuota(month?: string): MonthlySupabaseQuota {
    const limits = this.getLimits();
    const targetMonth = month || this.getLocalMonth();

    const existing = limits.supabase.quotaInfo.find(q => q.month === targetMonth);
    if (existing) {
      return existing;
    }

    return {
      month: targetMonth,
      lpsnUsed: 0,
      nibrUsed: 0,
      monthlyLimit: limits.supabase.monthlyLimit,
      dailyQuota: [],
    };
  }

  /**
   * Supabase 일별 할당량 조회 (KST 기준)
   */
  static getSupabaseDailyQuota(date?: string): DailySupabaseQuota & { dailySoftLimit: number } {
    const limits = this.getLimits();
    const targetDate = date || this.getLocalDate();
    const targetMonth = targetDate.substring(0, 7); // YYYY-MM

    const monthlyQuota = this.getSupabaseMonthlyQuota(targetMonth);
    const existing = monthlyQuota.dailyQuota.find(q => q.date === targetDate);

    if (existing) {
      return {
        ...existing,
        dailySoftLimit: limits.supabase.dailySoftLimit,
      };
    }

    return {
      date: targetDate,
      lpsnUsed: 0,
      nibrUsed: 0,
      dailySoftLimit: limits.supabase.dailySoftLimit,
    };
  }

  /**
   * Supabase 할당량 체크 (월별 + 일별)
   */
  static canUseSupabaseQuota(
    lpsnCount: number,
    nibrCount: number = 0,
    date?: string
  ): {
    allowed: boolean;
    monthlyRemaining: number;
    dailyRemaining: number;
    warnings: string[];
  } {
    const limits = this.getLimits();
    const targetDate = date || this.getLocalDate();
    const targetMonth = targetDate.substring(0, 7);

    const monthlyQuota = this.getSupabaseMonthlyQuota(targetMonth);
    const dailyQuota = this.getSupabaseDailyQuota(targetDate);

    const totalRequest = lpsnCount + nibrCount;
    const monthlyUsed = monthlyQuota.lpsnUsed + monthlyQuota.nibrUsed;
    const dailyUsed = dailyQuota.lpsnUsed + dailyQuota.nibrUsed;

    const monthlyRemaining = limits.supabase.monthlyLimit - monthlyUsed;
    const dailyRemaining = limits.supabase.dailySoftLimit - dailyUsed;

    const warnings: string[] = [];

    // 월별 한도 체크
    if (totalRequest > monthlyRemaining) {
      warnings.push(
        `Supabase 월별 한도 초과: 사용 가능 ${monthlyRemaining}회 / 요청 ${totalRequest}회`
      );
      return {
        allowed: false,
        monthlyRemaining,
        dailyRemaining,
        warnings,
      };
    }

    // 일별 soft limit 체크 (경고만, 차단 안 함)
    if (totalRequest > dailyRemaining) {
      warnings.push(
        `Supabase 일일 권장량 초과: 권장 ${limits.supabase.dailySoftLimit}회 / 오늘 사용 ${dailyUsed}회`
      );
    }

    // 월별 80%, 95% 경고
    const monthlyUsagePercent = (monthlyUsed / limits.supabase.monthlyLimit) * 100;
    if (monthlyUsagePercent >= 80 && monthlyUsagePercent < 95) {
      warnings.push(
        `Supabase 월별 사용량 ${monthlyUsagePercent.toFixed(1)}% (${monthlyUsed.toLocaleString()}/${limits.supabase.monthlyLimit.toLocaleString()}회)`
      );
    } else if (monthlyUsagePercent >= 95) {
      warnings.push(
        `⚠️ Supabase 월별 사용량 ${monthlyUsagePercent.toFixed(1)}% - 한도 임박!`
      );
    }

    return {
      allowed: true,
      monthlyRemaining,
      dailyRemaining,
      warnings,
    };
  }

  /**
   * Supabase 할당량 업데이트
   */
  static updateSupabaseQuota(
    lpsnCount: number,
    nibrCount: number = 0,
    date?: string
  ): void {
    const limits = this.getLimits();
    const targetDate = date || this.getLocalDate();
    const targetMonth = targetDate.substring(0, 7);

    // 월별 할당량 찾기/생성
    let monthlyIndex = limits.supabase.quotaInfo.findIndex(q => q.month === targetMonth);
    if (monthlyIndex === -1) {
      limits.supabase.quotaInfo.push({
        month: targetMonth,
        lpsnUsed: 0,
        nibrUsed: 0,
        monthlyLimit: limits.supabase.monthlyLimit,
        dailyQuota: [],
      });
      monthlyIndex = limits.supabase.quotaInfo.length - 1;
    }

    const monthlyQuota = limits.supabase.quotaInfo[monthlyIndex];

    // 월별 합산
    monthlyQuota.lpsnUsed += lpsnCount;
    monthlyQuota.nibrUsed += nibrCount;

    // 일별 할당량 찾기/생성
    let dailyIndex = monthlyQuota.dailyQuota.findIndex(q => q.date === targetDate);
    if (dailyIndex === -1) {
      monthlyQuota.dailyQuota.push({
        date: targetDate,
        lpsnUsed: 0,
        nibrUsed: 0,
      });
      dailyIndex = monthlyQuota.dailyQuota.length - 1;
    }

    // 일별 합산
    monthlyQuota.dailyQuota[dailyIndex].lpsnUsed += lpsnCount;
    monthlyQuota.dailyQuota[dailyIndex].nibrUsed += nibrCount;

    // 3개월 이상 된 데이터 삭제
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    const cutoffMonth = this.getLocalMonth();

    limits.supabase.quotaInfo = limits.supabase.quotaInfo.filter(
      q => q.month >= cutoffMonth
    );

    this.saveLimits(limits);
  }
}