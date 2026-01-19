/**
 * WebHeader 컴포넌트 테스트
 *
 * 테스트 범위:
 * 1. 기본 렌더링
 * 2. 설정 드롭다운 동작
 * 3. 도움말 버튼 클릭
 */

import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import WebHeader from '@/app/components/validator/WebHeader';
import { SettingsProvider } from '../../app/hooks/useSettings';

// Mock 설정
const mockOnShowUserGuide = jest.fn();
const mockOnThemeChange = jest.fn();

const renderWithSettings = (props = {}) => {
  return render(
    <SettingsProvider>
      <WebHeader
        onShowUserGuide={mockOnShowUserGuide}
        onThemeChange={mockOnThemeChange}
        theme="auto"
        {...props}
      />
    </SettingsProvider>
  );
};

describe('WebHeader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('기본 렌더링', () => {
    it('헤더 제목이 표시되어야 함', () => {
      renderWithSettings();
      expect(screen.getByText('학명 검증 도우미')).toBeInTheDocument();
    });

    it('설정 버튼이 표시되어야 함', () => {
      renderWithSettings();
      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThanOrEqual(2); // 설정 + 도움말
    });

    it('도움말 버튼이 표시되어야 함', () => {
      renderWithSettings();
      const helpButton = screen.getByText('도움말');
      expect(helpButton).toBeInTheDocument();
    });
  });

  describe('도움말 버튼', () => {
    it('도움말 버튼 클릭 시 onShowUserGuide가 호출되어야 함', () => {
      renderWithSettings();

      const helpButton = screen.getByText('도움말');
      fireEvent.click(helpButton);

      expect(mockOnShowUserGuide).toHaveBeenCalledTimes(1);
    });
  });

  describe('Props 기본값', () => {
    it('컴포넌트가 정상적으로 렌더링되어야 함', () => {
      renderWithSettings();

      expect(screen.getByText('학명 검증 도우미')).toBeInTheDocument();
      expect(screen.getByText('도움말')).toBeInTheDocument();
    });
  });
});
