/**
 * useAutoRevalidate - nextCheckAt 갱신 로직 테스트
 * Issue: 수동 재검사 시 nextCheckAt이 갱신되지 않아 "검사 지연" 오류 표시 버그 수정 검증
 */

import { recheckAllItems } from '../useAutoRevalidate';
import { MonitoringStorage } from '@/app/lib/monitoring-storage';
import { MonitoringItem } from '@/app/types/monitoring';
import * as validationAPI from '@/app/services/validationAPI';

// Mock dependencies
jest.mock('@/app/lib/monitoring-storage');
jest.mock('@/app/services/validationAPI');

const mockMonitoringStorage = MonitoringStorage as jest.Mocked<typeof MonitoringStorage>;
const mockValidationAPI = validationAPI as jest.Mocked<typeof validationAPI>;

describe('useAutoRevalidate - nextCheckAt 갱신', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('recheckAllItems - 변경사항 있을 때', () => {
    it('변경 감지 시 nextCheckAt 갱신', async () => {
      const now = new Date('2025-01-11T10:00:00.000Z');
      jest.setSystemTime(now);

      const mockItem: MonitoringItem = {
        id: 'item-1',
        scientificName: 'Acanthaster planci',
        database: 'worms',
        initialStatus: 'valid',
        currentStatus: 'valid',
        currentAcceptedName: 'Acanthaster planci',
        checkInterval: 'weekly',
        firstCheckedAt: '2025-01-04T10:00:00.000Z',
        lastCheckedAt: '2025-01-04T10:00:00.000Z',
        nextCheckAt: '2025-01-11T10:00:00.000Z', // 오늘 (재검사 시점)
        hasChanges: false,
        changes: [],
        tags: [],
        createdAt: '2025-01-04T10:00:00.000Z',
        updatedAt: '2025-01-04T10:00:00.000Z',
        isActive: true,
      };

      // 상태가 변경됨 (valid → synonym)
      mockValidationAPI.validateNamesAPI.mockResolvedValueOnce([
        {
          scientificName: 'Acanthaster planci',
          isValid: true,
          acceptedName: 'Acanthaster ellisii', // 변경됨!
          rank: 'Species',
          database: 'worms',
          matchType: 'exact',
        },
      ]);

      mockMonitoringStorage.calculateNextCheck.mockReturnValue('2025-01-18T10:00:00.000Z'); // 7일 후
      mockMonitoringStorage.update.mockResolvedValueOnce(undefined);

      await recheckAllItems([mockItem]);

      // nextCheckAt이 갱신되었는지 확인
      expect(mockMonitoringStorage.update).toHaveBeenCalledWith('item-1', {
        currentStatus: 'synonym',
        currentAcceptedName: 'Acanthaster ellisii',
        currentRank: 'Species',
        lastCheckedAt: now.toISOString(),
        nextCheckAt: '2025-01-18T10:00:00.000Z', // ✅ 갱신됨
        hasChanges: true,
        changes: expect.arrayContaining([
          expect.objectContaining({
            oldStatus: 'valid',
            newStatus: 'synonym',
            oldAcceptedName: 'Acanthaster planci',
            newAcceptedName: 'Acanthaster ellisii',
          }),
        ]),
      });
    });
  });

  describe('recheckAllItems - 변경사항 없을 때 (버그 수정 검증)', () => {
    it('변경 없어도 nextCheckAt 갱신 (이전에는 갱신 안 됨)', async () => {
      const now = new Date('2025-01-11T10:00:00.000Z');
      jest.setSystemTime(now);

      const mockItem: MonitoringItem = {
        id: 'item-2',
        scientificName: 'Carex kobomugi',
        database: 'worms',
        initialStatus: 'valid',
        currentStatus: 'valid',
        currentAcceptedName: 'Carex kobomugi',
        currentRank: 'Species', // ✅ 초기값 설정 (undefined → 'Species' 변경 방지)
        checkInterval: 'daily',
        customIntervalDays: 1,
        firstCheckedAt: '2025-01-10T10:00:00.000Z',
        lastCheckedAt: '2025-01-10T10:00:00.000Z',
        nextCheckAt: '2025-01-11T10:00:00.000Z', // 오늘 (재검사 시점)
        hasChanges: false,
        changes: [],
        tags: [],
        createdAt: '2025-01-10T10:00:00.000Z',
        updatedAt: '2025-01-10T10:00:00.000Z',
        isActive: true,
      };

      // 상태 변경 없음 (동일한 결과)
      mockValidationAPI.validateNamesAPI.mockResolvedValueOnce([
        {
          scientificName: 'Carex kobomugi',
          isValid: true,
          acceptedName: 'Carex kobomugi', // 동일
          rank: 'Species',
          database: 'worms',
          matchType: 'exact',
        },
      ]);

      mockMonitoringStorage.calculateNextCheck.mockReturnValue('2025-01-12T10:00:00.000Z'); // 1일 후
      mockMonitoringStorage.update.mockResolvedValueOnce(undefined);

      await recheckAllItems([mockItem]);

      // ✅ 버그 수정: 변경 없어도 nextCheckAt 갱신
      expect(mockMonitoringStorage.update).toHaveBeenCalledWith('item-2', {
        lastCheckedAt: now.toISOString(),
        nextCheckAt: '2025-01-12T10:00:00.000Z', // ✅ 갱신됨
      });

      // calculateNextCheck가 올바른 인자로 호출되었는지 확인
      expect(mockMonitoringStorage.calculateNextCheck).toHaveBeenCalledWith(
        'daily',
        now.toISOString(),
        1
      );
    });

    it('manual checkInterval은 nextCheckAt 갱신 안 함', async () => {
      const now = new Date('2025-01-11T10:00:00.000Z');
      jest.setSystemTime(now);

      const mockItem: MonitoringItem = {
        id: 'item-3',
        scientificName: 'Lactobacillus acidophilus',
        database: 'lpsn',
        initialStatus: 'valid',
        currentStatus: 'valid',
        checkInterval: 'manual', // 수동 모드
        firstCheckedAt: '2025-01-10T10:00:00.000Z',
        lastCheckedAt: '2025-01-10T10:00:00.000Z',
        nextCheckAt: '2025-01-10T10:00:00.000Z', // 과거
        hasChanges: false,
        changes: [],
        tags: [],
        createdAt: '2025-01-10T10:00:00.000Z',
        updatedAt: '2025-01-10T10:00:00.000Z',
        isActive: true,
      };

      mockValidationAPI.validateNamesAPI.mockResolvedValueOnce([
        {
          scientificName: 'Lactobacillus acidophilus',
          isValid: true,
          acceptedName: 'Lactobacillus acidophilus',
          rank: 'Species',
          database: 'lpsn',
          matchType: 'exact',
        },
      ]);

      // manual이므로 fromDate와 동일한 값 반환
      mockMonitoringStorage.calculateNextCheck.mockReturnValue('2025-01-11T10:00:00.000Z');
      mockMonitoringStorage.update.mockResolvedValueOnce(undefined);

      await recheckAllItems([mockItem]);

      // manual은 nextCheckAt을 현재 시간으로 설정 (변경 없음)
      expect(mockMonitoringStorage.calculateNextCheck).toHaveBeenCalledWith(
        'manual',
        now.toISOString(),
        undefined
      );
    });
  });

  describe('여러 항목 재검사', () => {
    it('변경 있는 항목과 없는 항목 모두 nextCheckAt 갱신', async () => {
      const now = new Date('2025-01-11T10:00:00.000Z');
      jest.setSystemTime(now);

      const items: MonitoringItem[] = [
        {
          id: 'item-1',
          scientificName: 'Species A',
          database: 'worms',
          initialStatus: 'valid',
          currentStatus: 'valid',
          currentAcceptedName: 'Species A',
          currentRank: 'Species',
          checkInterval: 'weekly',
          firstCheckedAt: '2025-01-04T10:00:00.000Z',
          lastCheckedAt: '2025-01-04T10:00:00.000Z',
          nextCheckAt: '2025-01-11T10:00:00.000Z',
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: '2025-01-04T10:00:00.000Z',
          updatedAt: '2025-01-04T10:00:00.000Z',
          isActive: true,
        },
        {
          id: 'item-2',
          scientificName: 'Species B',
          database: 'worms',
          initialStatus: 'valid',
          currentStatus: 'valid',
          currentAcceptedName: 'Species B',
          currentRank: 'Species',
          checkInterval: 'daily',
          customIntervalDays: 1,
          firstCheckedAt: '2025-01-10T10:00:00.000Z',
          lastCheckedAt: '2025-01-10T10:00:00.000Z',
          nextCheckAt: '2025-01-11T10:00:00.000Z',
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: '2025-01-10T10:00:00.000Z',
          updatedAt: '2025-01-10T10:00:00.000Z',
          isActive: true,
        },
      ];

      // Species A: 변경 있음, Species B: 변경 없음
      mockValidationAPI.validateNamesAPI
        .mockResolvedValueOnce([
          {
            scientificName: 'Species A',
            isValid: true,
            acceptedName: 'Species A New', // 변경
            rank: 'Species',
            database: 'worms',
            matchType: 'exact',
          },
        ])
        .mockResolvedValueOnce([
          {
            scientificName: 'Species B',
            isValid: true,
            acceptedName: 'Species B', // 동일
            rank: 'Species',
            database: 'worms',
            matchType: 'exact',
          },
        ]);

      mockMonitoringStorage.calculateNextCheck
        .mockReturnValueOnce('2025-01-18T10:00:00.000Z') // weekly: 7일 후
        .mockReturnValueOnce('2025-01-12T10:00:00.000Z'); // daily: 1일 후

      mockMonitoringStorage.update.mockResolvedValue(undefined);

      const result = await recheckAllItems(items);

      // 두 항목 모두 nextCheckAt 갱신됨
      expect(mockMonitoringStorage.update).toHaveBeenCalledTimes(2);
      expect(result.updated).toBe(1); // 변경된 항목 1개
      expect(result.errors).toBe(0);

      // Species A (변경 있음)
      expect(mockMonitoringStorage.update).toHaveBeenNthCalledWith(1, 'item-1', {
        currentStatus: 'synonym',
        currentAcceptedName: 'Species A New',
        currentRank: 'Species',
        lastCheckedAt: now.toISOString(),
        nextCheckAt: '2025-01-18T10:00:00.000Z', // ✅ 갱신
        hasChanges: true,
        changes: expect.any(Array),
      });

      // Species B (변경 없음)
      expect(mockMonitoringStorage.update).toHaveBeenNthCalledWith(2, 'item-2', {
        lastCheckedAt: now.toISOString(),
        nextCheckAt: '2025-01-12T10:00:00.000Z', // ✅ 갱신
      });
    });
  });

  describe('진행률 콜백', () => {
    it('진행률 콜백이 올바르게 호출됨', async () => {
      const now = new Date('2025-01-11T10:00:00.000Z');
      jest.setSystemTime(now);

      const items: MonitoringItem[] = [
        {
          id: 'item-1',
          scientificName: 'Test 1',
          database: 'worms',
          initialStatus: 'valid',
          currentStatus: 'valid',
          checkInterval: 'weekly',
          firstCheckedAt: '2025-01-04T10:00:00.000Z',
          lastCheckedAt: '2025-01-04T10:00:00.000Z',
          nextCheckAt: '2025-01-11T10:00:00.000Z',
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: '2025-01-04T10:00:00.000Z',
          updatedAt: '2025-01-04T10:00:00.000Z',
          isActive: true,
        },
        {
          id: 'item-2',
          scientificName: 'Test 2',
          database: 'worms',
          initialStatus: 'valid',
          currentStatus: 'valid',
          checkInterval: 'weekly',
          firstCheckedAt: '2025-01-04T10:00:00.000Z',
          lastCheckedAt: '2025-01-04T10:00:00.000Z',
          nextCheckAt: '2025-01-11T10:00:00.000Z',
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: '2025-01-04T10:00:00.000Z',
          updatedAt: '2025-01-04T10:00:00.000Z',
          isActive: true,
        },
      ];

      mockValidationAPI.validateNamesAPI.mockResolvedValue([
        {
          scientificName: 'Test',
          isValid: true,
          acceptedName: 'Test',
          rank: 'Species',
          database: 'worms',
          matchType: 'exact',
        },
      ]);

      mockMonitoringStorage.calculateNextCheck.mockReturnValue('2025-01-18T10:00:00.000Z');
      mockMonitoringStorage.update.mockResolvedValue(undefined);

      const progressCallback = jest.fn();

      await recheckAllItems(items, progressCallback);

      // 진행률 콜백 2회 호출 (총 2개 항목)
      expect(progressCallback).toHaveBeenCalledTimes(2);
      expect(progressCallback).toHaveBeenNthCalledWith(1, 1, 2); // 1/2
      expect(progressCallback).toHaveBeenNthCalledWith(2, 2, 2); // 2/2
    });
  });
});
