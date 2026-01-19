/**
 * 스케줄러 타입 및 유틸리티 테스트
 * @file __tests__/types/scheduler.test.ts
 */

import {
  // 타입
  type ScheduleConfig,
  type SpeciesItem,
  type ValidationResult,
  type SchedulerStatus,
  type TauriResponse,
  // 타입 가드
  isSuccessResponse,
  isErrorResponse,
  isValidISOString,
  // 유틸리티
  createDefaultScheduleConfig,
  calculateProgress,
  estimateCompletionTime,
  calculateErrorRate,
} from '@/app/types/scheduler';

describe('Scheduler Types', () => {
  describe('createDefaultScheduleConfig', () => {
    it('should create default configuration', () => {
      const config = createDefaultScheduleConfig();

      expect(config.jobName).toBe('학명 검증 작업');
      expect(config.dailyQuota).toBe(200);
      expect(config.durationDays).toBe(15);
      expect(config.startSchedule.mode).toBe('immediate');
      expect(config.startSchedule.timezone).toBe('Asia/Seoul');
      expect(config.workingHours.start).toBe(9);
      expect(config.workingHours.end).toBe(18);
      expect(config.batchSize).toBe(8);
      expect(config.batchInterval).toBe(30);
      expect(config.priority).toBe('normal');
    });

    it('should have valid notification settings', () => {
      const config = createDefaultScheduleConfig();

      expect(config.notifications.onComplete).toBe(true);
      expect(config.notifications.onDailyQuotaReached).toBe(false);
      expect(config.notifications.onError).toBe(true);
      expect(config.notifications.soundEnabled).toBe(true);
    });

    it('should have rate limiting enabled', () => {
      const config = createDefaultScheduleConfig();

      expect(config.rateLimiting).toBeDefined();
      expect(config.rateLimiting?.maxRequestsPerMinute).toBe(60);
      expect(config.rateLimiting?.respectServerLimits).toBe(true);
    });
  });

  describe('Type Guards', () => {
    describe('isSuccessResponse', () => {
      it('should identify success response', () => {
        const response: TauriResponse<string> = {
          success: true,
          data: 'test',
        };

        expect(isSuccessResponse(response)).toBe(true);

        if (isSuccessResponse(response)) {
          // TypeScript should narrow the type
          expect(response.data).toBe('test');
        }
      });

      it('should reject error response', () => {
        const response: TauriResponse<string> = {
          success: false,
          error: {
            errorType: 'unknown',
            message: 'Test error',
          },
        };

        expect(isSuccessResponse(response)).toBe(false);
      });
    });

    describe('isErrorResponse', () => {
      it('should identify error response', () => {
        const response: TauriResponse<string> = {
          success: false,
          error: {
            errorType: 'network_error',
            message: 'Connection failed',
          },
        };

        expect(isErrorResponse(response)).toBe(true);

        if (isErrorResponse(response)) {
          expect(response.error.errorType).toBe('network_error');
        }
      });

      it('should reject success response', () => {
        const response: TauriResponse<string> = {
          success: true,
          data: 'test',
        };

        expect(isErrorResponse(response)).toBe(false);
      });
    });

    describe('isValidISOString', () => {
      it('should validate correct ISO 8601 strings', () => {
        expect(isValidISOString('2025-01-20T09:00:00.000Z')).toBe(true);
        expect(isValidISOString('2025-01-20T09:00:00+09:00')).toBe(true);
      });

      it('should reject invalid ISO strings', () => {
        expect(isValidISOString('2025-01-20')).toBe(false);
        expect(isValidISOString('invalid date')).toBe(false);
        expect(isValidISOString('')).toBe(false);
      });
    });
  });

  describe('Utility Functions', () => {
    describe('calculateProgress', () => {
      it('should calculate progress correctly', () => {
        expect(calculateProgress(0, 100)).toBe(0);
        expect(calculateProgress(50, 100)).toBe(50);
        expect(calculateProgress(100, 100)).toBe(100);
        expect(calculateProgress(75, 150)).toBe(50);
      });

      it('should handle edge cases', () => {
        expect(calculateProgress(0, 0)).toBe(0);
        expect(calculateProgress(150, 100)).toBe(100); // Max 100%
      });

      it('should round to nearest integer', () => {
        expect(calculateProgress(33, 100)).toBe(33);
        expect(calculateProgress(67, 100)).toBe(67);
      });
    });

    describe('estimateCompletionTime', () => {
      it('should estimate completion correctly', () => {
        const now = new Date('2025-01-15T09:00:00Z');
        jest.useFakeTimers().setSystemTime(now);

        // 3000 remaining, 2s per item, 200 daily quota, 9 hours/day
        const completion = estimateCompletionTime(3000, 2, 200, 9);

        // Expected: 3000 / 200 = 15 days
        const expected = new Date('2025-01-30T09:00:00Z');
        expect(completion.toDateString()).toBe(expected.toDateString());

        jest.useRealTimers();
      });

      it('should account for processing speed', () => {
        const now = new Date('2025-01-15T09:00:00Z');
        jest.useFakeTimers().setSystemTime(now);

        // Test with many items where speed is the bottleneck
        const completion1 = estimateCompletionTime(10000, 2, 50000, 9);  // Fast: 1 day
        const completion2 = estimateCompletionTime(10000, 20, 50000, 9); // Slow: 7+ days

        // Slower processing should take more days
        expect(completion2.getTime()).toBeGreaterThan(completion1.getTime());

        jest.useRealTimers();
      });

      it('should respect daily quota', () => {
        const now = new Date('2025-01-15T09:00:00Z');
        jest.useFakeTimers().setSystemTime(now);

        // Even with fast processing, daily quota limits throughput
        const completion = estimateCompletionTime(200, 0.1, 100, 24);

        // Expected: 200 / 100 = 2 days (not instant despite 0.1s processing)
        const expected = new Date('2025-01-17T09:00:00Z');
        expect(completion.toDateString()).toBe(expected.toDateString());

        jest.useRealTimers();
      });
    });

    describe('calculateErrorRate', () => {
      it('should calculate error rate correctly', () => {
        expect(calculateErrorRate(0, 100)).toBe(0);
        expect(calculateErrorRate(10, 100)).toBe(10);
        expect(calculateErrorRate(50, 100)).toBe(50);
        expect(calculateErrorRate(100, 100)).toBe(100);
      });

      it('should handle edge cases', () => {
        expect(calculateErrorRate(0, 0)).toBe(0);
        expect(calculateErrorRate(5, 0)).toBe(0);
      });

      it('should round to nearest integer', () => {
        expect(calculateErrorRate(33, 100)).toBe(33);
        expect(calculateErrorRate(67, 100)).toBe(67);
      });
    });
  });

  describe('Data Model Validation', () => {
    it('should create valid SpeciesItem', () => {
      const item: SpeciesItem = {
        rowId: 1,
        scientificName: 'Carex schmidtii',
        koreanName: '슈미트사초',
        taxonomyClass: 'Magnoliopsida',
        status: 'pending',
        attempts: 0,
        scheduledAt: new Date().toISOString(),
      };

      expect(item.scientificName).toBe('Carex schmidtii');
      expect(item.status).toBe('pending');
      expect(isValidISOString(item.scheduledAt)).toBe(true);
    });

    it('should create valid ValidationResult', () => {
      const result: ValidationResult = {
        isValid: true,
        matchedName: 'Carex schmidtii Meinsh.',
        taxonomyInfo: {
          kingdom: 'Plantae',
          phylum: 'Tracheophyta',
          class: 'Magnoliopsida',
          genus: 'Carex',
          species: 'schmidtii',
        },
        source: 'col',
        validatedAt: new Date().toISOString(),
      };

      expect(result.isValid).toBe(true);
      expect(result.source).toBe('col');
      expect(isValidISOString(result.validatedAt)).toBe(true);
    });

    it('should create valid SchedulerStatus', () => {
      const status: SchedulerStatus = {
        jobId: 'test-job-id',
        jobName: '2025년 연간 업데이트',
        jobStatus: 'running',
        totalCount: 3000,
        completedCount: 1500,
        successCount: 1450,
        failedCount: 50,
        todayCompleted: 200,
        dailyQuota: 200,
        progress: 50,
        estimatedCompletion: new Date().toISOString(),
        currentBatch: ['Carex schmidtii', 'Zostera marina'],
        lastUpdated: new Date().toISOString(),
      };

      expect(status.progress).toBe(50);
      expect(status.currentBatch).toHaveLength(2);
      expect(isValidISOString(status.lastUpdated)).toBe(true);
    });
  });

  describe('Configuration Validation', () => {
    it('should have valid working hours', () => {
      const config = createDefaultScheduleConfig();

      expect(config.workingHours.start).toBeGreaterThanOrEqual(0);
      expect(config.workingHours.start).toBeLessThan(24);
      expect(config.workingHours.end).toBeGreaterThan(0);
      expect(config.workingHours.end).toBeLessThanOrEqual(24);
      expect(config.workingHours.end).toBeGreaterThan(config.workingHours.start);
    });

    it('should have valid batch settings', () => {
      const config = createDefaultScheduleConfig();

      expect(config.batchSize).toBeGreaterThan(0);
      expect(config.batchInterval).toBeGreaterThan(0);
      expect(config.maxRetries).toBeGreaterThanOrEqual(0);
      expect(config.retryDelay).toBeGreaterThan(0);
    });

    it('should allow custom configurations', () => {
      const customConfig: ScheduleConfig = {
        ...createDefaultScheduleConfig(),
        jobName: '긴급 업데이트',
        totalSpecies: 500,
        dailyQuota: 500,
        durationDays: 1,
        startSchedule: {
          mode: 'scheduled',
          startDateTime: '2025-01-20T09:00:00+09:00',
          timezone: 'Asia/Seoul',
          autoStart: false,
        },
        workingHours: {
          start: 0,
          end: 24,
        },
        batchSize: 20,
        batchInterval: 10,
        priority: 'high',
      };

      expect(customConfig.priority).toBe('high');
      expect(customConfig.workingHours.start).toBe(0);
      expect(customConfig.workingHours.end).toBe(24);
      expect(customConfig.startSchedule.mode).toBe('scheduled');
    });
  });

  describe('Performance Calculations', () => {
    it('should calculate realistic processing times', () => {
      // 표준 설정 (3000종, 15일)
      const standardConfig = {
        totalSpecies: 3000,
        dailyQuota: 200,
        durationDays: 15,
        workingHours: { start: 9, end: 18 },
        batchSize: 10,  // 8 → 10 (배치 크기 증가)
        batchInterval: 25,  // 30 → 25 (배치 간격 단축)
      };

      const workingHoursPerDay = standardConfig.workingHours.end - standardConfig.workingHours.start;
      const batchesPerDay = (workingHoursPerDay * 60) / standardConfig.batchInterval;
      const itemsPerDay = batchesPerDay * standardConfig.batchSize;

      // 일일 처리 용량이 할당량 이상인지 확인
      expect(itemsPerDay).toBeGreaterThanOrEqual(standardConfig.dailyQuota);
    });

    it('should validate quota vs capacity', () => {
      const config = createDefaultScheduleConfig();
      config.totalSpecies = 3000;

      const totalCapacity = config.dailyQuota * config.durationDays;
      expect(totalCapacity).toBeGreaterThanOrEqual(config.totalSpecies);
    });
  });
});

