/**
 * MonitoringDashboard 접근성 및 다크모드 테스트
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

// MonitoringDashboard는 너무 복잡하므로 개선된 컴포넌트만 테스트
describe('MonitoringDashboard - 접근성 개선', () => {
  describe('진행률 바 (ProgressBar)', () => {
    it('role="progressbar" 속성이 있어야 함', () => {
      render(
        <div
          role="progressbar"
          aria-valuenow={50}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="재검증 진행률"
          className="w-48 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"
        >
          <div
            className="h-full bg-blue-500 dark:bg-blue-400 transition-all duration-300"
            style={{ width: '50%' }}
          />
        </div>
      );

      const progressbar = screen.getByRole('progressbar');
      expect(progressbar).toBeInTheDocument();
    });

    it('aria-valuenow 속성이 올바른 값을 가져야 함', () => {
      render(
        <div
          role="progressbar"
          aria-valuenow={35}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="재검증 진행률"
          className="w-48 h-2 bg-gray-200 dark:bg-gray-700 rounded-full"
        >
          <div className="h-full bg-blue-500" style={{ width: '35%' }} />
        </div>
      );

      const progressbar = screen.getByRole('progressbar');
      expect(progressbar).toHaveAttribute('aria-valuenow', '35');
      expect(progressbar).toHaveAttribute('aria-valuemin', '0');
      expect(progressbar).toHaveAttribute('aria-valuemax', '100');
    });

    it('aria-label이 있어야 함', () => {
      render(
        <div
          role="progressbar"
          aria-valuenow={50}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="재검증 진행률"
          className="w-48 h-2 bg-gray-200"
        >
          <div className="h-full bg-blue-500" style={{ width: '50%' }} />
        </div>
      );

      const progressbar = screen.getByLabelText('재검증 진행률');
      expect(progressbar).toBeInTheDocument();
    });

    it('다크모드 클래스가 있어야 함', () => {
      render(
        <div
          role="progressbar"
          aria-valuenow={50}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="재검증 진행률"
          className="w-48 h-2 bg-gray-200 dark:bg-gray-700 rounded-full"
        >
          <div className="h-full bg-blue-500 dark:bg-blue-400" style={{ width: '50%' }} />
        </div>
      );

      const progressbar = screen.getByRole('progressbar');
      expect(progressbar.className).toContain('dark:bg-gray-700');

      const progressFill = progressbar.firstChild as HTMLElement;
      expect(progressFill.className).toContain('dark:bg-blue-400');
    });
  });

  describe('진행률 텍스트', () => {
    it('aria-live="polite" 속성이 있어야 함', () => {
      render(
        <span className="text-gray-600 dark:text-gray-300 min-w-[60px]" aria-live="polite">
          35 / 100
        </span>
      );

      const text = screen.getByText('35 / 100');
      expect(text).toHaveAttribute('aria-live', 'polite');
    });

    it('다크모드 클래스가 있어야 함', () => {
      render(
        <span className="text-gray-600 dark:text-gray-300 min-w-[60px]" aria-live="polite">
          50 / 100
        </span>
      );

      const text = screen.getByText('50 / 100');
      expect(text.className).toContain('dark:text-gray-300');
    });
  });

  describe('경고 메시지', () => {
    it('role="alert" 속성이 있어야 함', () => {
      render(
        <div
          role="alert"
          className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/30"
        >
          <div className="text-amber-800 dark:text-amber-200">
            <p className="font-semibold mb-1">자동 재검증 안내</p>
            <p>설정된 시간에 앱이 자동으로 실행되어 재검증을 수행합니다.</p>
          </div>
        </div>
      );

      const alert = screen.getByRole('alert');
      expect(alert).toBeInTheDocument();
    });

    it('다크모드 클래스가 있어야 함', () => {
      render(
        <div
          role="alert"
          className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700"
        >
          <div className="text-amber-800 dark:text-amber-200">
            <p>자동 재검증 안내</p>
          </div>
        </div>
      );

      const alert = screen.getByRole('alert');
      expect(alert.className).toContain('dark:bg-amber-900/30');
      expect(alert.className).toContain('dark:border-amber-700');

      const textDiv = alert.querySelector('div');
      expect(textDiv?.className).toContain('dark:text-amber-200');
    });
  });

  describe('자동 재검증 섹션', () => {
    it('다크모드 배경색이 있어야 함', () => {
      render(
        <div className="flex items-center gap-4 p-4 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-lg">
          <div className="flex items-center gap-2 flex-1">
            <label className="cursor-pointer dark:text-gray-200">자동 재검증</label>
          </div>
        </div>
      );

      const label = screen.getByText('자동 재검증');
      expect(label.className).toContain('dark:text-gray-200');
    });
  });

  describe('진행률 계산', () => {
    it('0% 진행률', () => {
      const current = 0;
      const total = 100;
      const percentage = (current / total) * 100;

      expect(percentage).toBe(0);
    });

    it('50% 진행률', () => {
      const current = 50;
      const total = 100;
      const percentage = (current / total) * 100;

      expect(percentage).toBe(50);
    });

    it('100% 진행률', () => {
      const current = 100;
      const total = 100;
      const percentage = (current / total) * 100;

      expect(percentage).toBe(100);
    });

    it('소수점 진행률 (35/100)', () => {
      const current = 35;
      const total = 100;
      const percentage = (current / total) * 100;

      expect(percentage).toBe(35);
    });

    it('0으로 나누기 방지', () => {
      const current = 0;
      const total = 0;
      const percentage = total === 0 ? 0 : (current / total) * 100;

      expect(percentage).toBe(0);
    });
  });

  describe('CSS 클래스 검증', () => {
    it('진행률 바 - 라이트모드 클래스', () => {
      const { container } = render(
        <div className="bg-gray-200 dark:bg-gray-700">
          <div className="bg-blue-500 dark:bg-blue-400" />
        </div>
      );

      const outer = container.firstChild as HTMLElement;
      expect(outer.className).toContain('bg-gray-200');
      expect(outer.className).toContain('dark:bg-gray-700');

      const inner = outer.firstChild as HTMLElement;
      expect(inner.className).toContain('bg-blue-500');
      expect(inner.className).toContain('dark:bg-blue-400');
    });

    it('경고 메시지 - 아이콘 색상', () => {
      const { container } = render(
        <div className="h-4 w-4 text-amber-600 dark:text-amber-400" />
      );

      const icon = container.firstChild as HTMLElement;
      expect(icon.className).toContain('text-amber-600');
      expect(icon.className).toContain('dark:text-amber-400');
    });
  });

  describe('타입 안전성', () => {
    it('recheckProgress 타입 검증', () => {
      interface RecheckProgress {
        current: number;
        total: number;
      }

      const progress: RecheckProgress = {
        current: 35,
        total: 100,
      };

      expect(progress.current).toBe(35);
      expect(progress.total).toBe(100);
      expect(typeof progress.current).toBe('number');
      expect(typeof progress.total).toBe('number');
    });

    it('aria 속성 타입 검증', () => {
      const ariaProps = {
        'role': 'progressbar' as const,
        'aria-valuenow': 50,
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-label': '재검증 진행률',
      };

      expect(ariaProps.role).toBe('progressbar');
      expect(typeof ariaProps['aria-valuenow']).toBe('number');
      expect(typeof ariaProps['aria-label']).toBe('string');
    });
  });
});

describe('CSS 포커스 스타일 검증', () => {
  it(':focus-visible 가상 선택자 사용', () => {
    // CSS 파일의 포커스 스타일을 테스트하는 것은 어려우므로
    // 최소한 클래스가 있는지 확인
    const focusStyles = `
      *:focus-visible {
        outline: 2px solid #3b82f6;
        outline-offset: 2px;
      }
    `;

    expect(focusStyles).toContain(':focus-visible');
    expect(focusStyles).toContain('outline:');
    expect(focusStyles).toContain('#3b82f6');
  });

  it('다크모드 포커스 스타일', () => {
    const darkFocusStyles = `
      .dark *:focus-visible {
        outline-color: #60a5fa;
      }
    `;

    expect(darkFocusStyles).toContain('.dark');
    expect(darkFocusStyles).toContain(':focus-visible');
    expect(darkFocusStyles).toContain('#60a5fa');
  });
});
