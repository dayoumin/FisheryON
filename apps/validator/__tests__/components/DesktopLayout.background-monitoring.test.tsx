/**
 * DesktopLayout 백그라운드 모니터링 테스트
 *
 * 테스트 항목:
 * 1. 백그라운드 interval 설정 확인
 * 2. cleanup 함수 실행 확인
 * 3. 모니터링 활성화 시 자동 실행
 * 4. CustomEvent 발생 확인
 */

import { render, waitFor } from '@testing-library/react';
import DesktopLayout from '@/app/components/desktop/DesktopLayout';
import { AutoMonitor } from '@/app/lib/auto-monitor';

// Mock dependencies
jest.mock('@/app/components/desktop/DesktopSidebar', () => ({
  __esModule: true,
  default: () => <div data-testid="sidebar">Sidebar</div>,
}));

jest.mock('@/app/components/desktop/DesktopValidatorView', () => ({
  __esModule: true,
  default: () => <div data-testid="validator">Validator View</div>,
}));

jest.mock('@/app/components/validator/UserGuide', () => ({
  __esModule: true,
  default: () => <div data-testid="user-guide-content">User Guide Content</div>,
}));

// AutoMonitor mock
jest.mock('@/app/lib/auto-monitor', () => ({
  AutoMonitor: {
    onAppStart: jest.fn(),
    getConfig: jest.fn(),
    shouldCheck: jest.fn(),
    runScheduledCheck: jest.fn(),
  },
}));