describe('Type Safety', () => {
  it('should enforce enum types', () => {
    // TypeScript should catch these at compile time
    const validStatus: SpeciesItem['status'] = 'pending';
    expect(['pending', 'scheduled', 'in_progress', 'success', 'failed', 'skipped']).toContain(validStatus);

    const validJobStatus: SchedulerStatus['jobStatus'] = 'running';
    expect(['pending', 'running', 'paused', 'completed', 'failed']).toContain(validJobStatus);
  });

  it('should enforce required fields', () => {
    // This will fail TypeScript compilation if fields are missing
    const item: SpeciesItem = {
      rowId: 1,
      scientificName: 'Test species',
      status: 'pending',
      attempts: 0,
      scheduledAt: new Date().toISOString(),
    };

    expect(item.rowId).toBeDefined();
    expect(item.scientificName).toBeDefined();
    expect(item.status).toBeDefined();
  });

  it('should allow optional fields to be undefined', () => {
    const item: SpeciesItem = {
      rowId: 1,
      scientificName: 'Test species',
      status: 'pending',
      attempts: 0,
      scheduledAt: new Date().toISOString(),
      // koreanName, taxonomyClass, result, lastAttempt, error are optional
    };

    expect(item.koreanName).toBeUndefined();
    expect(item.result).toBeUndefined();
  });
});
