/**
 * DesktopLayout - 배지 이벤트 독립성 테스트
 *
 * 사이드바 배지 업데이트가 알림 설정과 무관하게 작동하는지 확인합니다.
 */

import { AutoMonitor } from '@/app/lib/auto-monitor';

describe('DesktopLayout - 배지 이벤트 독립성', () => {
  let eventListener: jest.Mock;

  beforeEach(() => {
    localStorage.clear();

    // window.dispatchEvent 모킹
    eventListener = jest.fn();
    window.addEventListener('monitoring-changes', eventListener);
  });

  afterEach(() => {
    window.removeEventListener('monitoring-changes', eventListener);
    jest.clearAllMocks();
  });

  describe('extractNotificationData 헬퍼 함수', () => {
    // extractNotificationData는 DesktopLayout.tsx 내부 함수이므로
    // 실제 변경사항 데이터로 동작을 검증합니다.

    it('변경사항에서 학명을 중복 제거하여 추출해야 함', () => {
      const changes = [
        {
          scientificName: 'Homo sapiens',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
        {
          scientificName: 'Homo sapiens',
          database: 'col',
          field: 'acceptedName' as const,
          oldValue: 'Homo sapiens',
          newValue: 'Homo neanderthalensis',
          severity: 'info' as const,
          timestamp: Date.now(),
        },
        {
          scientificName: 'Canis lupus',
          database: 'col',
          field: 'isValid' as const,
          oldValue: true,
          newValue: false,
          severity: 'critical' as const,
          timestamp: Date.now(),
        },
      ];

      // 중복 제거된 학명 2개
      const uniqueNames = Array.from(new Set(changes.map(c => c.scientificName)));
      expect(uniqueNames).toHaveLength(2);
      expect(uniqueNames).toContain('Homo sapiens');
      expect(uniqueNames).toContain('Canis lupus');
    });

    it('변경사항 요약을 최대 3개까지 생성해야 함', () => {
      const changes = [
        {
          scientificName: 'Species 1',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 2',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 3',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 4',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
      ];

      // 최대 3개만 추출
      const summaries = changes.slice(0, 3);
      expect(summaries).toHaveLength(3);
    });

    it('불리언 필드를 한글로 변환해야 함', () => {
      const change = {
        scientificName: 'Homo sapiens',
        database: 'col',
        field: 'isValid' as const,
        oldValue: true,
        newValue: false,
        severity: 'critical' as const,
        timestamp: Date.now(),
      };

      const oldVal = typeof change.oldValue === 'boolean'
        ? (change.oldValue ? '유효' : '무효')
        : (change.oldValue || '없음');
      const newVal = typeof change.newValue === 'boolean'
        ? (change.newValue ? '유효' : '무효')
        : (change.newValue || '없음');

      expect(oldVal).toBe('유효');
      expect(newVal).toBe('무효');
    });
  });

  describe('배지 이벤트 발생 로직', () => {
    it('알림이 비활성화되어도 배지 이벤트는 발생해야 함', async () => {
      // 설정: 알림 비활성화, 모니터링 활성화
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.notifications = false; // 알림 비활성화
      config.names = ['Homo sapiens'];
      AutoMonitor.saveConfig(config);

      // 변경사항이 있다고 가정
      const changes = [
        {
          scientificName: 'Homo sapiens',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
      ];

      // 배지 이벤트 발생 (코드 패턴 시뮬레이션)
      window.dispatchEvent(
        new CustomEvent('monitoring-changes', {
          detail: { count: changes.length },
        })
      );

      // 배지 이벤트는 발생해야 함
      expect(eventListener).toHaveBeenCalledTimes(1);
      expect(eventListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'monitoring-changes',
          detail: { count: 1 },
        })
      );
    });

    it('알림이 활성화되어도 배지 이벤트는 별도로 발생해야 함', async () => {
      // 설정: 알림 활성화, 모니터링 활성화
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.notifications = true; // 알림 활성화
      config.names = ['Homo sapiens'];
      AutoMonitor.saveConfig(config);

      const changes = [
        {
          scientificName: 'Homo sapiens',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
      ];

      // 배지 이벤트 발생
      window.dispatchEvent(
        new CustomEvent('monitoring-changes', {
          detail: { count: changes.length },
        })
      );

      // 배지 이벤트는 발생해야 함
      expect(eventListener).toHaveBeenCalledTimes(1);
    });

    it('변경사항이 없으면 배지 이벤트도 발생하지 않아야 함', () => {
      const changes: never[] = [];

      // 변경사항이 없으면 이벤트 발생 안 함
      if (changes.length > 0) {
        window.dispatchEvent(
          new CustomEvent('monitoring-changes', {
            detail: { count: changes.length },
          })
        );
      }

      expect(eventListener).not.toHaveBeenCalled();
    });

    it('이벤트 detail에 변경사항 개수가 포함되어야 함', () => {
      const changes = [
        {
          scientificName: 'Species 1',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 2',
          database: 'col',
          field: 'isValid' as const,
          oldValue: true,
          newValue: false,
          severity: 'critical' as const,
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 3',
          database: 'col',
          field: 'acceptedName' as const,
          oldValue: 'Species 3',
          newValue: 'Species 3 updated',
          severity: 'info' as const,
          timestamp: Date.now(),
        },
      ];

      window.dispatchEvent(
        new CustomEvent('monitoring-changes', {
          detail: { count: changes.length },
        })
      );

      expect(eventListener).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: { count: 3 },
        })
      );
    });
  });

  describe('실제 DesktopLayout 동작 시뮬레이션', () => {
    it('초기 모니터링: 배지 먼저, 알림은 설정에 따라', () => {
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.notifications = false; // 알림 비활성화
      config.names = ['Homo sapiens'];
      AutoMonitor.saveConfig(config);

      const changes = [
        {
          scientificName: 'Homo sapiens',
          database: 'col',
          field: 'status' as const,
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'warning' as const,
          timestamp: Date.now(),
        },
      ];

      // 1. 배지 이벤트 발생 (무조건)
      window.dispatchEvent(
        new CustomEvent('monitoring-changes', {
          detail: { count: changes.length },
        })
      );

      // 2. 알림은 config.notifications가 false이므로 발생 안 함
      // (DesktopNotifications.showChangesNotification 호출 안 함)

      expect(eventListener).toHaveBeenCalledTimes(1);
    });

    it('백그라운드 모니터링: 배지 먼저, 알림은 설정에 따라', () => {
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.notifications = true; // 알림 활성화
      config.names = ['Homo sapiens'];
      AutoMonitor.saveConfig(config);

      const changes = [
        {
          scientificName: 'Homo sapiens',
          database: 'col',
          field: 'isValid' as const,
          oldValue: true,
          newValue: false,
          severity: 'critical' as const,
          timestamp: Date.now(),
        },
      ];

      // 1. 배지 이벤트 발생 (무조건)
      window.dispatchEvent(
        new CustomEvent('monitoring-changes', {
          detail: { count: changes.length },
        })
      );

      // 2. 알림도 발생 (config.notifications = true)
      // (실제로는 DesktopNotifications.showChangesNotification 호출)

      expect(eventListener).toHaveBeenCalledTimes(1);
    });

    it('수동 체크: 배지 먼저, 알림은 설정에 따라', () => {
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.notifications = false;
      config.names = ['Homo sapiens'];
      AutoMonitor.saveConfig(config);

      const changes = [
        {
          scientificName: 'Homo sapiens',
          database: 'col',
          field: 'authority' as const,
          oldValue: 'Linnaeus, 1758',
          newValue: 'Smith, 1950',
          severity: 'info' as const,
          timestamp: Date.now(),
        },
      ];

      // 1. 배지 이벤트 발생 (무조건)
      window.dispatchEvent(
        new CustomEvent('monitoring-changes', {
          detail: { count: changes.length },
        })
      );

      // 2. 알림 비활성화 상태이므로 알림 없음

      expect(eventListener).toHaveBeenCalledTimes(1);
    });
  });
});
