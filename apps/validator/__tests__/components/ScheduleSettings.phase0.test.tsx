/**
 * ScheduleSettings Phase 0 수정사항 테스트
 *
 * 테스트 대상:
 * 1. shadcn/ui Switch 컴포넌트 사용
 * 2. shadcn/ui Button 컴포넌트 사용
 * 3. 색상 토큰 사용 (회색 계열)
 * 4. shadow-lg 사용
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ScheduleSettings from '@/app/components/desktop/ScheduleSettings';
import { AutoMonitor } from '@/app/lib/auto-monitor';

// AutoMonitor 모킹
jest.mock('@/app/lib/auto-monitor', () => ({
  AutoMonitor: {
    getConfig: jest.fn(() => ({
      enabled: false,
      interval: 60,
      notifications: true,
      names: [],
      lastCheck: 0,
      nameConfigs: [],
    })),
    saveConfig: jest.fn(),
  },
}));

describe('ScheduleSettings - Phase 0 디자인 일관성', () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. shadcn/ui Switch 컴포넌트', () => {
    it('자동 모니터링 스위치가 렌더링되어야 함', () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      // Switch는 button role을 가지고 있음 (shadcn/ui)
      const switches = screen.getAllByRole('switch');

      expect(switches).toHaveLength(2); // 모니터링, 알림 2개
    });

    it('자동 모니터링 스위치를 토글할 수 있어야 함', async () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      const enabledSwitch = screen.getAllByRole('switch')[0];

      // 초기 상태: disabled (false)
      expect(enabledSwitch).toHaveAttribute('aria-checked', 'false');

      // 클릭하여 토글
      fireEvent.click(enabledSwitch);

      // 상태 변경 확인
      await waitFor(() => {
        expect(enabledSwitch).toHaveAttribute('aria-checked', 'true');
      });
    });

    it('알림 스위치가 모니터링 비활성화 시 disabled 되어야 함', () => {
      (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
        enabled: false,
        interval: 60,
        notifications: true,
        names: [],
        lastCheck: 0,
        nameConfigs: [],
      });

      render(<ScheduleSettings onClose={mockOnClose} />);

      const notificationSwitch = screen.getAllByRole('switch')[1];

      // 알림 스위치는 disabled 상태여야 함
      expect(notificationSwitch).toBeDisabled();
    });

    it('알림 스위치가 모니터링 활성화 시 enabled 되어야 함', () => {
      (AutoMonitor.getConfig as jest.Mock).mockReturnValue({
        enabled: true,
        interval: 60,
        notifications: true,
        names: [],
        lastCheck: 0,
        nameConfigs: [],
      });

      render(<ScheduleSettings onClose={mockOnClose} />);

      const notificationSwitch = screen.getAllByRole('switch')[1];

      // 알림 스위치는 enabled 상태여야 함
      expect(notificationSwitch).not.toBeDisabled();
    });
  });

  describe('2. shadcn/ui Button 컴포넌트', () => {
    it('취소 버튼이 렌더링되어야 함', () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      const cancelButton = screen.getByRole('button', { name: /취소/i });

      expect(cancelButton).toBeInTheDocument();
    });

    it('저장 버튼이 렌더링되어야 함', () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      const saveButton = screen.getByRole('button', { name: /저장/i });

      expect(saveButton).toBeInTheDocument();
    });

    it('변경사항이 없을 때 저장 버튼이 disabled 되어야 함', () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      const saveButton = screen.getByRole('button', { name: /저장/i });

      expect(saveButton).toBeDisabled();
    });

    it('변경사항이 있을 때 저장 버튼이 enabled 되어야 함', async () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      // 모니터링 스위치 토글 (변경사항 발생)
      const enabledSwitch = screen.getAllByRole('switch')[0];
      fireEvent.click(enabledSwitch);

      const saveButton = screen.getByRole('button', { name: /저장/i });

      await waitFor(() => {
        expect(saveButton).not.toBeDisabled();
      });
    });

    it('취소 버튼 클릭 시 onClose가 호출되어야 함', () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      const cancelButton = screen.getByRole('button', { name: /취소/i });
      fireEvent.click(cancelButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('저장 버튼 클릭 시 설정이 저장되고 onClose가 호출되어야 함', async () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      // 변경사항 발생
      const enabledSwitch = screen.getAllByRole('switch')[0];
      fireEvent.click(enabledSwitch);

      // 저장 버튼 클릭
      const saveButton = screen.getByRole('button', { name: /저장/i });
      await waitFor(() => {
        fireEvent.click(saveButton);
      });

      expect(AutoMonitor.saveConfig).toHaveBeenCalled();
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('3. 색상 토큰 사용 (회색 계열)', () => {
    it('통계 카드가 회색 배경을 사용해야 함', () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      const statsCard = screen.getByText('현재 모니터링 상태').closest('div');

      // bg-gray-50 dark:bg-gray-700 사용 확인
      expect(statsCard).toHaveClass('bg-gray-50');
      expect(statsCard).toHaveClass('dark:bg-gray-700');

      // 파란색 사용 안 함
      expect(statsCard).not.toHaveClass('bg-blue-50');
      expect(statsCard).not.toHaveClass('dark:bg-blue-900/20');
    });

    it('통계 카드가 회색 테두리를 사용해야 함', () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      const statsCard = screen.getByText('현재 모니터링 상태').closest('div');

      // border-gray-200 dark:border-gray-600 사용 확인
      expect(statsCard).toHaveClass('border-gray-200');
      expect(statsCard).toHaveClass('dark:border-gray-600');

      // 파란색 테두리 사용 안 함
      expect(statsCard).not.toHaveClass('border-blue-200');
      expect(statsCard).not.toHaveClass('dark:border-blue-800');
    });

    it('통계 제목이 회색 텍스트를 사용해야 함', () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      const title = screen.getByText('현재 모니터링 상태');

      // text-gray-900 dark:text-gray-100 사용 확인
      expect(title).toHaveClass('text-gray-900');
      expect(title).toHaveClass('dark:text-gray-100');

      // 파란색 텍스트 사용 안 함
      expect(title).not.toHaveClass('text-blue-900');
      expect(title).not.toHaveClass('dark:text-blue-300');
    });
  });

  describe('4. Shadow 사용', () => {
    it('모달이 shadow-lg를 사용해야 함', () => {
      const { container } = render(<ScheduleSettings onClose={mockOnClose} />);

      const modal = container.querySelector('.shadow-lg');

      expect(modal).toBeInTheDocument();
    });

    it('모달이 shadow-2xl을 사용하지 않아야 함', () => {
      const { container } = render(<ScheduleSettings onClose={mockOnClose} />);

      const modal = container.querySelector('.shadow-2xl');

      expect(modal).not.toBeInTheDocument();
    });
  });

  describe('5. 기능 통합 테스트', () => {
    it('전체 워크플로우가 정상 작동해야 함', async () => {
      render(<ScheduleSettings onClose={mockOnClose} />);

      // 1. 초기 상태 확인
      const enabledSwitch = screen.getAllByRole('switch')[0];
      const saveButton = screen.getByRole('button', { name: /저장/i });

      expect(enabledSwitch).toHaveAttribute('aria-checked', 'false');
      expect(saveButton).toBeDisabled();

      // 2. 모니터링 활성화
      fireEvent.click(enabledSwitch);

      await waitFor(() => {
        expect(enabledSwitch).toHaveAttribute('aria-checked', 'true');
        expect(saveButton).not.toBeDisabled();
      });

      // 3. 주기 변경
      const intervalButton = screen.getByRole('button', { name: /3시간마다/i });
      fireEvent.click(intervalButton);

      // 4. 알림 활성화
      const notificationSwitch = screen.getAllByRole('switch')[1];
      expect(notificationSwitch).not.toBeDisabled();
      fireEvent.click(notificationSwitch);

      // 5. 저장
      fireEvent.click(saveButton);

      expect(AutoMonitor.saveConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          enabled: true,
          interval: 180,
          notifications: false, // 토글했으므로 false
        })
      );
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('변경사항 있을 때 취소 시 확인 다이얼로그가 표시되어야 함', async () => {
      // window.confirm 모킹
      const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);

      render(<ScheduleSettings onClose={mockOnClose} />);

      // 변경사항 발생
      const enabledSwitch = screen.getAllByRole('switch')[0];
      fireEvent.click(enabledSwitch);

      await waitFor(() => {
        expect(enabledSwitch).toHaveAttribute('aria-checked', 'true');
      });

      // 취소 버튼 클릭
      const cancelButton = screen.getByRole('button', { name: /취소/i });
      fireEvent.click(cancelButton);

      expect(confirmSpy).toHaveBeenCalledWith('변경사항을 저장하지 않고 닫으시겠습니까?');
      expect(mockOnClose).toHaveBeenCalledTimes(1);

      confirmSpy.mockRestore();
    });
  });
});
