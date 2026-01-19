/**
 * MonitoringStorage 테스트
 * 페이지네이션, UUID 생성, 필터링 테스트
 */

import { MonitoringStorage } from '../monitoring-storage';
import { MonitoringItem, MonitoringFilter } from '@/app/types/monitoring';

// Tauri invoke 모킹
jest.mock('@tauri-apps/api/core', () => ({
  invoke: jest.fn(),
}));

const { invoke } = require('@tauri-apps/api/core');

describe('MonitoringStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('페이지네이션', () => {
    const mockItems: MonitoringItem[] = Array.from({ length: 50 }, (_, i) => ({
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
      invoke.mockResolvedValue(mockItems);
    });

    it('페이지네이션 없이 호출 시 전체 결과 반환', async () => {
      const filter: MonitoringFilter = {};
      const result = await MonitoringStorage.getFiltered(filter);

      expect(result.items).toHaveLength(50);
      expect(result.total).toBe(50);
      expect(result.totalPages).toBe(1);
    });

    it('1페이지 20개씩 조회', async () => {
      const filter: MonitoringFilter = {};
      const result = await MonitoringStorage.getFiltered(filter, {
        page: 1,
        pageSize: 20,
      });

      expect(result.items).toHaveLength(20);
      expect(result.total).toBe(50);
      expect(result.totalPages).toBe(3); // 50 / 20 = 2.5 → 3
      expect(result.items[0].scientificName).toBe('Species 0');
      expect(result.items[19].scientificName).toBe('Species 19');
    });

    it('2페이지 20개씩 조회', async () => {
      const filter: MonitoringFilter = {};
      const result = await MonitoringStorage.getFiltered(filter, {
        page: 2,
        pageSize: 20,
      });

      expect(result.items).toHaveLength(20);
      expect(result.items[0].scientificName).toBe('Species 20');
      expect(result.items[19].scientificName).toBe('Species 39');
    });

    it('마지막 페이지 조회 (부분 데이터)', async () => {
      const filter: MonitoringFilter = {};
      const result = await MonitoringStorage.getFiltered(filter, {
        page: 3,
        pageSize: 20,
      });

      expect(result.items).toHaveLength(10); // 50 - 40 = 10
      expect(result.items[0].scientificName).toBe('Species 40');
      expect(result.items[9].scientificName).toBe('Species 49');
    });

    it('범위 초과 페이지 조회 시 빈 배열', async () => {
      const filter: MonitoringFilter = {};
      const result = await MonitoringStorage.getFiltered(filter, {
        page: 10,
        pageSize: 20,
      });

      expect(result.items).toHaveLength(0);
      expect(result.total).toBe(50);
      expect(result.totalPages).toBe(3);
    });
  });

  describe('필터링 + 페이지네이션', () => {
    const mockItems: MonitoringItem[] = [
      ...Array.from({ length: 30 }, (_, i) => ({
        id: `worms-${i}`,
        scientificName: `Worms Species ${i}`,
        database: 'worms' as const,
        initialStatus: 'valid' as const,
        currentStatus: 'valid' as const,
        checkInterval: 'daily' as const,
        firstCheckedAt: new Date().toISOString(),
        lastCheckedAt: new Date().toISOString(),
        nextCheckAt: new Date().toISOString(),
        hasChanges: i < 5, // 처음 5개만 변경 있음
        changes: [],
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
      })),
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `col-${i}`,
        scientificName: `CoL Species ${i}`,
        database: 'col' as const,
        initialStatus: 'valid' as const,
        currentStatus: 'valid' as const,
        checkInterval: 'weekly' as const,
        firstCheckedAt: new Date().toISOString(),
        lastCheckedAt: new Date().toISOString(),
        nextCheckAt: new Date().toISOString(),
        hasChanges: false,
        changes: [],
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
      })),
    ];

    beforeEach(() => {
      invoke.mockResolvedValue(mockItems);
    });

    it('DB 필터 + 페이지네이션', async () => {
      const filter: MonitoringFilter = { database: 'worms' };
      const result = await MonitoringStorage.getFiltered(filter, {
        page: 1,
        pageSize: 10,
      });

      expect(result.total).toBe(30); // worms만 30개
      expect(result.totalPages).toBe(3);
      expect(result.items).toHaveLength(10);
      expect(result.items.every(item => item.database === 'worms')).toBe(true);
    });

    it('변경감지 필터 + 페이지네이션', async () => {
      const filter: MonitoringFilter = { hasChanges: true };
      const result = await MonitoringStorage.getFiltered(filter, {
        page: 1,
        pageSize: 10,
      });

      expect(result.total).toBe(5); // 변경 있는 항목 5개
      expect(result.totalPages).toBe(1);
      expect(result.items).toHaveLength(5);
      expect(result.items.every(item => item.hasChanges === true)).toBe(true);
    });

    it('검색어 필터 + 페이지네이션', async () => {
      const filter: MonitoringFilter = { searchQuery: 'Worms' };
      const result = await MonitoringStorage.getFiltered(filter, {
        page: 1,
        pageSize: 10,
      });

      expect(result.total).toBe(30);
      expect(result.items).toHaveLength(10);
      expect(result.items.every(item => item.scientificName.includes('Worms'))).toBe(true);
    });
  });

  describe('UUID 생성', () => {
    it('UUID는 고유해야 함 (1000개 생성)', async () => {
      const ids = new Set<string>();
      const count = 1000;

      // private 메서드이므로 add를 통해 간접 테스트
      // add()는 이제 loadAll()을 호출하므로 두 번 mock 필요
      for (let i = 0; i < count; i++) {
        invoke.mockResolvedValueOnce([]); // loadAll() → 빈 배열
        invoke.mockResolvedValueOnce(undefined); // add_monitoring_item() → 성공

        const item = await MonitoringStorage.add({
          scientificName: `Test ${i}`,
          database: 'worms',
          checkInterval: 'daily',
        });
        ids.add(item.id);
      }

      expect(ids.size).toBe(count); // 모두 고유한 ID
    });

    it('UUID 형식 검증 (RFC4122)', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const item = await MonitoringStorage.add({
        scientificName: 'Test species',
        database: 'worms',
        checkInterval: 'daily',
      });

      // RFC4122 UUID v4 형식: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(item.id).toMatch(uuidRegex);
    });
  });

  describe('calculateNextCheck (다음 검증 시간 계산)', () => {
    const baseDate = '2025-01-11T09:00:00.000Z';

    it('daily: 1일 후', () => {
      const result = MonitoringStorage.calculateNextCheck('daily', baseDate);
      expect(result).toBe('2025-01-12T09:00:00.000Z');
    });

    it('weekly: 7일 후', () => {
      const result = MonitoringStorage.calculateNextCheck('weekly', baseDate);
      expect(result).toBe('2025-01-18T09:00:00.000Z');
    });

    it('monthly: 1개월 후', () => {
      const result = MonitoringStorage.calculateNextCheck('monthly', baseDate);
      expect(result).toBe('2025-02-11T09:00:00.000Z');
    });

    it('manual: 변경 없음', () => {
      const result = MonitoringStorage.calculateNextCheck('manual', baseDate);
      expect(result).toBe(baseDate);
    });
  });

  describe('getItemsNeedingRecheck (재검증 필요 항목)', () => {
    it('nextCheckAt이 현재 시간보다 이전인 활성 항목만 반환', async () => {
      const now = new Date('2025-01-11T10:00:00.000Z');
      jest.useFakeTimers();
      jest.setSystemTime(now);

      const mockItems: MonitoringItem[] = [
        {
          id: '1',
          scientificName: 'Test 1',
          database: 'worms',
          initialStatus: 'valid',
          currentStatus: 'valid',
          checkInterval: 'daily',
          firstCheckedAt: '2025-01-10T09:00:00.000Z',
          lastCheckedAt: '2025-01-10T09:00:00.000Z',
          nextCheckAt: '2025-01-11T09:00:00.000Z', // ← 과거 (재검증 필요)
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: '2025-01-10T09:00:00.000Z',
          updatedAt: '2025-01-10T09:00:00.000Z',
          isActive: true,
        },
        {
          id: '2',
          scientificName: 'Test 2',
          database: 'col',
          initialStatus: 'valid',
          currentStatus: 'valid',
          checkInterval: 'daily',
          firstCheckedAt: '2025-01-11T09:00:00.000Z',
          lastCheckedAt: '2025-01-11T09:00:00.000Z',
          nextCheckAt: '2025-01-12T09:00:00.000Z', // ← 미래 (아직)
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: '2025-01-11T09:00:00.000Z',
          updatedAt: '2025-01-11T09:00:00.000Z',
          isActive: true,
        },
        {
          id: '3',
          scientificName: 'Test 3',
          database: 'lpsn',
          initialStatus: 'valid',
          currentStatus: 'valid',
          checkInterval: 'manual', // ← 수동 (제외)
          firstCheckedAt: '2025-01-10T09:00:00.000Z',
          lastCheckedAt: '2025-01-10T09:00:00.000Z',
          nextCheckAt: '2025-01-10T09:00:00.000Z',
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: '2025-01-10T09:00:00.000Z',
          updatedAt: '2025-01-10T09:00:00.000Z',
          isActive: true,
        },
        {
          id: '4',
          scientificName: 'Test 4',
          database: 'nibr',
          initialStatus: 'valid',
          currentStatus: 'valid',
          checkInterval: 'daily',
          firstCheckedAt: '2025-01-10T09:00:00.000Z',
          lastCheckedAt: '2025-01-10T09:00:00.000Z',
          nextCheckAt: '2025-01-11T09:00:00.000Z', // ← 과거
          hasChanges: false,
          changes: [],
          tags: [],
          createdAt: '2025-01-10T09:00:00.000Z',
          updatedAt: '2025-01-10T09:00:00.000Z',
          isActive: false, // ← 비활성 (제외)
        },
      ];

      invoke.mockResolvedValue(mockItems);

      const result = await MonitoringStorage.getItemsNeedingRecheck();

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('1'); // 활성 + 시간 경과한 항목만

      jest.useRealTimers();
    });
  });
});
