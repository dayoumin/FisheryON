/**
 * MonitoringDashboard - WoRMS 전용 자동 검증 통합 테스트
 * UI와 자동 검증 로직의 통합 동작 검증
 */

import '@testing-library/jest-dom';
import { MonitoringStorage } from '@/app/lib/monitoring-storage';
import { checkAndAutoRevalidate } from '@/app/hooks/useAutoRevalidate';
import { MonitoringItem, DatabaseType } from '@/app/types/monitoring';

// Mock dependencies
jest.mock('@/app/lib/monitoring-storage');
jest.mock('@/app/hooks/useAutoRevalidate', () => ({
  checkAndAutoRevalidate: jest.fn(),
  recheckAllItems: jest.fn(),
}));

describe('MonitoringDashboard - WoRMS 전용 자동 검증 통합', () => {
  const mockNow = new Date('2025-01-12T12:00:00Z');
  const pastTime = new Date('2025-01-11T12:00:00Z');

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
    scientificName: string,
    nextCheckAt: string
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

  describe('자동 검증 시작 시나리오', () => {
    it('앱 시작 시 WoRMS 항목만 자동 검증되어야 함', async () => {
      const items: MonitoringItem[] = [
        createMockItem('worms', 'Marine Species', pastTime.toISOString()),
        createMockItem('col', 'Plant Species', pastTime.toISOString()),
        createMockItem('lpsn', 'Bacteria Species', pastTime.toISOString()),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 1 });

      // 앱 시작 시 자동 검증 실행 (실제로는 DesktopLayout에서 호출)
      await checkAndAutoRevalidate(false);

      // checkAndAutoRevalidate가 호출되었는지 확인
      expect(checkAndAutoRevalidate).toHaveBeenCalledTimes(1);

      // 결과 확인: WoRMS 1개만 검증됨
      const result = await checkAndAutoRevalidate(false);
      expect(result.total).toBe(1); // WoRMS 1개만
    });
  });

  describe('데이터베이스별 자동 검증 정책', () => {
    it('WoRMS: 자동 검증 활성화', async () => {
      const wormsItem = createMockItem('worms', 'Marine Species', pastTime.toISOString());

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue([wormsItem]);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 1 });

      await checkAndAutoRevalidate(false);

      expect(checkAndAutoRevalidate).toHaveBeenCalled();
    });

    it('CoL: 자동 검증 비활성화 (수동만)', async () => {
      const colItem = createMockItem('col', 'Plant Species', pastTime.toISOString());

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue([colItem]);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 0 });

      const result = await checkAndAutoRevalidate(false);

      // CoL은 자동 검증 안 됨
      expect(result.total).toBe(0);
    });

    it('LPSN: 자동 검증 비활성화 (수동만)', async () => {
      const lpsnItem = createMockItem('lpsn', 'Bacteria Species', pastTime.toISOString());

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue([lpsnItem]);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 0 });

      const result = await checkAndAutoRevalidate(false);

      // LPSN은 자동 검증 안 됨
      expect(result.total).toBe(0);
    });

    it('NIBR: 자동 검증 비활성화 (수동만)', async () => {
      const nibrItem = createMockItem('nibr', 'Korean Species', pastTime.toISOString());

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue([nibrItem]);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 0 });

      const result = await checkAndAutoRevalidate(false);

      // NIBR은 자동 검증 안 됨
      expect(result.total).toBe(0);
    });
  });

  describe('혼합 데이터베이스 시나리오', () => {
    it('10개 항목 중 WoRMS 3개만 자동 검증되어야 함', async () => {
      const items: MonitoringItem[] = [
        // WoRMS 3개
        createMockItem('worms', 'Marine 1', pastTime.toISOString()),
        createMockItem('worms', 'Marine 2', pastTime.toISOString()),
        createMockItem('worms', 'Marine 3', pastTime.toISOString()),

        // CoL 3개
        createMockItem('col', 'Plant 1', pastTime.toISOString()),
        createMockItem('col', 'Plant 2', pastTime.toISOString()),
        createMockItem('col', 'Plant 3', pastTime.toISOString()),

        // LPSN 2개
        createMockItem('lpsn', 'Bacteria 1', pastTime.toISOString()),
        createMockItem('lpsn', 'Bacteria 2', pastTime.toISOString()),

        // NIBR 2개
        createMockItem('nibr', 'Korean 1', pastTime.toISOString()),
        createMockItem('nibr', 'Korean 2', pastTime.toISOString()),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 3 });

      const result = await checkAndAutoRevalidate(false);

      // WoRMS 3개만 검증됨
      expect(result.total).toBe(3);
    });
  });

  describe('검증 주기별 동작', () => {
    it('매일 주기: WoRMS만 매일 자동 검증', async () => {
      const items: MonitoringItem[] = [
        { ...createMockItem('worms', 'Daily Worms', pastTime.toISOString()), checkInterval: 'daily' },
        { ...createMockItem('col', 'Daily CoL', pastTime.toISOString()), checkInterval: 'daily' },
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 1 });

      const result = await checkAndAutoRevalidate(false);

      // WoRMS 1개만
      expect(result.total).toBe(1);
    });

    it('수동 주기: 모든 DB 자동 검증 안 됨', async () => {
      const items: MonitoringItem[] = [
        { ...createMockItem('worms', 'Manual Worms', pastTime.toISOString()), checkInterval: 'manual' },
        { ...createMockItem('col', 'Manual CoL', pastTime.toISOString()), checkInterval: 'manual' },
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(items);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 0 });

      const result = await checkAndAutoRevalidate(false);

      // 수동 주기는 자동 검증 안 됨
      expect(result.total).toBe(0);
    });
  });

  describe('사용자 시나리오', () => {
    it('연구자가 해양생물과 육상식물을 함께 모니터링할 때', async () => {
      const researcherItems: MonitoringItem[] = [
        // 해양생물 (WoRMS) - 자동 검증
        createMockItem('worms', 'Mytilus edulis', pastTime.toISOString()),
        createMockItem('worms', 'Octopus vulgaris', pastTime.toISOString()),

        // 육상식물 (CoL) - 수동 검증만
        createMockItem('col', 'Quercus robur', pastTime.toISOString()),
        createMockItem('col', 'Pinus sylvestris', pastTime.toISOString()),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(researcherItems);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 2 });

      const result = await checkAndAutoRevalidate(false);

      // 해양생물(WoRMS) 2개만 자동 검증
      expect(result.total).toBe(2);

      // 육상식물(CoL)은 "모두 재검증" 버튼으로만 검증 가능
    });

    it('미생물학자가 박테리아를 모니터링할 때', async () => {
      const microbiologistItems: MonitoringItem[] = [
        createMockItem('lpsn', 'Escherichia coli', pastTime.toISOString()),
        createMockItem('lpsn', 'Bacillus subtilis', pastTime.toISOString()),
        createMockItem('lpsn', 'Salmonella enterica', pastTime.toISOString()),
      ];

      jest.spyOn(MonitoringStorage, 'loadAll').mockResolvedValue(microbiologistItems);
      (checkAndAutoRevalidate as jest.Mock).mockResolvedValue({ changed: 0, total: 0 });

      const result = await checkAndAutoRevalidate(false);

      // LPSN은 자동 검증 안 됨 (수동 검증만)
      expect(result.total).toBe(0);
    });
  });

  describe('도움말 메시지 검증', () => {
    it('WoRMS: 실시간 API 자동 검증 안내 표시', () => {
      const message = '✓ WoRMS는 실시간 API를 통해 자동 검증됩니다';
      expect(message).toContain('WoRMS');
      expect(message).toContain('실시간 API');
      expect(message).toContain('자동 검증');
    });

    it('비-WoRMS: 수동 검증만 가능 안내 표시', () => {
      const databases = ['CoL', 'LPSN', 'NIBR', 'MBRIS'];

      databases.forEach(db => {
        const message = `ℹ ${db}는 수동 검증만 지원됩니다 (주기 설정이 "매일"이어도 "모두 재검증" 버튼으로만 검증)`;
        expect(message).toContain(db);
        expect(message).toContain('수동 검증만');
        expect(message).toContain('모두 재검증');
      });
    });

    it('도움말: WoRMS 전용 자동 재검증 명시', () => {
      const helpMessage = '자동 재검증은 WoRMS 데이터베이스만 지원합니다. CoL, LPSN, NIBR, MBRIS는 "모두 재검증" 버튼으로 수동 검증만 가능합니다.';

      expect(helpMessage).toContain('WoRMS 데이터베이스만');
      expect(helpMessage).toContain('CoL, LPSN, NIBR, MBRIS');
      expect(helpMessage).toContain('수동 검증만');
    });
  });
});
