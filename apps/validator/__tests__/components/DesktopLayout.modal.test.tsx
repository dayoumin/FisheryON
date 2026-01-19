/**
 * DesktopLayout 모달 UI 테스트
 *
 * 테스트 항목:
 * 1. 도움말 버튼 클릭 시 모달 열림
 * 2. X 버튼 클릭 시 모달 닫힘
 * 3. 백그라운드 클릭 시 모달 닫힘
 * 4. 모달 내부 클릭 시 닫히지 않음
 * 5. Escape 키로 모달 닫기 (개선 후)
 * 6. 스크롤 동작 테스트
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DesktopLayout from '@/app/components/desktop/DesktopLayout';

// Mock dependencies
jest.mock('@/app/components/desktop/DesktopSidebar', () => ({
  __esModule: true,
  default: ({ onViewChange }: { onViewChange: (view: string) => void }) => (
    <div data-testid="sidebar">Sidebar</div>
  ),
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
  },
}));

describe('DesktopLayout - 도움말 모달', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('도움말 버튼 클릭 시 모달 열림', async () => {
    render(<DesktopLayout />);

    // 도움말 버튼 찾기
    const helpButton = screen.getByTitle('도움말');
    expect(helpButton).toBeInTheDocument();

    // 모달 초기 상태 확인 (닫혀있음)
    expect(screen.queryByText('사용자 가이드')).not.toBeInTheDocument();

    // 도움말 버튼 클릭
    fireEvent.click(helpButton);

    // 모달 열림 확인
    await waitFor(() => {
      expect(screen.getByText('사용자 가이드')).toBeInTheDocument();
      expect(screen.getByTestId('user-guide-content')).toBeInTheDocument();
    });
  });

  test('X 버튼 클릭 시 모달 닫힘', async () => {
    render(<DesktopLayout />);

    // 모달 열기
    const helpButton = screen.getByTitle('도움말');
    fireEvent.click(helpButton);

    await waitFor(() => {
      expect(screen.getByText('사용자 가이드')).toBeInTheDocument();
    });

    // X 버튼 찾기
    const closeButton = screen.getByLabelText('도움말 닫기');
    expect(closeButton).toBeInTheDocument();

    // X 버튼 클릭
    fireEvent.click(closeButton);

    // 모달 닫힘 확인
    await waitFor(() => {
      expect(screen.queryByText('사용자 가이드')).not.toBeInTheDocument();
    });
  });

  test('백그라운드 클릭 시 모달 닫힘', async () => {
    render(<DesktopLayout />);

    // 모달 열기
    const helpButton = screen.getByTitle('도움말');
    fireEvent.click(helpButton);

    await waitFor(() => {
      expect(screen.getByText('사용자 가이드')).toBeInTheDocument();
    });

    // 백그라운드 오버레이 찾기
    const overlay = screen.getByText('사용자 가이드').closest('.fixed.inset-0');
    expect(overlay).toBeInTheDocument();

    // 백그라운드 클릭 (직접 클릭)
    fireEvent.click(overlay!);

    // 모달 닫힘 확인
    await waitFor(() => {
      expect(screen.queryByText('사용자 가이드')).not.toBeInTheDocument();
    });
  });

  test('모달 내부 클릭 시 닫히지 않음', async () => {
    render(<DesktopLayout />);

    // 모달 열기
    const helpButton = screen.getByTitle('도움말');
    fireEvent.click(helpButton);

    await waitFor(() => {
      expect(screen.getByText('사용자 가이드')).toBeInTheDocument();
    });

    // 모달 내부 컨텐츠 클릭
    const modalContent = screen.getByTestId('user-guide-content');
    fireEvent.click(modalContent);

    // 모달이 여전히 열려있는지 확인
    expect(screen.getByText('사용자 가이드')).toBeInTheDocument();
  });

  test('모달 헤더 클릭 시 닫히지 않음', async () => {
    render(<DesktopLayout />);

    // 모달 열기
    const helpButton = screen.getByTitle('도움말');
    fireEvent.click(helpButton);

    await waitFor(() => {
      expect(screen.getByText('사용자 가이드')).toBeInTheDocument();
    });

    // 모달 헤더 클릭
    const modalHeader = screen.getByText('사용자 가이드');
    fireEvent.click(modalHeader);

    // 모달이 여전히 열려있는지 확인
    expect(screen.getByText('사용자 가이드')).toBeInTheDocument();
  });

  test('Escape 키로 모달 닫기', async () => {
    const user = userEvent.setup();
    render(<DesktopLayout />);

    // 모달 열기
    const helpButton = screen.getByTitle('도움말');
    await user.click(helpButton);

    await waitFor(() => {
      expect(screen.getByText('사용자 가이드')).toBeInTheDocument();
    });

    // Escape 키 입력
    await user.keyboard('{Escape}');

    // 모달 닫힘 확인
    await waitFor(() => {
      expect(screen.queryByText('사용자 가이드')).not.toBeInTheDocument();
    });
  });

  test.skip('스크롤 동작 테스트 (긴 콘텐츠)', async () => {
    // TODO: 긴 콘텐츠에서 스크롤바 표시 및 동작 확인
    // overflow-y-auto가 정상 작동하는지 확인
  });
});
