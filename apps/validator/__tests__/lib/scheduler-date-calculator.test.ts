/**
 * 스케줄러 일정 계산 로직 테스트
 */

import {
  calculateSchedule,
  validateSchedule,
  calculateDailyQuotaFromEndDate,
  clampDailyQuota,
  formatDateRange,
} from '@/app/lib/scheduler-date-calculator';

describe('scheduler-date-calculator', () => {
  describe('calculateSchedule', () => {
    const startDate = new Date('2025-01-01');

    describe('WoRMS 데이터베이스', () => {
      it('권장 할당량(200종)으로 정확히 계산되어야 함', () => {
        const result = calculateSchedule(1000, startDate, 200, 'worms');

        expect(result.database).toBe('worms');
        expect(result.totalSpecies).toBe(1000);
        expect(result.customDailyQuota).toBe(200);
        expect(result.customDays).toBe(5); // 1000 / 200 = 5
        expect(result.hoursPerDay).toBe(5);
        expect(result.customHourlyRate).toBe(40); // 200 / 5 = 40
      });

      it('최대 할당량(300종)이 적용되어야 함', () => {
        const result = calculateSchedule(1000, startDate, 500, 'worms');

        expect(result.customDailyQuota).toBe(300); // clamp to max
        expect(result.customDays).toBe(4); // ceil(1000 / 300) = 4
        expect(result.customHourlyRate).toBe(60); // 300 / 5 = 60
      });

      it('최소 할당량(50종)이 적용되어야 함', () => {
        const result = calculateSchedule(1000, startDate, 10, 'worms');

        expect(result.customDailyQuota).toBe(50); // clamp to min
        expect(result.customDays).toBe(20); // ceil(1000 / 50) = 20
        expect(result.customHourlyRate).toBe(10); // 50 / 5 = 10
      });

      it('시간당 처리 속도가 정확히 계산되어야 함', () => {
        const result = calculateSchedule(1000, startDate, 200, 'worms');

        expect(result.maxHourlyRate).toBe(60); // 300 / 5
        expect(result.recommendedHourlyRate).toBe(40); // 200 / 5
        expect(result.customHourlyRate).toBe(40); // 200 / 5
      });
    });

    describe('LPSN 데이터베이스', () => {
      it('권장 할당량(500종)으로 정확히 계산되어야 함', () => {
        const result = calculateSchedule(2000, startDate, 500, 'lpsn');

        expect(result.database).toBe('lpsn');
        expect(result.totalSpecies).toBe(2000);
        expect(result.customDailyQuota).toBe(500);
        expect(result.customDays).toBe(4); // 2000 / 500 = 4
        expect(result.hoursPerDay).toBe(8);
        expect(result.customHourlyRate).toBe(62.5); // 500 / 8 = 62.5
      });

      it('최대 할당량(1000종)이 적용되어야 함', () => {
        const result = calculateSchedule(2000, startDate, 1500, 'lpsn');

        expect(result.customDailyQuota).toBe(1000); // clamp to max
        expect(result.customDays).toBe(2); // ceil(2000 / 1000) = 2
      });

      it('최소 할당량(100종)이 적용되어야 함', () => {
        const result = calculateSchedule(2000, startDate, 50, 'lpsn');

        expect(result.customDailyQuota).toBe(100); // clamp to min
        expect(result.customDays).toBe(20); // ceil(2000 / 100) = 20
      });
    });

    describe('날짜 계산', () => {
      it('종료일이 올바르게 계산되어야 함', () => {
        const result = calculateSchedule(1000, startDate, 200, 'worms');

        // 5일 후: 2025-01-06
        expect(result.customEndDate.getDate()).toBe(6);
        expect(result.customEndDate.getMonth()).toBe(0); // January
      });

      it('최소/권장/사용자 설정 종료일이 모두 달라야 함', () => {
        const result = calculateSchedule(1000, startDate, 150, 'worms');

        expect(result.minDays).toBe(4); // 1000 / 300
        expect(result.recommendedDays).toBe(5); // 1000 / 200
        expect(result.customDays).toBe(7); // 1000 / 150

        expect(result.minEndDate).not.toEqual(result.recommendedEndDate);
        expect(result.recommendedEndDate).not.toEqual(result.customEndDate);
      });
    });
  });

  describe('validateSchedule', () => {
    const startDate = new Date('2025-01-01');

    it('유효한 일정은 에러 없이 통과해야 함', () => {
      const calculation = calculateSchedule(1000, startDate, 200, 'worms');
      const endDate = calculation.customEndDate;

      const result = validateSchedule(calculation, startDate, endDate);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('종료일이 시작일보다 이전이면 에러', () => {
      const calculation = calculateSchedule(1000, startDate, 200, 'worms');
      const endDate = new Date('2024-12-31'); // 시작일보다 이전

      const result = validateSchedule(calculation, startDate, endDate);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('종료일은 시작일보다 이후여야 합니다');
    });

    it('시간당 60종 초과 시 경고 (API 부담)', () => {
      // LPSN: 500종/일 = 62.5종/시간 (8시간 기준) → 60 초과
      const calculation = calculateSchedule(2000, startDate, 500, 'lpsn');
      const endDate = calculation.customEndDate;

      expect(calculation.customDailyQuota).toBe(500);
      expect(calculation.customHourlyRate).toBe(62.5); // 60 초과

      const result = validateSchedule(calculation, startDate, endDate);

      expect(result.valid).toBe(true);
      expect(result.warnings.some(w => w.includes('1분에 1종 이상 처리해야 합니다'))).toBe(true);
    });

    it('느린 처리 속도는 경고하지 않음 (백그라운드 자동 실행)', () => {
      // 시간당 10종 (느림) = WoRMS 50종/일
      const calculation = calculateSchedule(500, startDate, 50, 'worms');
      const endDate = calculation.customEndDate;

      expect(calculation.customDailyQuota).toBe(50);
      expect(calculation.customDays).toBe(10); // 500 / 50 = 10일
      expect(calculation.customHourlyRate).toBe(10); // 50 / 5 = 10 (느림)

      const result = validateSchedule(calculation, startDate, endDate);

      // 느린 처리 속도는 경고하지 않음 (백그라운드 자동 실행이므로)
      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBe(0);
    });

    it('1년 초과 시 경고', () => {
      const calculation = calculateSchedule(1000, startDate, 200, 'worms');
      const endDate = new Date('2026-02-01'); // 1년 초과

      const result = validateSchedule(calculation, startDate, endDate);

      expect(result.valid).toBe(true);
      expect(result.warnings.some(w => w.includes('1년을 초과'))).toBe(true);
    });

    it('권장 기간보다 짧으면 경고', () => {
      const calculation = calculateSchedule(1000, startDate, 200, 'worms');
      // 권장: 5일 (2025-01-06), 설정: 3일 (2025-01-04)
      const endDate = new Date('2025-01-04'); // 권장(5일)보다 짧게 설정

      const result = validateSchedule(calculation, startDate, endDate);

      // 종료일이 minEndDate보다 빠르면 valid = false
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('종료일이 너무 빠릅니다'))).toBe(true);
    });
  });

  describe('clampDailyQuota', () => {
    it('WoRMS: 범위 내 값은 그대로 반환', () => {
      expect(clampDailyQuota(200, 'worms')).toBe(200);
      expect(clampDailyQuota(100, 'worms')).toBe(100);
    });

    it('WoRMS: 최대값 초과 시 300으로 제한', () => {
      expect(clampDailyQuota(500, 'worms')).toBe(300);
      expect(clampDailyQuota(1000, 'worms')).toBe(300);
    });

    it('WoRMS: 최소값 미만 시 50으로 제한', () => {
      expect(clampDailyQuota(10, 'worms')).toBe(50);
      expect(clampDailyQuota(0, 'worms')).toBe(50);
    });

    it('LPSN: 범위 내 값은 그대로 반환', () => {
      expect(clampDailyQuota(500, 'lpsn')).toBe(500);
      expect(clampDailyQuota(200, 'lpsn')).toBe(200);
    });

    it('LPSN: 최대값 초과 시 1000으로 제한', () => {
      expect(clampDailyQuota(2000, 'lpsn')).toBe(1000);
    });

    it('LPSN: 최소값 미만 시 100으로 제한', () => {
      expect(clampDailyQuota(50, 'lpsn')).toBe(100);
    });
  });

  describe('calculateDailyQuotaFromEndDate', () => {
    it('종료일로부터 일일 할당량 역계산', () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-06'); // 5일

      const quota = calculateDailyQuotaFromEndDate(1000, startDate, endDate);

      expect(quota).toBe(200); // 1000 / 5 = 200
    });

    it('시작일과 종료일이 같으면 에러', () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-01');

      expect(() => {
        calculateDailyQuotaFromEndDate(1000, startDate, endDate);
      }).toThrow('종료일은 시작일보다 이후여야 합니다');
    });

    it('종료일이 시작일보다 이전이면 에러', () => {
      const startDate = new Date('2025-01-05');
      const endDate = new Date('2025-01-01');

      expect(() => {
        calculateDailyQuotaFromEndDate(1000, startDate, endDate);
      }).toThrow('종료일은 시작일보다 이후여야 합니다');
    });
  });

  describe('formatDateRange', () => {
    it('날짜를 M/D 형식으로 포맷', () => {
      const start = new Date('2025-01-05');
      const end = new Date('2025-02-10');

      const formatted = formatDateRange(start, end);

      expect(formatted).toBe('1/5~2/10');
    });

    it('문자열 날짜도 처리 가능', () => {
      const formatted = formatDateRange('2025-03-15', '2025-04-20');

      expect(formatted).toBe('3/15~4/20');
    });
  });

  describe('통합 시나리오', () => {
    it('WoRMS 1000종 처리 시나리오', () => {
      const startDate = new Date('2025-01-01');

      // 1. 계산
      const calculation = calculateSchedule(1000, startDate, 200, 'worms');

      expect(calculation.customDailyQuota).toBe(200);
      expect(calculation.customDays).toBe(5);
      expect(calculation.customHourlyRate).toBe(40);

      // 2. 검증
      const validation = validateSchedule(calculation, startDate, calculation.customEndDate);

      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
      expect(validation.warnings).toHaveLength(0);
    });

    it('LPSN 5000종 고속 처리 시나리오 (경고 발생)', () => {
      const startDate = new Date('2025-01-01');

      // 1000종/일 = 125종/시간 (8시간 기준) → 60 초과 경고
      const calculation = calculateSchedule(5000, startDate, 1000, 'lpsn');

      expect(calculation.customDailyQuota).toBe(1000);
      expect(calculation.customDays).toBe(5);
      expect(calculation.customHourlyRate).toBe(125); // 60 초과

      // 검증
      const validation = validateSchedule(calculation, startDate, calculation.customEndDate);

      expect(validation.valid).toBe(true);
      expect(validation.warnings.length).toBeGreaterThan(0);
      expect(validation.warnings.some(w => w.includes('1분에 1종 이상 처리해야 합니다'))).toBe(true);
    });

    it('소량 데이터 느린 처리 시나리오 (경고 없음)', () => {
      const startDate = new Date('2025-01-01');

      // 50종을 최소 할당량(50종)으로 처리 = 1일
      const calculation = calculateSchedule(50, startDate, 10, 'worms');

      expect(calculation.customDailyQuota).toBe(50); // clamp to min
      expect(calculation.customDays).toBe(1); // ceil(50 / 50) = 1
      expect(calculation.customHourlyRate).toBe(10); // 50 / 5 = 10

      // 검증
      const validation = validateSchedule(calculation, startDate, calculation.customEndDate);

      expect(validation.valid).toBe(true);
      expect(validation.warnings).toHaveLength(0); // 1일이라 경고 없음
    });
  });
});
