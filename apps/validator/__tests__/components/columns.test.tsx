/**
 * columns.tsx 테스트
 *
 * 테스트 범위:
 * 1. 학명 컬럼 헤더가 정렬 버튼 없이 텍스트만 표시
 * 2. createColumns 함수가 올바른 컬럼 구조 반환
 * 3. 학명 컬럼에 정렬 기능이 없음을 확인
 */

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { createColumns } from '@/app/components/validator/results/columns';
import { ColumnDef, HeaderContext } from '@tanstack/react-table';
import { ValidationResult } from '@/app/lib/types';

// 타입 가드 함수
function hasAccessorKey<T>(col: ColumnDef<T>): col is ColumnDef<T> & { accessorKey: string } {
  return 'accessorKey' in col && typeof col.accessorKey === 'string';
}

// Mock HeaderContext for testing - use proper ValidationResult type
type MockHeaderContext = HeaderContext<ValidationResult, unknown>;

describe('columns.tsx', () => {
  describe('createColumns 함수', () => {
    it('컬럼 배열을 반환해야 함', () => {
      const columns = createColumns('worms');
      expect(Array.isArray(columns)).toBe(true);
      expect(columns.length).toBeGreaterThan(0);
    });

    it('학명 컬럼이 존재해야 함', () => {
      const columns = createColumns('worms');
      const scientificNameColumn = columns.find(
        col => hasAccessorKey(col) && col.accessorKey === 'scientificName'
      );
      expect(scientificNameColumn).toBeDefined();
    });

    it('학명 컬럼 헤더가 함수여야 함', () => {
      const columns = createColumns('worms');
      const scientificNameColumn = columns.find(
        col => hasAccessorKey(col) && col.accessorKey === 'scientificName'
      );
      expect(typeof scientificNameColumn?.header).toBe('function');
    });

    it('학명 컬럼 헤더가 정렬 버튼 없이 "학명" 텍스트만 렌더링해야 함', () => {
      const columns = createColumns('worms');
      const scientificNameColumn = columns.find(
        col => hasAccessorKey(col) && col.accessorKey === 'scientificName'
      );

      if (typeof scientificNameColumn?.header === 'function') {
        const headerElement = scientificNameColumn.header({
          column: {} as MockHeaderContext['column']
        } as MockHeaderContext);
        const { container } = render(headerElement as React.ReactElement);

        // "학명" 텍스트가 있는지 확인
        expect(screen.getByText('학명')).toBeInTheDocument();

        // Button 컴포넌트가 없는지 확인
        const buttons = container.querySelectorAll('button');
        expect(buttons.length).toBe(0);

        // ArrowUpDown 아이콘이 없는지 확인 (SVG 요소 체크)
        const svgs = container.querySelectorAll('svg');
        expect(svgs.length).toBe(0);
      }
    });

    it('모바일 모드에서 rowNumber와 actions 컬럼이 제거되어야 함', () => {
      const columnsDesktop = createColumns('worms', undefined, false);
      const columnsMobile = createColumns('worms', undefined, true);

      expect(columnsMobile.length).toBeLessThan(columnsDesktop.length);

      const hasRowNumber = columnsMobile.some(col => col.id === 'rowNumber');
      const hasActions = columnsMobile.some(col => col.id === 'actions');

      expect(hasRowNumber).toBe(false);
      expect(hasActions).toBe(false);
    });

    it('데이터베이스별로 적절한 컬럼이 필터링되어야 함', () => {
      const wormsColumns = createColumns('worms');
      const lpsnColumns = createColumns('lpsn');

      // LPSN은 typeStrain 컬럼이 있어야 함
      const lpsnHasTypeStrain = lpsnColumns.some(col => col.id === 'typeStrain');
      expect(lpsnHasTypeStrain).toBe(true);

      // WoRMS는 lastModified 컬럼이 있어야 함
      const wormsHasLastModified = wormsColumns.some(col => col.id === 'lastModified');
      expect(wormsHasLastModified).toBe(true);
    });
  });

  describe('학명 컬럼 구조', () => {
    it('학명 컬럼에 meta.className이 있어야 함', () => {
      const columns = createColumns('worms');
      const scientificNameColumn = columns.find(
        col => hasAccessorKey(col) && col.accessorKey === 'scientificName'
      );

      expect(scientificNameColumn?.meta?.className).toBeDefined();
      expect(scientificNameColumn?.meta?.className).toContain('px-2');
    });

    it('학명 컬럼에 cell 렌더러가 있어야 함', () => {
      const columns = createColumns('worms');
      const scientificNameColumn = columns.find(
        col => hasAccessorKey(col) && col.accessorKey === 'scientificName'
      );

      expect(scientificNameColumn?.cell).toBeDefined();
      expect(typeof scientificNameColumn?.cell).toBe('function');
    });
  });

  describe('헤더 렌더링 세부사항', () => {
    it('헤더가 text-left 클래스를 가져야 함', () => {
      const columns = createColumns('worms');
      const scientificNameColumn = columns.find(
        col => hasAccessorKey(col) && col.accessorKey === 'scientificName'
      );

      if (typeof scientificNameColumn?.header === 'function') {
        const headerElement = scientificNameColumn.header({
          column: {} as MockHeaderContext['column']
        } as MockHeaderContext);
        const { container } = render(headerElement as React.ReactElement);

        const divElement = container.querySelector('div');
        expect(divElement).toHaveClass('text-left');
      }
    });

    it('헤더 텍스트가 whitespace-nowrap을 가져야 함', () => {
      const columns = createColumns('worms');
      const scientificNameColumn = columns.find(
        col => hasAccessorKey(col) && col.accessorKey === 'scientificName'
      );

      if (typeof scientificNameColumn?.header === 'function') {
        const headerElement = scientificNameColumn.header({
          column: {} as MockHeaderContext['column']
        } as MockHeaderContext);
        const { container } = render(headerElement as React.ReactElement);

        const spanElement = container.querySelector('span');
        expect(spanElement).toHaveClass('whitespace-nowrap');
      }
    });
  });
});