/**
 * 스케줄러 제한 시스템 테스트
 */

import { SchedulerLimitManager } from '@/app/lib/scheduler-limits';

// localStorage Mock
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// 테스트 헬퍼: KST 날짜 생성 (scheduler-limits.ts와 동일한 로직)
function getKSTDate(date?: Date): string {
  const targetDate = date || new Date();
  return targetDate.toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).replace(/\. /g, '-').replace('.', '');
}

describe('SchedulerLimitManager', () => {
  beforeEach(() => {
    // 각 테스트 전에 완전히 초기화
    localStorageMock.clear();
    SchedulerLimitManager.resetToDefaults();
  });

  describe('연간 실행 횟수 제한', () => {
    test('기본값: 연간 최대 3회', () => {
      const limits = SchedulerLimitManager.getLimits();
      expect(limits.yearly.maxExecutions).toBe(3);
      expect(limits.yearly.executionHistory).toHaveLength(0);
    });

    test('연간 실행 가능 여부 확인 (0/3)', () => {
      const result = SchedulerLimitManager.canExecuteYearly();
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(3);
    });

    test('실행 기록 추가 (1/3)', () => {
      SchedulerLimitManager.addExecutionRecord('job-1', 'Test Job 1');

      const result = SchedulerLimitManager.canExecuteYearly();
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(2);
    });

    test('연간 3회 초과 시 차단', () => {
      // 3회 실행
      const limits = SchedulerLimitManager.getLimits();
      limits.yearly.executionHistory = [
        {
          jobId: 'job-1',
          jobName: 'Test Job 1',
          startDate: new Date().toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
        {
          jobId: 'job-2',
          jobName: 'Test Job 2',
          startDate: new Date().toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
        {
          jobId: 'job-3',
          jobName: 'Test Job 3',
          startDate: new Date().toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
      ];
      SchedulerLimitManager.saveLimits(limits);

      const result = SchedulerLimitManager.canExecuteYearly();
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.message).toContain('연간 최대 실행 횟수');
    });

    test('연도 변경 시 자동 초기화', () => {
      // 2024년 데이터 저장
      const oldLimits = SchedulerLimitManager.getLimits();
      oldLimits.yearly.currentYear = 2024;
      oldLimits.yearly.executionHistory = [
        {
          jobId: 'job-1',
          jobName: 'Test Job',
          startDate: new Date('2024-12-31').toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
      ];
      SchedulerLimitManager.saveLimits(oldLimits);

      // 2025년 getLimits 호출
      const newLimits = SchedulerLimitManager.getLimits();

      expect(newLimits.yearly.currentYear).toBe(new Date().getFullYear());
      expect(newLimits.yearly.executionHistory).toHaveLength(0);
    });
  });

  describe('일일 할당량 제한', () => {
    test('기본값: 일일 최대 200종', () => {
      const limits = SchedulerLimitManager.getLimits();
      expect(limits.daily.maxQuota).toBe(200);
    });

    test('일일 할당량 사용 가능 여부 (0/200)', () => {
      const result = SchedulerLimitManager.canUseDailyQuota(100);
      expect(result.allowed).toBe(true);
      expect(result.available).toBe(200);
    });

    test('일일 할당량 업데이트 (100/200)', () => {
      SchedulerLimitManager.updateDailyQuota(100);

      const quota = SchedulerLimitManager.getDailyQuota();
      expect(quota.used).toBe(100);
      expect(quota.limit).toBe(200);
    });

    test('일일 할당량 초과 시 차단', () => {
      const today = getKSTDate();
      SchedulerLimitManager.updateDailyQuota(180, today);

      const result = SchedulerLimitManager.canUseDailyQuota(50, today);
      expect(result.allowed).toBe(false);
      expect(result.available).toBe(20);
      expect(result.message).toContain('일일 할당량 초과');
    });

    test('날짜별 할당량 관리', () => {
      const today = getKSTDate();
      const yesterday = getKSTDate(new Date(Date.now() - 24 * 60 * 60 * 1000));

      // 어제 사용량
      SchedulerLimitManager.updateDailyQuota(200, yesterday);

      // 오늘 사용량
      SchedulerLimitManager.updateDailyQuota(100, today);

      // 오늘 할당량 확인
      const todayQuota = SchedulerLimitManager.getDailyQuota(today);
      expect(todayQuota.used).toBe(100);

      // 어제 할당량 확인
      const yesterdayQuota = SchedulerLimitManager.getDailyQuota(yesterday);
      expect(yesterdayQuota.used).toBe(200);
    });
  });

  describe('작업 기간 제한', () => {
    test('최대 30일 제한', () => {
      const result = SchedulerLimitManager.validateJobDuration(30);
      expect(result.valid).toBe(true);
    });

    test('30일 초과 시 차단', () => {
      const result = SchedulerLimitManager.validateJobDuration(35);
      expect(result.valid).toBe(false);
      expect(result.message).toContain('최대 허용 기간');
    });
  });

  describe('일일 할당량 검증', () => {
    test('최대 200종 제한', () => {
      const result = SchedulerLimitManager.validateDailyQuota(200);
      expect(result.valid).toBe(true);
    });

    test('200종 초과 시 차단', () => {
      const result = SchedulerLimitManager.validateDailyQuota(250);
      expect(result.valid).toBe(false);
      expect(result.message).toContain('최대 허용량');
    });
  });

  describe('작업 생성 전 전체 검증', () => {
    test('정상 케이스: 모든 조건 충족', () => {
      const result = SchedulerLimitManager.validateJobCreation(200, 15);
      expect(result.allowed).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
    });

    test('경고: 연간 1회 남음', () => {
      // 2회 실행 (직접 executionHistory 수정)
      const limits = SchedulerLimitManager.getLimits();
      limits.yearly.executionHistory = [
        {
          jobId: 'job-1',
          jobName: 'Test Job 1',
          startDate: new Date().toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
        {
          jobId: 'job-2',
          jobName: 'Test Job 2',
          startDate: new Date().toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
      ];
      SchedulerLimitManager.saveLimits(limits);

      const result = SchedulerLimitManager.validateJobCreation(200, 15);
      expect(result.allowed).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toContain('올해 남은 실행 횟수: 1회');
    });

    test('오류: 연간 실행 횟수 초과', () => {
      // 3회 실행 (직접 executionHistory 수정)
      const limits = SchedulerLimitManager.getLimits();
      limits.yearly.executionHistory = [
        {
          jobId: 'job-1',
          jobName: 'Test Job 1',
          startDate: new Date().toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
        {
          jobId: 'job-2',
          jobName: 'Test Job 2',
          startDate: new Date().toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
        {
          jobId: 'job-3',
          jobName: 'Test Job 3',
          startDate: new Date().toISOString(),
          endDate: null,
          totalProcessed: 0,
          status: 'running',
        },
      ];
      SchedulerLimitManager.saveLimits(limits);

      const result = SchedulerLimitManager.validateJobCreation(200, 15);
      expect(result.allowed).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('연간 최대 실행 횟수');
    });

    test('오류: 일일 할당량 초과', () => {
      const result = SchedulerLimitManager.validateJobCreation(350, 15);
      expect(result.allowed).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('최대 허용량');
    });

    test('오류: 작업 기간 초과', () => {
      const result = SchedulerLimitManager.validateJobCreation(200, 40);
      expect(result.allowed).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('최대 허용 기간');
    });
  });

  describe('실행 기록 관리', () => {
    test('실행 기록 추가', () => {
      SchedulerLimitManager.addExecutionRecord('job-1', 'Test Job');

      const limits = SchedulerLimitManager.getLimits();
      expect(limits.yearly.executionHistory).toHaveLength(1);
      expect(limits.yearly.executionHistory[0].jobId).toBe('job-1');
      expect(limits.yearly.executionHistory[0].status).toBe('running');
    });

    test('작업 완료 기록', () => {
      SchedulerLimitManager.addExecutionRecord('job-1', 'Test Job');
      SchedulerLimitManager.completeExecutionRecord('job-1', 500);

      const limits = SchedulerLimitManager.getLimits();
      const record = limits.yearly.executionHistory[0];

      expect(record.status).toBe('completed');
      expect(record.totalProcessed).toBe(500);
      expect(record.endDate).not.toBeNull();
    });

    test('작업 취소 기록', () => {
      SchedulerLimitManager.addExecutionRecord('job-1', 'Test Job');
      SchedulerLimitManager.cancelExecutionRecord('job-1');

      const limits = SchedulerLimitManager.getLimits();
      const record = limits.yearly.executionHistory[0];

      expect(record.status).toBe('cancelled');
      expect(record.endDate).not.toBeNull();
    });
  });

  describe('통계 정보', () => {
    test('초기 통계', () => {
      const stats = SchedulerLimitManager.getStatistics();

      expect(stats.yearly.executed).toBe(0);
      expect(stats.yearly.remaining).toBe(3);
      expect(stats.yearly.maxExecutions).toBe(3);

      expect(stats.daily.todayUsed).toBe(0);
      expect(stats.daily.todayAvailable).toBe(200);
      expect(stats.daily.maxQuota).toBe(200);
    });

    test('실행 후 통계', () => {
      SchedulerLimitManager.addExecutionRecord('job-1', 'Test Job');
      SchedulerLimitManager.updateDailyQuota(150);

      const stats = SchedulerLimitManager.getStatistics();

      expect(stats.yearly.executed).toBe(1);
      expect(stats.yearly.remaining).toBe(2);

      expect(stats.daily.todayUsed).toBe(150);
      expect(stats.daily.todayAvailable).toBe(50);
    });
  });

  describe('30일 초과 할당량 정보 자동 삭제', () => {
    test('31일 이상 된 데이터는 삭제, 30일 이내 데이터는 유지', () => {
      const thirtyDaysAgo = getKSTDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
      const thirtyOneDaysAgo = getKSTDate(new Date(Date.now() - 31 * 24 * 60 * 60 * 1000));

      // 31일 전 데이터
      SchedulerLimitManager.updateDailyQuota(100, thirtyOneDaysAgo);

      // 30일 전 데이터
      SchedulerLimitManager.updateDailyQuota(150, thirtyDaysAgo);

      // 오늘 데이터 (이때 31일 초과 데이터 삭제 트리거)
      const today = getKSTDate();
      SchedulerLimitManager.updateDailyQuota(200, today);

      const limits = SchedulerLimitManager.getLimits();

      // 31일 전 데이터는 삭제, 30일 전과 오늘 데이터만 남음
      expect(limits.daily.quotaInfo.length).toBe(2);
      expect(limits.daily.quotaInfo.find(q => q.date === thirtyOneDaysAgo)).toBeUndefined();
      expect(limits.daily.quotaInfo.find(q => q.date === thirtyDaysAgo)).toBeDefined();
      expect(limits.daily.quotaInfo.find(q => q.date === today)).toBeDefined();
    });
  });

  describe('할당량 반환 (releaseDailyQuota)', () => {
    test('예약 후 조기 반환 시 할당량 복구', () => {
      const today = getKSTDate();

      // 100종 예약
      const reservation = SchedulerLimitManager.reserveDailyQuota(100, today);
      expect(reservation.reserved).toBe(true);
      expect(reservation.available).toBe(100); // 200 - 100 = 100

      // 조기 반환으로 100종 전체 반환
      SchedulerLimitManager.releaseDailyQuota(100, today);

      // 할당량 확인: 0종 사용 중
      const quota = SchedulerLimitManager.getDailyQuota(today);
      expect(quota.used).toBe(0);
    });

    test('부분 처리 시 초과분만 반환', () => {
      const today = getKSTDate();

      // 100종 예약
      SchedulerLimitManager.reserveDailyQuota(100, today);

      // 실제로는 70종만 처리 → 30종 반환
      SchedulerLimitManager.releaseDailyQuota(30, today);

      // 할당량 확인: 70종 사용 중
      const quota = SchedulerLimitManager.getDailyQuota(today);
      expect(quota.used).toBe(70);
      expect(quota.limit - quota.used).toBe(130); // 사용 가능: 130종
    });

    test('음수 반환 방지 (사용량이 0 미만으로 가지 않음)', () => {
      const today = getKSTDate();

      // 50종 예약
      SchedulerLimitManager.reserveDailyQuota(50, today);

      // 100종 반환 시도 (50종만 사용했는데 100종 반환)
      SchedulerLimitManager.releaseDailyQuota(100, today);

      // 할당량 확인: 0종 (음수 아님)
      const quota = SchedulerLimitManager.getDailyQuota(today);
      expect(quota.used).toBe(0); // Math.max(0, 50 - 100) = 0
    });

    test('존재하지 않는 날짜 반환 시 무시', () => {
      const today = getKSTDate();
      const tomorrow = getKSTDate(new Date(Date.now() + 24 * 60 * 60 * 1000));

      // 오늘 100종 예약
      SchedulerLimitManager.reserveDailyQuota(100, today);

      // 내일 날짜로 50종 반환 시도 (존재하지 않는 날짜)
      SchedulerLimitManager.releaseDailyQuota(50, tomorrow);

      // 오늘 할당량은 변경 없음
      const quotaToday = SchedulerLimitManager.getDailyQuota(today);
      expect(quotaToday.used).toBe(100);

      // 내일 할당량은 0
      const quotaTomorrow = SchedulerLimitManager.getDailyQuota(tomorrow);
      expect(quotaTomorrow.used).toBe(0);
    });

    test('0 또는 음수 반환 요청 시 무시', () => {
      const today = getKSTDate();

      // 100종 예약
      SchedulerLimitManager.reserveDailyQuota(100, today);

      // 0종 반환
      SchedulerLimitManager.releaseDailyQuota(0, today);
      let quota = SchedulerLimitManager.getDailyQuota(today);
      expect(quota.used).toBe(100); // 변경 없음

      // 음수 반환
      SchedulerLimitManager.releaseDailyQuota(-50, today);
      quota = SchedulerLimitManager.getDailyQuota(today);
      expect(quota.used).toBe(100); // 변경 없음
    });

    test('예약 → 일부 반환 → 재예약 시나리오', () => {
      const today = getKSTDate();

      // 1차: 100종 예약
      const res1 = SchedulerLimitManager.reserveDailyQuota(100, today);
      expect(res1.reserved).toBe(true);
      expect(res1.available).toBe(100);

      // 실제 70종만 처리 → 30종 반환
      SchedulerLimitManager.releaseDailyQuota(30, today);

      // 2차: 100종 예약
      const res2 = SchedulerLimitManager.reserveDailyQuota(100, today);
      expect(res2.reserved).toBe(true);
      expect(res2.available).toBe(30); // (200 - 70) - 100 = 30

      // 전체 사용량: 170종
      const quota = SchedulerLimitManager.getDailyQuota(today);
      expect(quota.used).toBe(170); // 70 + 100 = 170
    });
  });

  describe('동시성 테스트 (Race Condition 방지)', () => {
    test('reserveDailyQuota: 두 작업이 동시에 실행되어도 200종 제한 준수', () => {
      // 현재 150종 사용
      const today = getKSTDate();
      SchedulerLimitManager.updateDailyQuota(150, today);

      // Job A: 50종 예약 시도
      const reservationA = SchedulerLimitManager.reserveDailyQuota(50, today);
      expect(reservationA.reserved).toBe(true);
      expect(reservationA.reservedAmount).toBe(50);
      expect(reservationA.available).toBe(0); // 150 + 50 = 200 (전부 사용)

      // Job B: 50종 예약 시도 (실패해야 함)
      const reservationB = SchedulerLimitManager.reserveDailyQuota(50, today);
      expect(reservationB.reserved).toBe(false);
      expect(reservationB.reservedAmount).toBe(0);
      expect(reservationB.available).toBe(0); // 이미 200종 전부 사용

      // 최종 확인: 정확히 200종만 사용됨
      const limits = SchedulerLimitManager.getLimits();
      const quotaInfo = limits.daily.quotaInfo.find(q => q.date === today);
      expect(quotaInfo?.used).toBe(200); // 150 + 50 = 200 (NOT 250!)
    });

    test('reserveDailyQuota: 사용 가능량만큼만 예약 가능', () => {
      const today = getKSTDate();

      // 180종 사용
      SchedulerLimitManager.updateDailyQuota(180, today);

      // 50종 요청 (사용 가능 20종만 있음)
      const reservation = SchedulerLimitManager.reserveDailyQuota(50, today);
      expect(reservation.reserved).toBe(false);
      expect(reservation.available).toBe(20);
      expect(reservation.message).toContain('일일 할당량 초과');

      // 20종 요청 (정확히 남은 만큼)
      const reservation2 = SchedulerLimitManager.reserveDailyQuota(20, today);
      expect(reservation2.reserved).toBe(true);
      expect(reservation2.reservedAmount).toBe(20);
      expect(reservation2.available).toBe(0);
    });
  });

  describe('Timezone 테스트 (KST 기준)', () => {
    test('getLocalDate: KST 날짜 형식 확인 (YYYY-MM-DD)', () => {
      const today = getKSTDate();

      // 할당량 추가
      SchedulerLimitManager.updateDailyQuota(100);

      // 업데이트 후 다시 가져오기
      const limits = SchedulerLimitManager.getLimits();
      const quotaInfo = limits.daily.quotaInfo.find(q => q.date === today);
      expect(quotaInfo).toBeDefined();
      expect(quotaInfo?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/); // YYYY-MM-DD
    });

    test('reset 후 깨끗한 상태 복원', () => {
      // 데이터 추가
      SchedulerLimitManager.addExecutionRecord('job-1', 'Test');
      SchedulerLimitManager.updateDailyQuota(150);

      let stats = SchedulerLimitManager.getStatistics();
      expect(stats.yearly.executed).toBe(1);
      expect(stats.daily.todayUsed).toBe(150);

      // 리셋
      SchedulerLimitManager.reset();

      // 완전히 초기화되어야 함
      stats = SchedulerLimitManager.getStatistics();
      expect(stats.yearly.executed).toBe(0);
      expect(stats.yearly.remaining).toBe(3);
      expect(stats.daily.todayUsed).toBe(0);
      expect(stats.daily.todayAvailable).toBe(200);
    });
  });

  describe('Supabase 할당량 관리', () => {
    test('기본값: 월 50,000회, 일 3,000회', () => {
      const limits = SchedulerLimitManager.getLimits();
      expect(limits.supabase.monthlyLimit).toBe(50000);
      expect(limits.supabase.dailySoftLimit).toBe(3000);
      expect(limits.supabase.quotaInfo).toEqual([]);
    });

    test('월별 할당량 조회 (신규)', () => {
      const today = getKSTDate();
      const targetMonth = today.substring(0, 7); // YYYY-MM

      const monthlyQuota = SchedulerLimitManager.getSupabaseMonthlyQuota(targetMonth);

      expect(monthlyQuota.month).toBe(targetMonth);
      expect(monthlyQuota.lpsnUsed).toBe(0);
      expect(monthlyQuota.nibrUsed).toBe(0);
      expect(monthlyQuota.monthlyLimit).toBe(50000);
      expect(monthlyQuota.dailyQuota).toEqual([]);
    });

    test('일별 할당량 조회 (신규)', () => {
      const today = getKSTDate();

      const dailyQuota = SchedulerLimitManager.getSupabaseDailyQuota(today);

      expect(dailyQuota.date).toBe(today);
      expect(dailyQuota.lpsnUsed).toBe(0);
      expect(dailyQuota.nibrUsed).toBe(0);
      expect(dailyQuota.dailySoftLimit).toBe(3000);
    });

    test('Supabase 할당량 업데이트', () => {
      const today = getKSTDate();

      // 첫 번째 업데이트
      SchedulerLimitManager.updateSupabaseQuota(100, 50, today);

      let dailyQuota = SchedulerLimitManager.getSupabaseDailyQuota(today);
      expect(dailyQuota.lpsnUsed).toBe(100);
      expect(dailyQuota.nibrUsed).toBe(50);

      // 두 번째 업데이트 (누적)
      SchedulerLimitManager.updateSupabaseQuota(200, 100, today);

      dailyQuota = SchedulerLimitManager.getSupabaseDailyQuota(today);
      expect(dailyQuota.lpsnUsed).toBe(300);
      expect(dailyQuota.nibrUsed).toBe(150);

      // 월별 합산도 확인
      const targetMonth = today.substring(0, 7);
      const monthlyQuota = SchedulerLimitManager.getSupabaseMonthlyQuota(targetMonth);
      expect(monthlyQuota.lpsnUsed).toBe(300);
      expect(monthlyQuota.nibrUsed).toBe(150);
    });

    test('월별 한도 체크 (허용)', () => {
      const result = SchedulerLimitManager.canUseSupabaseQuota(1000, 500);

      expect(result.allowed).toBe(true);
      expect(result.monthlyRemaining).toBe(50000);
      expect(result.dailyRemaining).toBe(3000);
      expect(result.warnings).toEqual([]);
    });

    test('월별 한도 체크 (초과)', () => {
      const today = getKSTDate();

      // 49,000회 사용
      SchedulerLimitManager.updateSupabaseQuota(30000, 19000, today);

      // 2,000회 추가 요청 (총 51,000회) → 차단
      const result = SchedulerLimitManager.canUseSupabaseQuota(1500, 500);

      expect(result.allowed).toBe(false);
      expect(result.monthlyRemaining).toBe(1000);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toContain('월별 한도 초과');
    });

    test('일별 soft limit 경고 (차단은 안 함)', () => {
      const today = getKSTDate();

      // 2,500회 사용
      SchedulerLimitManager.updateSupabaseQuota(2000, 500, today);

      // 1,000회 추가 요청 (총 3,500회) → 경고만 표시
      const result = SchedulerLimitManager.canUseSupabaseQuota(800, 200);

      expect(result.allowed).toBe(true); // 차단은 안 함
      expect(result.dailyRemaining).toBe(500);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toContain('일일 권장량 초과');
    });

    test('월별 80% 경고', () => {
      const today = getKSTDate();

      // 40,000회 사용 (80%)
      SchedulerLimitManager.updateSupabaseQuota(30000, 10000, today);

      const result = SchedulerLimitManager.canUseSupabaseQuota(100, 0);

      expect(result.allowed).toBe(true);
      expect(result.warnings.some(w => w.includes('80'))).toBe(true);
    });

    test('월별 95% 경고', () => {
      const today = getKSTDate();

      // 47,500회 사용 (95%)
      SchedulerLimitManager.updateSupabaseQuota(40000, 7500, today);

      const result = SchedulerLimitManager.canUseSupabaseQuota(100, 0);

      expect(result.allowed).toBe(true);
      expect(result.warnings.some(w => w.includes('95') || w.includes('임박'))).toBe(true);
    });

    test('여러 날짜에 대한 일별 추적', () => {
      const today = getKSTDate();
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = getKSTDate(tomorrow);

      // 오늘 사용
      SchedulerLimitManager.updateSupabaseQuota(1000, 500, today);

      // 내일 사용
      SchedulerLimitManager.updateSupabaseQuota(2000, 1000, tomorrowStr);

      // 오늘 할당량 확인
      const todayQuota = SchedulerLimitManager.getSupabaseDailyQuota(today);
      expect(todayQuota.lpsnUsed).toBe(1000);
      expect(todayQuota.nibrUsed).toBe(500);

      // 내일 할당량 확인
      const tomorrowQuota = SchedulerLimitManager.getSupabaseDailyQuota(tomorrowStr);
      expect(tomorrowQuota.lpsnUsed).toBe(2000);
      expect(tomorrowQuota.nibrUsed).toBe(1000);

      // 월별 합산 확인 (같은 달이면 합산됨)
      if (today.substring(0, 7) === tomorrowStr.substring(0, 7)) {
        const targetMonth = today.substring(0, 7);
        const monthlyQuota = SchedulerLimitManager.getSupabaseMonthlyQuota(targetMonth);
        expect(monthlyQuota.lpsnUsed).toBe(3000);
        expect(monthlyQuota.nibrUsed).toBe(1500);
      }
    });
  });
});
