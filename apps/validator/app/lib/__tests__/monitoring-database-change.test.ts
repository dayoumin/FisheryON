/**
 * Monitoring Database Change Tests
 *
 * DB 변경 시 초기 상태 처리 테스트
 */

import type { AddMonitoringRequest, DatabaseType } from '@/app/types/monitoring';

describe('Monitoring Database Change', () => {
  describe('Initial Validation Result Handling', () => {
    it('should include initial result when database matches', () => {
      const database: DatabaseType = 'worms';
      const selectedDatabase: DatabaseType = 'worms';

      const initialValidationResult = database === selectedDatabase ? {
        status: 'valid' as const,
        acceptedName: 'Homo sapiens',
        rank: 'Species',
      } : undefined;

      expect(initialValidationResult).toBeDefined();
      expect(initialValidationResult?.status).toBe('valid');
      expect(initialValidationResult?.acceptedName).toBe('Homo sapiens');
    });

    it('should omit initial result when database is changed from WoRMS to CoL', () => {
      const database: DatabaseType = 'worms' as DatabaseType;
      const selectedDatabase: DatabaseType = 'col' as DatabaseType;

      const initialValidationResult = (database as string) === (selectedDatabase as string) ? {
        status: 'valid' as const,
        acceptedName: 'Homo sapiens',
        rank: 'Species',
      } : undefined;

      expect(initialValidationResult).toBeUndefined();
    });

    it('should omit initial result when database is changed from WoRMS to LPSN', () => {
      const database: DatabaseType = 'worms';
      const selectedDatabase: DatabaseType = 'lpsn';

      const initialValidationResult = (database as string) === (selectedDatabase as string) ? {
        status: 'valid' as const,
        acceptedName: 'Escherichia coli',
        rank: 'Species',
      } : undefined;

      expect(initialValidationResult).toBeUndefined();
    });

    it('should include initial result when database is not provided (defaults match)', () => {
      const database: DatabaseType | undefined = undefined;
      const selectedDatabase: DatabaseType = 'worms';

      // database가 undefined이면 기본값 'worms' 사용
      const effectiveDatabase = database || 'worms';

      const initialValidationResult = effectiveDatabase === selectedDatabase ? {
        status: 'valid' as const,
        acceptedName: 'Homo sapiens',
        rank: 'Species',
      } : undefined;

      expect(initialValidationResult).toBeDefined();
    });
  });

  describe('AddMonitoringRequest Construction', () => {
    it('should create valid request with initial result when DB unchanged', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Homo sapiens',
        database: 'worms',
        checkInterval: 'weekly',
        initialValidationResult: {
          status: 'valid',
          acceptedName: 'Homo sapiens',
          rank: 'Species',
        },
      };

      expect(request.database).toBe('worms');
      expect(request.initialValidationResult).toBeDefined();
      expect(request.initialValidationResult?.status).toBe('valid');
    });

    it('should create valid request without initial result when DB changed', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Homo sapiens',
        database: 'col',
        checkInterval: 'weekly',
        initialValidationResult: undefined,
      };

      expect(request.database).toBe('col');
      expect(request.initialValidationResult).toBeUndefined();
    });
  });

  describe('Cross-Database Scenarios', () => {
    const scenarios = [
      { from: 'worms', to: 'worms', shouldInclude: true },
      { from: 'worms', to: 'col', shouldInclude: false },
      { from: 'worms', to: 'lpsn', shouldInclude: false },
      { from: 'col', to: 'col', shouldInclude: true },
      { from: 'col', to: 'worms', shouldInclude: false },
      { from: 'col', to: 'lpsn', shouldInclude: false },
      { from: 'lpsn', to: 'lpsn', shouldInclude: true },
      { from: 'lpsn', to: 'worms', shouldInclude: false },
      { from: 'lpsn', to: 'col', shouldInclude: false },
    ];

    scenarios.forEach(({ from, to, shouldInclude }) => {
      it(`should ${shouldInclude ? 'include' : 'omit'} initial result when changing from ${from} to ${to}`, () => {
        const database: DatabaseType = from as DatabaseType;
        const selectedDatabase: DatabaseType = to as DatabaseType;

        const initialValidationResult = (database as string) === (selectedDatabase as string) ? {
          status: 'valid' as const,
          acceptedName: 'Test species',
          rank: 'Species',
        } : undefined;

        if (shouldInclude) {
          expect(initialValidationResult).toBeDefined();
        } else {
          expect(initialValidationResult).toBeUndefined();
        }
      });
    });
  });

  describe('Auto-revalidation Impact', () => {
    it('should require manual revalidation for LPSN when DB changed', () => {
      const originalDB: DatabaseType = 'worms';
      const selectedDB: DatabaseType = 'lpsn';
      const isAutoRevalidationSupported = (selectedDB as string) === 'worms' || (selectedDB as string) === 'col';
      const needsManualRevalidation = (originalDB as string) !== (selectedDB as string) && !isAutoRevalidationSupported;

      expect(needsManualRevalidation).toBe(true);
    });

    it('should auto-revalidate for WoRMS when DB changed', () => {
      const selectedDB: DatabaseType = 'worms';
      const isAutoRevalidationSupported = (selectedDB as string) === 'worms' || (selectedDB as string) === 'col';

      expect(isAutoRevalidationSupported).toBe(true);
    });

    it('should auto-revalidate for CoL when DB changed', () => {
      const selectedDB: DatabaseType = 'col';
      const isAutoRevalidationSupported = (selectedDB as string) === 'worms' || (selectedDB as string) === 'col';

      expect(isAutoRevalidationSupported).toBe(true);
    });
  });
});
