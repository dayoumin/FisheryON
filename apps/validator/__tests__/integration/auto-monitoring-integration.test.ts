/**
 * 자동 모니터링 시스템 통합 테스트
 *
 * 실제 브라우저 환경에서의 동작을 시뮬레이션합니다.
 */

import { AutoMonitor } from '@/app/lib/auto-monitor';
import { DesktopNotifications } from '@/app/lib/notifications';

describe('자동 모니터링 시스템 통합 테스트', () => {
  beforeEach(() => {
    // localStorage 초기화
    localStorage.clear();

    // 타이머 모킹
    jest.useFakeTimers();

    // Notification API 모킹
    global.Notification = {
      permission: 'granted',
      requestPermission: jest.fn().mockResolvedValue('granted'),
    } as unknown as typeof Notification;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('초기 설정', () => {
    it('기본 설정이 올바르게 생성되어야 함', () => {
      const config = AutoMonitor.getConfig();

      expect(config).toBeDefined();
      expect(config.names).toEqual([]);
      expect(config.interval).toBe(60); // 1시간
      expect(config.enabled).toBe(false);
      expect(config.notifications).toBe(true);
    });

    it('모니터링 학명을 추가할 수 있어야 함', () => {
      const result = AutoMonitor.addMonitoringName('Homo sapiens');

      expect(result).toBe(true);

      const config = AutoMonitor.getConfig();
      expect(config.names).toContain('Homo sapiens');
    });

    it('최대 20개까지만 추가할 수 있어야 함', () => {
      // 20개 추가
      for (let i = 0; i < 20; i++) {
        AutoMonitor.addMonitoringName(`Species ${i}`);
      }

      // 21번째는 실패
      const result = AutoMonitor.addMonitoringName('Species 21');
      expect(result).toBe(false);

      const config = AutoMonitor.getConfig();
      expect(config.names).toHaveLength(20);
    });

    it('중복된 학명은 추가되지 않아야 함', () => {
      AutoMonitor.addMonitoringName('Homo sapiens');
      const result = AutoMonitor.addMonitoringName('Homo sapiens');

      expect(result).toBe(false);

      const config = AutoMonitor.getConfig();
      expect(config.names).toHaveLength(1);
    });
  });

  describe('알림 시스템', () => {
    it('알림 권한을 요청할 수 있어야 함', async () => {
      // permission을 'default'로 설정하여 requestPermission이 호출되도록 함
      Object.defineProperty(global.Notification, 'permission', {
        value: 'default',
        writable: true,
        configurable: true,
      });

      const hasPermission = await DesktopNotifications.requestPermission();

      expect(hasPermission).toBe(true);
      expect(global.Notification.requestPermission).toHaveBeenCalled();
    });

    it('알림을 표시할 수 있어야 함', async () => {
      // Notification 생성자 모킹
      const mockNotification = {
        onclick: null,
        close: jest.fn(),
      };
      const mockNotificationConstructor = jest.fn(() => mockNotification) as unknown as typeof Notification;
      Object.defineProperty(mockNotificationConstructor, 'permission', {
        value: 'granted',
        writable: true,
      });
      global.Notification = mockNotificationConstructor;

      const notification = await DesktopNotifications.show({
        title: '테스트 알림',
        body: '테스트 메시지',
      });

      expect(notification).toBeDefined();
      expect(global.Notification).toHaveBeenCalledWith(
        '테스트 알림',
        expect.objectContaining({
          body: '테스트 메시지',
          icon: '/favicon.ico',
        })
      );
    });

    it('알림 클릭 시 콜백 함수가 실행되어야 함', async () => {
      const mockClose = jest.fn();
      const mockNotification = {
        onclick: null as ((this: Notification, ev: Event) => unknown) | null,
        close: mockClose,
      };
      const mockNotificationConstructor = jest.fn(() => mockNotification) as unknown as typeof Notification;
      Object.defineProperty(mockNotificationConstructor, 'permission', {
        value: 'granted',
        writable: true,
      });
      global.Notification = mockNotificationConstructor;

      const onClick = jest.fn();

      await DesktopNotifications.show({
        title: '테스트',
        body: '테스트',
        onClick,
      });

      // onclick 핸들러 실행
      if (mockNotification.onclick) {
        mockNotification.onclick.call(mockNotification as unknown as Notification, new Event('click'));
      }

      expect(onClick).toHaveBeenCalled();
      expect(mockClose).toHaveBeenCalled();
    });
  });

  describe('자동 검증 실행', () => {
    it('모니터링이 비활성화되어 있으면 실행하지 않아야 함', () => {
      const config = AutoMonitor.getConfig();
      config.enabled = false;
      config.names = ['Homo sapiens'];
      AutoMonitor.saveConfig(config);

      const shouldCheck = AutoMonitor.shouldCheck();

      expect(shouldCheck).toBe(false);
    });

    it('학명이 없으면 실행하지 않아야 함', () => {
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.names = [];
      AutoMonitor.saveConfig(config);

      const shouldCheck = AutoMonitor.shouldCheck();

      expect(shouldCheck).toBe(false);
    });

    it('마지막 체크로부터 설정한 간격이 지나면 실행해야 함', () => {
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.names = ['Homo sapiens'];
      config.interval = 60; // 1시간
      config.lastCheck = Date.now() - 2 * 60 * 60 * 1000; // 2시간 전
      AutoMonitor.saveConfig(config);

      const shouldCheck = AutoMonitor.shouldCheck();

      expect(shouldCheck).toBe(true);
    });

    it('마지막 체크로부터 설정한 간격이 지나지 않으면 실행하지 않아야 함', () => {
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.names = ['Homo sapiens'];
      config.interval = 60; // 1시간
      config.lastCheck = Date.now() - 30 * 60 * 1000; // 30분 전
      AutoMonitor.saveConfig(config);

      const shouldCheck = AutoMonitor.shouldCheck();

      expect(shouldCheck).toBe(false);
    });
  });

  describe('변경사항 감지', () => {
    it('학명 상태가 변경되면 감지해야 함', () => {
      const oldResults = [
        {
          scientificName: 'Homo sapiens',
          timestamp: Date.now(),
          database: 'col',
          result: {
            original: 'Homo sapiens',
            scientificName: 'Homo sapiens',
            isValid: true,
            status: 'accepted',
            acceptedName: 'Homo sapiens',
            authority: { name: 'Linnaeus, 1758' },
            database: 'col',
          },
        },
      ];

      const newResults = [
        {
          scientificName: 'Homo sapiens',
          timestamp: Date.now(),
          database: 'col',
          result: {
            original: 'Homo sapiens',
            scientificName: 'Homo sapiens',
            isValid: false, // ❗ 변경됨
            status: 'synonym',
            acceptedName: 'Homo neanderthalensis',
            authority: { name: 'Linnaeus, 1758' },
            database: 'col',
          },
        },
      ];

      const changes = AutoMonitor.detectChanges(oldResults, newResults);

      expect(changes).toHaveLength(3); // isValid, status, acceptedName 변경
      expect(changes.some(c => c.field === 'isValid')).toBe(true);
      expect(changes.some(c => c.field === 'status')).toBe(true);
      expect(changes.some(c => c.field === 'acceptedName')).toBe(true);
    });

    it('변경사항이 없으면 빈 배열을 반환해야 함', () => {
      const oldResults = [
        {
          scientificName: 'Homo sapiens',
          timestamp: Date.now(),
          database: 'col',
          result: {
            original: 'Homo sapiens',
            scientificName: 'Homo sapiens',
            isValid: true,
            status: 'accepted',
            acceptedName: 'Homo sapiens',
            authority: { name: 'Linnaeus, 1758' },
            database: 'col',
          },
        },
      ];

      const newResults = [
        {
          scientificName: 'Homo sapiens',
          timestamp: Date.now(),
          database: 'col',
          result: {
            original: 'Homo sapiens',
            scientificName: 'Homo sapiens',
            isValid: true,
            status: 'accepted',
            acceptedName: 'Homo sapiens',
            authority: { name: 'Linnaeus, 1758' },
            database: 'col',
          },
        },
      ];

      const changes = AutoMonitor.detectChanges(oldResults, newResults);

      expect(changes).toHaveLength(0);
    });
  });

  describe('개별 학명별 설정', () => {
    it('개별 학명의 주기를 변경할 수 있어야 함', () => {
      AutoMonitor.addMonitoringName('Homo sapiens', 60);
      AutoMonitor.updateNameInterval('Homo sapiens', 180); // 3시간으로 변경

      const interval = AutoMonitor.getNameInterval('Homo sapiens');

      expect(interval).toBe(180);
    });

    it('개별 학명의 DB 목록을 변경할 수 있어야 함', () => {
      AutoMonitor.addMonitoringName('Homo sapiens');
      AutoMonitor.updateNameDatabases('Homo sapiens', ['worms']); // WoRMS만

      const databases = AutoMonitor.getNameDatabases('Homo sapiens');

      expect(databases).toEqual(['worms']);
    });

    it('학명을 제거하면 개별 설정도 제거되어야 함', () => {
      AutoMonitor.addMonitoringName('Homo sapiens', 180);
      AutoMonitor.removeMonitoringName('Homo sapiens');

      const config = AutoMonitor.getConfig();

      expect(config.names).not.toContain('Homo sapiens');
      expect(config.nameConfigs?.some(nc => nc.name === 'Homo sapiens')).toBe(false);
    });
  });

  describe('localStorage 영속성', () => {
    it('설정이 localStorage에 저장되어야 함', () => {
      const config = AutoMonitor.getConfig();
      config.enabled = true;
      config.interval = 180;
      AutoMonitor.saveConfig(config);

      const stored = localStorage.getItem('desktop-auto-monitor-config');
      expect(stored).toBeDefined();

      const parsed = JSON.parse(stored!);
      expect(parsed.enabled).toBe(true);
      expect(parsed.interval).toBe(180);
    });

    it('변경사항이 localStorage에 저장되어야 함', () => {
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

      AutoMonitor.saveChanges(changes);

      const stored = localStorage.getItem('desktop-auto-monitor-changes');
      expect(stored).toBeDefined();

      const parsed = JSON.parse(stored!);
      expect(parsed).toHaveLength(1);
      expect(parsed[0].scientificName).toBe('Homo sapiens');
    });

    it('변경사항을 읽음 처리할 수 있어야 함', () => {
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

      AutoMonitor.saveChanges(changes);
      AutoMonitor.markChangesAsRead();

      const unread = AutoMonitor.getUnreadChanges();
      expect(unread).toHaveLength(0);
    });
  });
});
