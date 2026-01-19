/**
 * AddToMonitoringButton - Database Selection Tests
 *
 * 모니터링 추가 시 데이터베이스 선택 기능 테스트
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import AddToMonitoringButton from '../AddToMonitoringButton';
import { MonitoringStorage } from '@/app/lib/monitoring-storage';
import type { ValidationResult } from '@/app/lib/types';

// Mock dependencies
jest.mock('@/app/lib/monitoring-storage');
jest.mock('@/app/hooks/useTagManager', () => ({
  useTagManager: () => ({
    tags: [],
    tagInput: '',
    setTagInput: jest.fn(),
    handleAddTag: jest.fn(),
    handleRemoveTag: jest.fn(),
    resetTags: jest.fn(),
  }),
}));
jest.mock('@/app/hooks/useToast', () => ({
  useToast: () => ({
    toasts: [],
    success: jest.fn(),
    error: jest.fn(),
    dismiss: jest.fn(),
  }),
}));
jest.mock('@/app/lib/monitoring-limits', () => ({
  canAddMonitoringItem: () => ({ canAdd: true, message: 'Test message' }),
}));

describe('AddToMonitoringButton - Database Selection', () => {
  const mockValidationResult: ValidationResult = {
    original: 'Homo sapiens',
    scientificName: 'Homo sapiens',
    isValid: true,
    status: '유효',
    acceptedName: 'Homo sapiens',
    rank: 'Species',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Database Selection Dropdown', () => {
    it('should display database selection dropdown', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      // 데이터베이스 선택 레이블 확인
      expect(screen.getByText('모니터링 데이터베이스')).toBeInTheDocument();

      // Select 컴포넌트 확인
      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      expect(selectTrigger).toBeInTheDocument();
    });

    it('should have WoRMS as default database', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      // WoRMS가 기본값으로 선택되어 있는지 확인
      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      expect(selectTrigger).toHaveTextContent('WoRMS (해양생물)');
    });

    it('should allow selecting CoL database', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      fireEvent.click(selectTrigger);

      // CoL 옵션 선택
      const colOption = await screen.findByText('CoL (전체생물)');
      fireEvent.click(colOption);

      // 선택이 반영되었는지 확인
      await waitFor(() => {
        expect(selectTrigger).toHaveTextContent('CoL (전체생물)');
      });
    });

    it('should allow selecting LPSN database', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Escherichia coli"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      fireEvent.click(selectTrigger);

      // LPSN 옵션 선택
      const lpsnOption = await screen.findByText('LPSN (원핵생물)');
      fireEvent.click(lpsnOption);

      // 선택이 반영되었는지 확인
      await waitFor(() => {
        expect(selectTrigger).toHaveTextContent('LPSN (원핵생물)');
      });
    });
  });

  describe('Database-specific Messages', () => {
    it('should show WoRMS automatic validation message', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          database="worms"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      expect(screen.getByText(/WoRMS는 실시간 API를 통해 자동 검증됩니다/)).toBeInTheDocument();
    });

    it('should show CoL automatic validation message', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          database="col"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      fireEvent.click(selectTrigger);

      const colOption = await screen.findByText('CoL (전체생물)');
      fireEvent.click(colOption);

      await waitFor(() => {
        expect(screen.getByText(/CoL은 실시간 API를 통해 자동 검증됩니다/)).toBeInTheDocument();
      });
    });

    it('should show LPSN manual validation message', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Escherichia coli"
          database="lpsn"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      fireEvent.click(selectTrigger);

      const lpsnOption = await screen.findByText('LPSN (원핵생물)');
      fireEvent.click(lpsnOption);

      await waitFor(() => {
        expect(screen.getByText(/LPSN은 수동 검증만 지원됩니다/)).toBeInTheDocument();
      });
    });
  });

  describe('Database Persistence', () => {
    it('should use selected database when adding to monitoring', async () => {
      const mockAdd = jest.fn().mockResolvedValue({
        id: 'test-id',
        scientificName: 'Homo sapiens',
        database: 'col',
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (MonitoringStorage.add as any) = mockAdd;

      render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      // CoL 선택
      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      fireEvent.click(selectTrigger);
      const colOption = await screen.findByText('CoL (전체생물)');
      fireEvent.click(colOption);

      // 추가 버튼 클릭
      const addButton = screen.getByRole('button', { name: /추가/ });
      fireEvent.click(addButton);

      await waitFor(() => {
        expect(mockAdd).toHaveBeenCalledWith(
          expect.objectContaining({
            scientificName: 'Homo sapiens',
            database: 'col',
          })
        );
      });
    });

    it('should reset database selection when dialog reopens', async () => {
      const { rerender } = render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          database="worms"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      // CoL 선택
      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      fireEvent.click(selectTrigger);
      const colOption = await screen.findByText('CoL (전체생물)');
      fireEvent.click(colOption);

      // 다이얼로그 닫기
      rerender(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          database="worms"
          validationResult={mockValidationResult}
          open={false}
        />
      );

      // 다이얼로그 다시 열기
      rerender(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          database="worms"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      // WoRMS로 리셋되었는지 확인
      await waitFor(() => {
        const resetSelectTrigger = screen.getByRole('combobox', { name: /database/i });
        expect(resetSelectTrigger).toHaveTextContent('WoRMS (해양생물)');
      });
    });
  });

  describe('Props-based Database Selection', () => {
    it('should initialize with database from props', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          database="col"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      expect(selectTrigger).toHaveTextContent('CoL (전체생물)');
    });

    it('should default to worms when no database prop provided', async () => {
      render(
        <AddToMonitoringButton
          scientificName="Homo sapiens"
          validationResult={mockValidationResult}
          open={true}
        />
      );

      const selectTrigger = screen.getByRole('combobox', { name: /database/i });
      expect(selectTrigger).toHaveTextContent('WoRMS (해양생물)');
    });
  });
});
