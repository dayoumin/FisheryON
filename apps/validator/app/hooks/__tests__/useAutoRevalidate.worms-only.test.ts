/**
 * useAutoRevalidate - WoRMS 전용 자동 검증 테스트
 * 자동 재검증이 WoRMS만 지원하는지 검증
 */

import { checkAndAutoRevalidate } from '../useAutoRevalidate';
import { MonitoringStorage } from '@/app/lib/monitoring-storage';
import * as validationAPI from '@/app/services/validationAPI';
import { MonitoringItem, DatabaseType } from '@/app/types/monitoring';

// Mock dependencies
jest.mock('@/app/lib/monitoring-storage');
jest.mock('@/app/services/validationAPI');
jest.mock('@tauri-apps/plugin-process', () => ({
  exit: jest.fn(),
}));

describe('useAutoRevalidate - WoRMS 전용 자동 검증', () => {
  const mockNow = new Date('2025-01-12T12:00:00Z');
  const pastTime = new Date('2025-01-11T12:00:00Z'); // 1일 전
  const futureTime = new Date('2025-01-13T12:00:00Z'); // 1일 후

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(mockNow);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  /**
   * 테스트용 모니터링 항목 생성 헬퍼
   */
  const createMockItem = (
    database: DatabaseType,
    nextCheckAt: string,
    scientificName: string = 'Test species'
  ): MonitoringItem => ({
    id: `${database}-${scientificName}`,
    scientificName,
    database,
    initialStatus: 'valid',
    firstCheckedAt: '2025-01-01T00:00:00Z',
    checkInterval: 'daily',
    lastCheckedAt: '2025-01-11T00:00:00Z',
    nextCheckAt,
    currentStatus: 'valid',
    hasChanges: false,
    changes: [],
    tags: [],
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-11T00:00:00Z',
    isActive: true,
  });

  describe('WoRMS 전용 필터링', () => {
    it('WoRMS 항목만 자동 재검증해야 함', async () => {
      const items: MonitoringItem[] = [
        createMockItem('worms', pastTime.toISOString(), 'Homo sapiens'),
        createMockItem('col', pastTime.toISOString(), 'Felis catus'),
        createMockItem('lpsn', pastTime.toISOString(), 'Escherichia coli'),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      jest.spyOn(validationAPI, 'validateNamesAPI').mockResolvedValue([
        {
          scientificName: 'Homo sapiens',
          isValid: true,
          acceptedName: 'Homo sapiens',
          rank: 'Species',
        },
      ]);

      const mockNotify = jest.fn();
      await checkAndAutoRevalidate(false, mockNotify);

      // WoRMS 항목만 검증되어야 함
      expect(validationAPI.validateNamesAPI).toHaveBeenCalledTimes(1);
      expect(validationAPI.validateNamesAPI).toHaveBeenCalledWith(
        ['Homo sapiens'],
        ['worms']
      );

      // CoL과 LPSN은 검증되지 않아야 함
      expect(validationAPI.validateNamesAPI).not.toHaveBeenCalledWith(
        ['Felis catus'],
        ['col']
      );
      expect(validationAPI.validateNamesAPI).not.toHaveBeenCalledWith(
        ['Escherichia coli'],
        ['lpsn']
      );
    });

    it('WoRMS가 아닌 항목들은 재검증 시간이 지나도 무시해야 함', async () => {
      const items: MonitoringItem[] = [
        createMockItem('col', pastTime.toISOString(), 'Species 1'),
        createMockItem('lpsn', pastTime.toISOString(), 'Species 2'),
        createMockItem('nibr', pastTime.toISOString(), 'Species 3'),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);

      const result = await checkAndAutoRevalidate(false);

      // 아무것도 검증되지 않아야 함
      expect(result).toEqual({ changed: 0, total: 0 });
      expect(validationAPI.validateNamesAPI).not.toHaveBeenCalled();
    });

    it('WoRMS와 다른 DB가 섞여 있을 때 WoRMS만 검증해야 함', async () => {
      const items: MonitoringItem[] = [
        createMockItem('worms', pastTime.toISOString(), 'Marine species 1'),
        createMockItem('worms', pastTime.toISOString(), 'Marine species 2'),
        createMockItem('col', pastTime.toISOString(), 'Plant species'),
        createMockItem('lpsn', pastTime.toISOString(), 'Bacteria species'),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      jest.spyOn(validationAPI, 'validateNamesAPI')
        .mockResolvedValueOnce([
          {
            scientificName: 'Marine species 1',
            isValid: true,
            acceptedName: 'Marine species 1',
            rank: 'Species',
          },
        ])
        .mockResolvedValueOnce([
          {
            scientificName: 'Marine species 2',
            isValid: true,
            acceptedName: 'Marine species 2',
            rank: 'Species',
          },
        ]);

      await checkAndAutoRevalidate(false);

      // WoRMS 항목만 2번 검증되어야 함
      expect(validationAPI.validateNamesAPI).toHaveBeenCalledTimes(2);
      expect(validationAPI.validateNamesAPI).toHaveBeenNthCalledWith(1, ['Marine species 1'], ['worms']);
      expect(validationAPI.validateNamesAPI).toHaveBeenNthCalledWith(2, ['Marine species 2'], ['worms']);
    });
  });

  describe('재검증 시간 체크', () => {
    it('WoRMS이지만 재검증 시간이 안 되면 무시해야 함', async () => {
      const items: MonitoringItem[] = [
        createMockItem('worms', futureTime.toISOString(), 'Future species'),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);

      const result = await checkAndAutoRevalidate(false);

      // 재검증 시간이 안 되어서 검증되지 않아야 함
      expect(result).toEqual({ changed: 0, total: 0 });
      expect(validationAPI.validateNamesAPI).not.toHaveBeenCalled();
    });

    it('WoRMS이고 재검증 시간이 되면 검증해야 함', async () => {
      const items: MonitoringItem[] = [
        createMockItem('worms', pastTime.toISOString(), 'Ready species'),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      jest.spyOn(validationAPI, 'validateNamesAPI').mockResolvedValue([
        {
          scientificName: 'Ready species',
          isValid: true,
          acceptedName: 'Ready species',
          rank: 'Species',
        },
      ]);

      await checkAndAutoRevalidate(false);

      // 검증되어야 함
      expect(validationAPI.validateNamesAPI).toHaveBeenCalledTimes(1);
    });
  });

  describe('비활성 항목 처리', () => {
    it('WoRMS이지만 비활성 항목은 무시해야 함', async () => {
      const items: MonitoringItem[] = [
        { ...createMockItem('worms', pastTime.toISOString(), 'Inactive species'), isActive: false },
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);

      const result = await checkAndAutoRevalidate(false);

      // 비활성 항목은 검증되지 않아야 함
      expect(result).toEqual({ changed: 0, total: 0 });
      expect(validationAPI.validateNamesAPI).not.toHaveBeenCalled();
    });
  });

  describe('복합 시나리오', () => {
    it('실제 사용 시나리오: 여러 DB, 여러 상태의 항목들', async () => {
      const items: MonitoringItem[] = [
        // WoRMS - 재검증 필요 (검증되어야 함)
        createMockItem('worms', pastTime.toISOString(), 'Worms Active 1'),
        createMockItem('worms', pastTime.toISOString(), 'Worms Active 2'),

        // WoRMS - 재검증 시간 안 됨 (무시)
        createMockItem('worms', futureTime.toISOString(), 'Worms Future'),

        // WoRMS - 비활성 (무시)
        { ...createMockItem('worms', pastTime.toISOString(), 'Worms Inactive'), isActive: false },

        // CoL - 재검증 필요하지만 WoRMS 아님 (무시)
        createMockItem('col', pastTime.toISOString(), 'CoL Active'),

        // LPSN - 재검증 필요하지만 WoRMS 아님 (무시)
        createMockItem('lpsn', pastTime.toISOString(), 'LPSN Active'),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      jest.spyOn(validationAPI, 'validateNamesAPI')
        .mockResolvedValueOnce([
          { scientificName: 'Worms Active 1', isValid: true, acceptedName: 'Worms Active 1', rank: 'Species' },
        ])
        .mockResolvedValueOnce([
          { scientificName: 'Worms Active 2', isValid: true, acceptedName: 'Worms Active 2', rank: 'Species' },
        ]);

      const result = await checkAndAutoRevalidate(false);

      // WoRMS Active 2개만 검증되어야 함
      expect(validationAPI.validateNamesAPI).toHaveBeenCalledTimes(2);
      expect(result.total).toBe(2);
    });
  });

  describe('에러 처리', () => {
    it('WoRMS 검증 실패 시 다른 WoRMS 항목은 계속 검증해야 함', async () => {
      const items: MonitoringItem[] = [
        createMockItem('worms', pastTime.toISOString(), 'Species 1'),
        createMockItem('worms', pastTime.toISOString(), 'Species 2'),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      jest.spyOn(validationAPI, 'validateNamesAPI')
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce([
          { scientificName: 'Species 2', isValid: true, acceptedName: 'Species 2', rank: 'Species' },
        ]);

      const mockNotify = jest.fn();
      await checkAndAutoRevalidate(false, mockNotify);

      // 에러에도 불구하고 두 번째 항목은 검증되어야 함
      expect(validationAPI.validateNamesAPI).toHaveBeenCalledTimes(2);
    });
  });
});
