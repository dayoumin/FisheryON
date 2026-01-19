/**
 * DesktopLayout 설정 변경 통합 테스트
 *
 * 검증 항목:
 * 1. monitoring-config-changed 이벤트 발생 시 타이머 재생성
 * 2. 새로운 간격으로 setInterval 호출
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

jest.mock('@/app/lib/auto-monitor', () => ({
  AutoMonitor: {
    onAppStart: jest.fn(),
    getConfig: jest.fn(),
    shouldCheck: jest.fn(),
    runScheduledCheck: jest.fn(),
  },
}));

describe('DesktopLayout - 설정 변경 반영', () => {
  let setIntervalSpy: jest.SpyInstance;
  let clearIntervalSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();

    setIntervalSpy = jest.spyOn(global, 'setInterval');
    clearIntervalSpy = jest.spyOn(global, 'clearInterval');

    // 초기 설정: 60분
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false,
      notifications: true,
      interval: 60,
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    setIntervalSpy.mockRestore();
    clearIntervalSpy.mockRestore();
  });

  test('설정 변경 이벤트 발생 시 타이머 재생성', async () => {
    render(<DesktopLayout />);

    // 초기 setInterval 호출 (60분)
    expect(setIntervalSpy).toHaveBeenCalledWith(
      expect.any(Function),
      60 * 60 * 1000
    );

    const initialCallCount = setIntervalSpy.mock.calls.length;

    // 설정 변경 (간격 120분으로 변경)
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false,
      notifications: true,
      interval: 120, // 60분 → 120분
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });

    // 설정 변경 이벤트 발생 (ScheduleSettings의 저장 버튼 클릭 시뮬레이션)
    window.dispatchEvent(new CustomEvent('monitoring-config-changed'));

    // 타이머가 재생성되었는지 확인
    await waitFor(() => {
      // setInterval이 다시 호출됨 (새 간격으로)
      expect(setIntervalSpy.mock.calls.length).toBeGreaterThan(initialCallCount);
    });

    // 마지막 호출이 120분 간격으로 설정되었는지 확인
    const lastCall = setIntervalSpy.mock.calls[setIntervalSpy.mock.calls.length - 1];
    expect(lastCall[1]).toBe(120 * 60 * 1000);

    // 기존 타이머가 정리되었는지 확인
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  test('개별 학명 설정 변경 시 최소 간격 적용', async () => {
    render(<DesktopLayout />);

    // 초기: 전역 60분
    expect(setIntervalSpy).toHaveBeenCalledWith(
      expect.any(Function),
      60 * 60 * 1000
    );

    // 설정 변경: 개별 학명 설정 추가 (최소 45분)
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false,
      notifications: true,
      interval: 60, // 전역 기본값
      names: ['Test 1', 'Test 2'],
      nameConfigs: [
        { name: 'Test 1', interval: 45 }, // 45분 (최소)
        { name: 'Test 2', interval: 90 }, // 90분
      ],
      lastCheck: 0,
    });

    // 이벤트 발생
    window.dispatchEvent(new CustomEvent('monitoring-config-changed'));

    // 최소 간격(45분)으로 재설정되었는지 확인
    await waitFor(() => {
      const lastCall = setIntervalSpy.mock.calls[setIntervalSpy.mock.calls.length - 1];
      expect(lastCall[1]).toBe(45 * 60 * 1000);
    });
  });

  test('30분 미만 간격은 30분으로 제한', async () => {
    render(<DesktopLayout />);

    // 설정 변경: 10분 간격 (너무 짧음)
    (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
      enabled: false,
      notifications: true,
      interval: 10, // 10분
      names: ['Test species'],
      nameConfigs: [],
      lastCheck: 0,
    });

    // 이벤트 발생
    window.dispatchEvent(new CustomEvent('monitoring-config-changed'));

    // 최소값(30분)으로 제한되었는지 확인
    await waitFor(() => {
      const lastCall = setIntervalSpy.mock.calls[setIntervalSpy.mock.calls.length - 1];
      expect(lastCall[1]).toBe(30 * 60 * 1000);
    });
  });
});
