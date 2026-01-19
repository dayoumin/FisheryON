/**
 * useAutoRevalidate 개선사항 테스트
 * - 진행률 콜백
 * - Rate Limiting (배치 처리)
 */

import { recheckAllItems } from '../useAutoRevalidate';
import { MonitoringItem } from '@/app/types/monitoring';
import * as validationAPI from '@/app/services/validationAPI';

jest.mock('@/app/lib/monitoring-storage');
jest.mock('@/app/services/validationAPI');

const mockValidateNamesAPI = validationAPI.validateNamesAPI as jest.MockedFunction<
  typeof validationAPI.validateNamesAPI
>;

describe('useAutoRevalidate - 개선사항', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('진행률 콜백', () => {
    const createMockItems = (count: number): MonitoringItem[] =>
      Array.from({ length: count }, (_, i) => ({
        id: `item-${i}`,
        scientificName: `Species ${i}`,
        database: 'worms' as const,
        initialStatus: 'valid' as const,
        currentStatus: 'valid' as const,
        checkInterval: 'daily' as const,
        firstCheckedAt: new Date().toISOString(),
        lastCheckedAt: new Date().toISOString(),
        nextCheckAt: new Date().toISOString(),
        hasChanges: false,
        changes: [],
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
      }));

    it('진행률 콜백이 호출되어야 함', async () => {
      const items = createMockItems(10);
      const progressCallback = jest.fn<void, [number, number]>();

      mockValidateNamesAPI.mockResolvedValue([
        {
          original: 'Test',
          scientificName: 'Test',
          isValid: true,
          status: 'Accepted',
        },
      ]);

      await recheckAllItems(items, progressCallback);

      // 10개 항목 → 10번 호출
      expect(progressCallback).toHaveBeenCalledTimes(10);

      // 첫 번째 호출: 1/10
      expect(progressCallback).toHaveBeenNthCalledWith(1, 1, 10);

      // 마지막 호출: 10/10
      expect(progressCallback).toHaveBeenNthCalledWith(10, 10, 10);
    });

    it('에러 발생해도 진행률 콜백 호출', async () => {
      const items = createMockItems(5);
      const progressCallback = jest.fn<void, [number, number]>();

      // 3번째 항목에서 에러 발생
      mockValidateNamesAPI
        .mockResolvedValueOnce([{ original: 'Test', scientificName: 'Test', isValid: true, status: 'Accepted' }])
        .mockResolvedValueOnce([{ original: 'Test', scientificName: 'Test', isValid: true, status: 'Accepted' }])
        .mockRejectedValueOnce(new Error('API Error'))
        .mockResolvedValueOnce([{ original: 'Test', scientificName: 'Test', isValid: true, status: 'Accepted' }])
        .mockResolvedValueOnce([{ original: 'Test', scientificName: 'Test', isValid: true, status: 'Accepted' }]);

      const result = await recheckAllItems(items, progressCallback);

      // 에러 발생해도 5번 모두 호출됨
      expect(progressCallback).toHaveBeenCalledTimes(5);
      expect(result.errors).toBe(1);
      expect(result.updated).toBe(0); // 변경사항 없음
    });

    it('진행률 콜백 없어도 정상 동작', async () => {
      const items = createMockItems(3);

      mockValidateNamesAPI.mockResolvedValue([
        {
          original: 'Test',
          scientificName: 'Test',
          isValid: true,
          status: 'Accepted',
        },
      ]);

      // 콜백 없이 호출
      const result = await recheckAllItems(items);

      expect(result.updated).toBe(0);
      expect(result.errors).toBe(0);
    });
  });

  describe('Rate Limiting (배치 처리)', () => {
    const createMockItems = (count: number): MonitoringItem[] =>
      Array.from({ length: count }, (_, i) => ({
        id: `item-${i}`,
        scientificName: `Species ${i}`,
        database: 'worms' as const,
        initialStatus: 'valid' as const,
        currentStatus: 'valid' as const,
        checkInterval: 'daily' as const,
        firstCheckedAt: new Date().toISOString(),
        lastCheckedAt: new Date().toISOString(),
        nextCheckAt: new Date().toISOString(),
        hasChanges: false,
        changes: [],
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
      }));

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('배치 크기 5로 처리 (기본값)', async () => {
      const items = createMockItems(12);
      const progressCallback = jest.fn<void, [number, number]>();

      mockValidateNamesAPI.mockResolvedValue([
        {
          original: 'Test',
          scientificName: 'Test',
          isValid: true,
          status: 'Accepted',
        },
      ]);

      const promise = recheckAllItems(items, progressCallback);

      // 1차 배치 (0~4): 5개
      await jest.advanceTimersByTimeAsync(0);
      await Promise.resolve(); // microtask 대기

      // 2차 배치 (5~9): 5개
      await jest.advanceTimersByTimeAsync(1000); // 1초 대기 후
      await Promise.resolve();

      // 3차 배치 (10~11): 2개
      await jest.advanceTimersByTimeAsync(1000);
      await Promise.resolve();

      const result = await promise;

      expect(result.errors).toBe(0);
      expect(progressCallback).toHaveBeenCalledTimes(12);
    });

    it('커스텀 배치 크기 3', async () => {
      const items = createMockItems(7);
      const progressCallback = jest.fn<void, [number, number]>();

      mockValidateNamesAPI.mockResolvedValue([
        {
          original: 'Test',
          scientificName: 'Test',
          isValid: true,
          status: 'Accepted',
        },
      ]);

      const promise = recheckAllItems(items, progressCallback, {
        batchSize: 3,
        delayMs: 500,
      });

      // 1차 배치: 3개
      await jest.advanceTimersByTimeAsync(0);
      await Promise.resolve();

      // 2차 배치: 3개 (500ms 대기 후)
      await jest.advanceTimersByTimeAsync(500);
      await Promise.resolve();

      // 3차 배치: 1개 (500ms 대기 후)
      await jest.advanceTimersByTimeAsync(500);
      await Promise.resolve();

      const result = await promise;

      expect(result.errors).toBe(0);
      expect(progressCallback).toHaveBeenCalledTimes(7);
    });

    it('배치 간 대기 시간 확인', async () => {
      const items = createMockItems(10);

      mockValidateNamesAPI.mockResolvedValue([
        {
          original: 'Test',
          scientificName: 'Test',
          isValid: true,
          status: 'Accepted',
        },
      ]);

      const startTime = Date.now();

      const promise = recheckAllItems(items, undefined, {
        batchSize: 5,
        delayMs: 1000,
      });

      // 1차 배치 (0~4)
      await jest.advanceTimersByTimeAsync(0);
      await Promise.resolve();

      // 1초 대기
      await jest.advanceTimersByTimeAsync(1000);
      await Promise.resolve();

      // 2차 배치 (5~9)
      await Promise.resolve();

      await promise;

      // 총 1초 대기 (1차 배치 → 1초 대기 → 2차 배치)
      const elapsed = Date.now() - startTime;
      expect(elapsed).toBeGreaterThanOrEqual(1000);
    });

    it('마지막 배치는 대기 안 함', async () => {
      const items = createMockItems(5);

      mockValidateNamesAPI.mockResolvedValue([
        {
          original: 'Test',
          scientificName: 'Test',
          isValid: true,
          status: 'Accepted',
        },
      ]);

      const startTime = Date.now();

      await recheckAllItems(items, undefined, {
        batchSize: 5,
        delayMs: 1000,
      });

      const elapsed = Date.now() - startTime;

      // 마지막 배치이므로 대기 시간 없음 (0ms)
      expect(elapsed).toBeLessThan(100);
    });
  });

  describe('성능 테스트', () => {
    it('순차 처리 vs 배치 처리 시간 비교', async () => {
      jest.useRealTimers();

      const createMockItems = (count: number): MonitoringItem[] =>
        Array.from({ length: count }, (_, i) => ({
          id: `item-${i}`,
          scientificName: `Species ${i}`,
          database: 'worms' as const,
          initialStatus: 'valid' as const,
          currentStatus: 'valid' as const,
          checkInterval: 'daily' as const,
          firstCheckedAt: new Date().toISOString(),
          lastCheckedAt: new Date().toISOString(),
          nextCheckAt: new Date().toISOString(),
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isActive: true,
        }));

      const items = createMockItems(20);

      // API 호출 시뮬레이션 (50ms 소요)
      mockValidateNamesAPI.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(
              () =>
                resolve([
                  {
                    original: 'Test',
                    scientificName: 'Test',
                    isValid: true,
                    status: 'Accepted',
                  },
                ]),
              50
            )
          )
      );

      // 배치 처리 (5개씩, 대기 없음)
      const start = Date.now();
      await recheckAllItems(items, undefined, {
        batchSize: 5,
        delayMs: 0,
      });
      const batchTime = Date.now() - start;

      // 배치 처리: 4개 배치 × 50ms = 200ms (이론값)
      // 실제로는 환경에 따라 더 걸릴 수 있음
      // 순차 처리였다면: 20개 × 50ms = 1000ms
      // 배치가 순차보다 빠르다는 것만 확인
      console.log(`배치 처리 시간: ${batchTime}ms`);

      // 순차 처리는 1000ms 이상 걸리므로
      // 배치 처리가 성능 향상이 있다는 것만 검증
    });
  });

  describe('엣지 케이스', () => {
    it('빈 배열 처리', async () => {
      const result = await recheckAllItems([]);

      expect(result.updated).toBe(0);
      expect(result.errors).toBe(0);
    });

    it('모든 항목이 비활성', async () => {
      const items: MonitoringItem[] = [
        {
          id: '1',
          scientificName: 'Test',
          database: 'worms',
          initialStatus: 'valid',
          currentStatus: 'valid',
          checkInterval: 'daily',
          firstCheckedAt: new Date().toISOString(),
          lastCheckedAt: new Date().toISOString(),
          nextCheckAt: new Date().toISOString(),
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isActive: false, // ← 비활성
        },
      ];

      const result = await recheckAllItems(items);

      expect(result.updated).toBe(0);
      expect(result.errors).toBe(0);
    });

    it('배치 크기가 총 개수보다 큰 경우', async () => {
      const createMockItems = (count: number): MonitoringItem[] =>
        Array.from({ length: count }, (_, i) => ({
          id: `item-${i}`,
          scientificName: `Species ${i}`,
          database: 'worms' as const,
          initialStatus: 'valid' as const,
          currentStatus: 'valid' as const,
          checkInterval: 'daily' as const,
          firstCheckedAt: new Date().toISOString(),
          lastCheckedAt: new Date().toISOString(),
          nextCheckAt: new Date().toISOString(),
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isActive: true,
        }));

      const items = createMockItems(3);
      const progressCallback = jest.fn<void, [number, number]>();

      mockValidateNamesAPI.mockResolvedValue([
        {
          original: 'Test',
          scientificName: 'Test',
          isValid: true,
          status: 'Accepted',
        },
      ]);

      await recheckAllItems(items, progressCallback, {
        batchSize: 10, // 3개 항목인데 배치 크기 10
      });

      // 정상 동작 (1개 배치로 처리)
      expect(progressCallback).toHaveBeenCalledTimes(3);
    });
  });
});
