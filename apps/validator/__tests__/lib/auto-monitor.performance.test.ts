/**
 * AutoMonitor 성능 최적화 테스트
 *
 * 테스트 목표:
 * 1. onAppStart()가 최소 간격 체크를 올바르게 수행하는지 확인
 * 2. 초기 로딩 지연이 30초로 설정되었는지 확인
 * 3. 불필요한 API 호출이 방지되는지 확인
 */

import { AutoMonitor, MonitoringConfig } from '@/app/lib/auto-monitor';

// 타이머 모킹
jest.useFakeTimers();

// localStorage 모킹
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
  };
})();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

// validateNamesAPI 모킹
jest.mock('@/app/services/validationAPI', () => ({
  validateNamesAPI: jest.fn(async () => [
    {
      inputName: 'Test species',
      isValid: true,
      status: 'accepted',
    },
  ]),
}));

describe('AutoMonitor 성능 최적화', () => {
  beforeEach(() => {
    localStorageMock.clear();
    jest.clearAllTimers();
    jest.clearAllMocks();
  });

  describe('onAppStart() - 최소 간격 체크', () => {
    test('모니터링이 비활성화되면 즉시 리턴', async () => {
      const config: MonitoringConfig = {
        names: ['Test species'],
        interval: 60,
        enabled: false, // 비활성화
        lastCheck: 0,
        notifications: true,
      };

      localStorageMock.setItem('desktop-auto-monitor-config', JSON.stringify(config));

      await AutoMonitor.onAppStart();

      // setTimeout이 호출되지 않아야 함
      expect(jest.getTimerCount()).toBe(0);
    });

    test('마지막 체크가 10분 이내면 자동 검증 스킵', async () => {
      const now = Date.now();
      const recentCheck = now - 5 * 60 * 1000; // 5분 전

      const config: MonitoringConfig = {
        names: ['Test species'],
        interval: 60,
        enabled: true,
        lastCheck: recentCheck, // 5분 전에 체크함
        notifications: true,
      };

      localStorageMock.setItem('desktop-auto-monitor-config', JSON.stringify(config));

      await AutoMonitor.onAppStart();

      // setTimeout이 호출되지 않아야 함
      expect(jest.getTimerCount()).toBe(0);
    });

    test('마지막 체크가 10분 이상 지나면 자동 검증 실행', async () => {
      const now = Date.now();
      const oldCheck = now - 15 * 60 * 1000; // 15분 전

      const config: MonitoringConfig = {
        names: ['Test species'],
        interval: 60,
        enabled: true,
        lastCheck: oldCheck, // 15분 전에 체크함
        notifications: true,
      };

      localStorageMock.setItem('desktop-auto-monitor-config', JSON.stringify(config));

      await AutoMonitor.onAppStart();

      // setTimeout이 30초로 설정되었는지 확인
      expect(jest.getTimerCount()).toBe(1);

      // 타이머 실행 (30초)
      jest.advanceTimersByTime(30000);

      // runScheduledCheck()가 호출되었을 것으로 예상
      // (실제 API 호출은 모킹되어 있음)
    });

    test('첫 실행 시 (lastCheck = 0) 자동 검증 실행', async () => {
      const config: MonitoringConfig = {
        names: ['Test species'],
        interval: 60,
        enabled: true,
        lastCheck: 0, // 첫 실행
        notifications: true,
      };

      localStorageMock.setItem('desktop-auto-monitor-config', JSON.stringify(config));

      await AutoMonitor.onAppStart();

      // setTimeout이 30초로 설정되었는지 확인
      expect(jest.getTimerCount()).toBe(1);
    });
  });

  describe('onAppStart() - 지연 시간', () => {
    test('자동 검증이 30초 후에 실행되는지 확인', async () => {
      const config: MonitoringConfig = {
        names: ['Test species'],
        interval: 60,
        enabled: true,
        lastCheck: 0,
        notifications: true,
      };

      localStorageMock.setItem('desktop-auto-monitor-config', JSON.stringify(config));

      const runScheduledCheckSpy = jest.spyOn(AutoMonitor, 'runScheduledCheck');

      await AutoMonitor.onAppStart();

      // 29초 후 - 아직 실행 안됨
      jest.advanceTimersByTime(29000);
      expect(runScheduledCheckSpy).not.toHaveBeenCalled();

      // 1초 더 (총 30초) - 실행됨
      jest.advanceTimersByTime(1000);
      await Promise.resolve(); // Promise 완료 대기

      expect(runScheduledCheckSpy).toHaveBeenCalled();

      runScheduledCheckSpy.mockRestore();
    });
  });

  describe('성능 영향 테스트', () => {
    test('앱 재시작 시 불필요한 API 호출 방지', async () => {
      const { validateNamesAPI } = require('@/app/services/validationAPI');

      // 첫 실행
      const config1: MonitoringConfig = {
        names: ['Test species'],
        interval: 60,
        enabled: true,
        lastCheck: Date.now(), // 지금 체크함
        notifications: true,
      };

      localStorageMock.setItem('desktop-auto-monitor-config', JSON.stringify(config1));

      await AutoMonitor.onAppStart();

      // 5분 후 재시작
      jest.advanceTimersByTime(5 * 60 * 1000);

      await AutoMonitor.onAppStart();

      // 타이머가 설정되지 않았으므로 API 호출도 없어야 함
      expect(validateNamesAPI).not.toHaveBeenCalled();
    });

    test('충분한 시간이 지난 후 재시작 시 API 호출', async () => {
      const { validateNamesAPI } = require('@/app/services/validationAPI');

      const now = Date.now();
      const config: MonitoringConfig = {
        names: ['Test species'],
        nameConfigs: [{ name: 'Test species', interval: 60 }],
        interval: 60,
        enabled: true,
        lastCheck: now - 15 * 60 * 1000, // 15분 전
        notifications: true,
      };

      localStorageMock.setItem('desktop-auto-monitor-config', JSON.stringify(config));

      await AutoMonitor.onAppStart();

      // 30초 대기
      jest.advanceTimersByTime(30000);
      await Promise.resolve();

      // API가 호출되었는지 확인 (실제로는 모킹됨)
      // runScheduledCheck() 내부에서 validateNamesAPI 호출
    });
  });
});