describe('DesktopLayout - 백그라운드 모니터링', () => {
  let setIntervalSpy: jest.SpyInstance;
  let clearIntervalSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers(); // 각 테스트 전에 fake timers 설정

    // setInterval/clearInterval을 spy로 만들기
    setIntervalSpy = jest.spyOn(global, 'setInterval');
    clearIntervalSpy = jest.spyOn(global, 'clearInterval');

    // 기본 설정 (현재 구현에 맞게 모든 필드 포함)
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false,
      notifications: true,
      interval: 60, // 기본 60분
      names: ['Test species'], // 최소 1개 학명
      nameConfigs: [], // 개별 설정 없음
      lastCheck: 0,
    });
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers(); // 각 테스트 후 real timers로 복원
    setIntervalSpy.mockRestore();
    clearIntervalSpy.mockRestore();
  });

  test('앱 시작 시 초기 체크 타이머 설정', () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');

    render(<DesktopLayout />);

    // 30초 후 초기 체크를 위한 setTimeout 호출 확인
    expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 30000);

    setTimeoutSpy.mockRestore();
  });

  test('기본 간격(60분) 설정 확인', () => {
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false,
      notifications: true,
      interval: 60, // 60분
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });

    render(<DesktopLayout />);

    // setInterval이 60분(3600000ms)으로 설정되었는지 확인
    expect(setIntervalSpy).toHaveBeenCalledWith(
      expect.any(Function),
      60 * 60 * 1000
    );
  });

  test('언마운트 시 interval cleanup', () => {
    const { unmount } = render(<DesktopLayout />);

    unmount();

    // cleanup 함수에서 clearInterval 호출되었는지 확인
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  test('모니터링 비활성화 시 runScheduledCheck 호출 안됨', async () => {
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false, // 비활성화
      notifications: true,
      interval: 60,
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });

    render(<DesktopLayout />);

    // 60분 경과
    jest.advanceTimersByTime(60 * 60 * 1000);

    await waitFor(() => {
      expect(AutoMonitor.runScheduledCheck).not.toHaveBeenCalled();
    });
  });

  test('모니터링 활성화 + shouldCheck false 시 백그라운드 체크 실행 안됨', async () => {
    const now = Date.now();
    const mockConfig = {
      enabled: true, // 활성화
      notifications: true,
      interval: 60,
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: now - 20 * 60 * 1000, // 20분 전 (10분 이상 지남 → 초기 체크 실행됨)
    };

    // getConfig가 항상 같은 객체를 반환하도록 설정
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue(mockConfig);
    (AutoMonitor.shouldCheck as jest.Mock).mockReturnValue(false); // 체크 불필요
    (AutoMonitor.runScheduledCheck as jest.Mock).mockResolvedValue([]); // 초기 체크용

    render(<DesktopLayout />);

    // 30초 경과 (초기 체크 - shouldCheck 무관하게 실행됨)
    jest.advanceTimersByTime(30 * 1000);

    await waitFor(() => {
      expect(AutoMonitor.runScheduledCheck).toHaveBeenCalledTimes(1);
    });

    // 60분 경과 (백그라운드 체크 - shouldCheck false이므로 실행 안됨)
    jest.advanceTimersByTime(60 * 60 * 1000);

    await waitFor(() => {
      // 초기 체크 1회만 실행되고, 백그라운드 체크는 실행 안됨
      expect(AutoMonitor.runScheduledCheck).toHaveBeenCalledTimes(1);
    });
  });

  test('모니터링 활성화 + shouldCheck true 시 실행', async () => {
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: true,
      notifications: true,
      interval: 60,
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });
    (AutoMonitor.shouldCheck as jest.Mock).mockReturnValue(true);
    (AutoMonitor.runScheduledCheck as jest.Mock).mockResolvedValue([
      {
        scientificName: 'Test species',
        database: 'worms',
        field: 'status',
        oldValue: 'accepted',
        newValue: 'synonym',
        severity: 'warning',
        timestamp: Date.now(),
      },
    ]);

    render(<DesktopLayout />);

    // 60분 경과
    jest.advanceTimersByTime(60 * 60 * 1000);

    await waitFor(() => {
      expect(AutoMonitor.runScheduledCheck).toHaveBeenCalled();
    });
  });

  test('변경사항 감지 시 CustomEvent 발생', async () => {
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: true,
      notifications: true,
      interval: 60,
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });
    (AutoMonitor.shouldCheck as jest.Mock).mockReturnValue(true);
    (AutoMonitor.runScheduledCheck as jest.Mock).mockResolvedValue([
      { scientificName: 'Test 1' },
      { scientificName: 'Test 2' },
      { scientificName: 'Test 3' },
    ]);

    const eventListener = jest.fn();
    window.addEventListener('monitoring-changes', eventListener);

    render(<DesktopLayout />);

    // 60분 경과
    jest.advanceTimersByTime(60 * 60 * 1000);

    await waitFor(() => {
      expect(eventListener).toHaveBeenCalled();
      expect(eventListener.mock.calls[0][0].detail.count).toBe(3);
    });

    window.removeEventListener('monitoring-changes', eventListener);
  });

  test('알림 비활성화 시 CustomEvent는 발생 (배지 업데이트용)', async () => {
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: true,
      notifications: false, // 알림 비활성화
      interval: 60,
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });
    (AutoMonitor.shouldCheck as jest.Mock).mockReturnValue(true);
    (AutoMonitor.runScheduledCheck as jest.Mock).mockResolvedValue([
      { scientificName: 'Test 1' },
    ]);

    const eventListener = jest.fn();
    window.addEventListener('monitoring-changes', eventListener);

    render(<DesktopLayout />);

    // 60분 경과
    jest.advanceTimersByTime(60 * 60 * 1000);

    await waitFor(() => {
      expect(AutoMonitor.runScheduledCheck).toHaveBeenCalled();
      // 배지 업데이트를 위해 CustomEvent는 항상 발생
      expect(eventListener).toHaveBeenCalled();
    });

    window.removeEventListener('monitoring-changes', eventListener);
  });

  test('에러 발생 시 interval 계속 실행', async () => {
    const mockConfig = {
      enabled: true,
      notifications: true,
      interval: 60,
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    };

    (AutoMonitor.getConfig as jest.Mock).mockReturnValue(mockConfig);
    (AutoMonitor.shouldCheck as jest.Mock).mockReturnValue(true);
    (AutoMonitor.runScheduledCheck as jest.Mock)
      .mockRejectedValueOnce(new Error('Network error')) // 첫 호출 (30초 후 초기 체크)
      .mockResolvedValueOnce([]); // 두 번째 호출 (60분 후 백그라운드 체크)

    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

    render(<DesktopLayout />);

    // 30초 경과 (초기 체크 - 에러 발생)
    jest.advanceTimersByTime(30 * 1000);

    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '초기 모니터링 실패:',
        expect.any(Error)
      );
    });

    // 60분 경과 (백그라운드 체크 - 성공)
    jest.advanceTimersByTime(60 * 60 * 1000);

    await waitFor(() => {
      expect(AutoMonitor.runScheduledCheck).toHaveBeenCalledTimes(2);
    });

    consoleErrorSpy.mockRestore();
  });

  test('최소 간격 30분 제한 확인', () => {
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false,
      notifications: true,
      interval: 10, // 10분 설정 (최소 30분으로 제한됨)
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });

    render(<DesktopLayout />);

    // setInterval이 30분(1800000ms)으로 설정되었는지 확인
    expect(setIntervalSpy).toHaveBeenCalledWith(
      expect.any(Function),
      30 * 60 * 1000
    );
  });

  test('개별 학명 설정의 최소 간격 적용', () => {
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false,
      notifications: true,
      interval: 180, // 전역 기본값 180분
      names: ['Test 1', 'Test 2'],
      nameConfigs: [
        { name: 'Test 1', interval: 60 }, // 60분
        { name: 'Test 2', interval: 120 }, // 120분
      ],
      lastCheck: 0,
    });

    render(<DesktopLayout />);

    // 가장 짧은 간격인 60분으로 설정되었는지 확인
    expect(setIntervalSpy).toHaveBeenCalledWith(
      expect.any(Function),
      60 * 60 * 1000
    );
  });
});
