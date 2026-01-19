/**
 * 무료 버전 제한 정책 테스트
 */

import {
  getProgressiveLimitPolicy,
  canAddMonitoringItem,
  getRecommendedInterval,
  getFreeTierLimitMessage,
  getProgressivePolicyExplanation,
  FREE_TIER_MAX_ITEMS,
} from '../monitoring-limits';
import { MonitoringItem } from '@/app/types/monitoring';

describe('monitoring-limits', () => {
  const createMockItem = (id: string, isActive: boolean = true): MonitoringItem => ({
    id,
    scientificName: `Test Species ${id}`,
    database: 'worms',
    initialStatus: 'valid',
    currentStatus: 'valid',
    checkInterval: 'custom',
    customIntervalDays: 1,
    firstCheckedAt: new Date().toISOString(),
    lastCheckedAt: new Date().toISOString(),
    nextCheckAt: new Date().toISOString(),
    hasChanges: false,
    changes: [],
    tags: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isActive,
  });

  describe('getProgressiveLimitPolicy', () => {
    it('0개 항목: 1종 추가 가능 (1일마다)', () => {
      const policy = getProgressiveLimitPolicy(0);

      expect(policy.canAdd).toBe(true);
      expect(policy.currentCount).toBe(0);
      expect(policy.requiredIntervalDays).toBe(1);
      expect(policy.message).toContain('첫 번째');
      expect(policy.message).toContain('매일');
    });

    it('1개 항목: 2종 추가 가능 (2일마다)', () => {
      const policy = getProgressiveLimitPolicy(1);

      expect(policy.canAdd).toBe(true);
      expect(policy.currentCount).toBe(1);
      expect(policy.requiredIntervalDays).toBe(2);
      expect(policy.message).toContain('2번째');
      expect(policy.message).toContain('2일');
    });

    it('5개 항목: 6종 추가 가능 (6일마다)', () => {
      const policy = getProgressiveLimitPolicy(5);

      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(6);
      expect(policy.message).toContain('6번째');
    });

    it('9개 항목: 10종 추가 가능 (10일마다)', () => {
      const policy = getProgressiveLimitPolicy(9);

      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(10);
      expect(policy.message).toContain('10번째');
      expect(policy.message).toContain('10일');
    });

    it('10개 항목: 추가 불가', () => {
      const policy = getProgressiveLimitPolicy(10);

      expect(policy.canAdd).toBe(false);
      expect(policy.requiredIntervalDays).toBe(null);
      expect(policy.message).toContain('최대');
      expect(policy.message).toContain(`${FREE_TIER_MAX_ITEMS}종`);
    });

    it('11개 항목: 추가 불가 (오류 상태)', () => {
      const policy = getProgressiveLimitPolicy(11);

      expect(policy.canAdd).toBe(false);
      expect(policy.requiredIntervalDays).toBe(null);
    });
  });

  describe('canAddMonitoringItem', () => {
    it('빈 배열: 추가 가능', () => {
      const policy = canAddMonitoringItem([]);

      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(1);
    });

    it('활성 항목 5개: 추가 가능', () => {
      const items = Array.from({ length: 5 }, (_, i) => createMockItem(`${i}`, true));
      const policy = canAddMonitoringItem(items);

      expect(policy.canAdd).toBe(true);
      expect(policy.currentCount).toBe(5);
      expect(policy.requiredIntervalDays).toBe(6);
    });

    it('활성 10개: 추가 불가', () => {
      const items = Array.from({ length: 10 }, (_, i) => createMockItem(`${i}`, true));
      const policy = canAddMonitoringItem(items);

      expect(policy.canAdd).toBe(false);
      expect(policy.currentCount).toBe(10);
      expect(policy.requiredIntervalDays).toBe(null);
    });

    it('활성 5개 + 비활성 5개 = 추가 가능 (활성만 카운트)', () => {
      const activeItems = Array.from({ length: 5 }, (_, i) => createMockItem(`active-${i}`, true));
      const inactiveItems = Array.from({ length: 5 }, (_, i) => createMockItem(`inactive-${i}`, false));
      const items = [...activeItems, ...inactiveItems];

      const policy = canAddMonitoringItem(items);

      expect(policy.canAdd).toBe(true);
      expect(policy.currentCount).toBe(5); // 활성만 카운트
      expect(policy.requiredIntervalDays).toBe(6);
    });

    it('활성 10개 + 비활성 10개 = 추가 불가', () => {
      const activeItems = Array.from({ length: 10 }, (_, i) => createMockItem(`active-${i}`, true));
      const inactiveItems = Array.from({ length: 10 }, (_, i) => createMockItem(`inactive-${i}`, false));
      const items = [...activeItems, ...inactiveItems];

      const policy = canAddMonitoringItem(items);

      expect(policy.canAdd).toBe(false);
      expect(policy.currentCount).toBe(10);
    });
  });

  describe('getRecommendedInterval', () => {
    it('0번째 항목: 1일', () => {
      expect(getRecommendedInterval(0)).toBe(1);
    });

    it('4번째 항목: 5일', () => {
      expect(getRecommendedInterval(4)).toBe(5);
    });

    it('9번째 항목: 10일', () => {
      expect(getRecommendedInterval(9)).toBe(10);
    });

    it('10번째 항목 이상: 10일로 제한 (max)', () => {
      expect(getRecommendedInterval(10)).toBe(10);
      expect(getRecommendedInterval(15)).toBe(10);
      expect(getRecommendedInterval(100)).toBe(10);
    });
  });

  describe('getFreeTierLimitMessage', () => {
    it('0개 사용 중', () => {
      const message = getFreeTierLimitMessage(0);

      expect(message).toContain('0/10');
      expect(message).toContain('10종 추가 가능');
    });

    it('5개 사용 중', () => {
      const message = getFreeTierLimitMessage(5);

      expect(message).toContain('5/10');
      expect(message).toContain('5종 추가 가능');
    });

    it('10개 사용 중 (최대)', () => {
      const message = getFreeTierLimitMessage(10);

      expect(message).toContain('한도');
      expect(message).toContain('10종');
    });
  });

  describe('getProgressivePolicyExplanation', () => {
    it('정책 설명 배열 반환', () => {
      const explanation = getProgressivePolicyExplanation();

      expect(Array.isArray(explanation)).toBe(true);
      expect(explanation.length).toBeGreaterThan(5);

      // 핵심 내용 포함 확인
      const joined = explanation.join(' ');
      expect(joined).toContain('1번째');
      expect(joined).toContain('매일');
      expect(joined).toContain('10종');
      expect(joined).toContain('10일');
      expect(joined).toContain('한도');
    });
  });

  describe('실제 사용 시나리오', () => {
    it('시나리오 1: 첫 등록부터 10종까지', () => {
      const items: MonitoringItem[] = [];

      // 1종 추가
      let policy = canAddMonitoringItem(items);
      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(1);
      items.push(createMockItem('1'));

      // 2종 추가
      policy = canAddMonitoringItem(items);
      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(2);
      items.push(createMockItem('2'));

      // 5종까지 추가
      items.push(createMockItem('3'));
      items.push(createMockItem('4'));
      items.push(createMockItem('5'));

      policy = canAddMonitoringItem(items);
      expect(policy.currentCount).toBe(5);
      expect(policy.requiredIntervalDays).toBe(6);

      // 10종까지 추가
      items.push(createMockItem('6'));
      items.push(createMockItem('7'));
      items.push(createMockItem('8'));
      items.push(createMockItem('9'));
      items.push(createMockItem('10'));

      policy = canAddMonitoringItem(items);
      expect(policy.currentCount).toBe(10);
      expect(policy.canAdd).toBe(false);
    });

    it('시나리오 2: 비활성화 후 재추가', () => {
      // 10종 등록 (활성)
      const items = Array.from({ length: 10 }, (_, i) => createMockItem(`${i}`, true));

      // 추가 불가 확인
      let policy = canAddMonitoringItem(items);
      expect(policy.canAdd).toBe(false);

      // 1종 비활성화
      items[0].isActive = false;

      // 추가 가능으로 변경 (9종 활성)
      policy = canAddMonitoringItem(items);
      expect(policy.canAdd).toBe(true);
      expect(policy.currentCount).toBe(9);
      expect(policy.requiredIntervalDays).toBe(10);

      // 3종 비활성화
      items[1].isActive = false;
      items[2].isActive = false;

      // 7종 활성 상태
      policy = canAddMonitoringItem(items);
      expect(policy.canAdd).toBe(true);
      expect(policy.currentCount).toBe(7);
      expect(policy.requiredIntervalDays).toBe(8);
    });

    it('시나리오 3: 권장 주기 계산', () => {
      const items: MonitoringItem[] = [];

      // 1종 추가 (1일)
      const item1 = createMockItem('1');
      item1.customIntervalDays = getRecommendedInterval(items.filter(i => i.isActive).length);
      expect(item1.customIntervalDays).toBe(1);
      items.push(item1);

      // 2종 추가 (2일)
      const item2 = createMockItem('2');
      item2.customIntervalDays = getRecommendedInterval(items.filter(i => i.isActive).length);
      expect(item2.customIntervalDays).toBe(2);
      items.push(item2);

      // 3종 추가 (3일)
      const item3 = createMockItem('3');
      item3.customIntervalDays = getRecommendedInterval(items.filter(i => i.isActive).length);
      expect(item3.customIntervalDays).toBe(3);
      items.push(item3);

      // 검증: 각 항목의 주기가 올바르게 설정됨
      expect(items[0].customIntervalDays).toBe(1);
      expect(items[1].customIntervalDays).toBe(2);
      expect(items[2].customIntervalDays).toBe(3);
    });
  });

  describe('엣지 케이스', () => {
    it('음수 개수 입력', () => {
      const policy = getProgressiveLimitPolicy(-1);

      // 음수는 0개로 처리되어 1일로 계산됨
      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(0); // -1 + 1 = 0 (정책 함수는 그대로)
      // 실제 사용 시 getRecommendedInterval()로 최소 1일 보장
    });

    it('매우 큰 숫자 입력 (100개)', () => {
      const policy = getProgressiveLimitPolicy(100);

      expect(policy.canAdd).toBe(false);
      expect(policy.requiredIntervalDays).toBe(null);
    });

    it('권장 주기 - 음수 인덱스', () => {
      // 음수 인덱스는 1일로 보정됨 (최소값)
      expect(getRecommendedInterval(-1)).toBe(1);
      expect(getRecommendedInterval(-100)).toBe(1);
    });
  });
});
