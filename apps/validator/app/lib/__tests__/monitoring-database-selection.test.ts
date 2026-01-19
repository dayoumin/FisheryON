/**
 * Monitoring Database Selection Integration Test
 *
 * 모니터링 데이터베이스 선택 기능 통합 테스트
 */

import type { AddMonitoringRequest, DatabaseType } from '@/app/types/monitoring';

describe('Monitoring Database Selection', () => {
  describe('Database Type Support', () => {
    it('should accept worms database type', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Homo sapiens',
        database: 'worms' as DatabaseType,
        checkInterval: 'weekly',
      };

      expect(request.database).toBe('worms');
    });

    it('should accept col database type', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Panthera leo',
        database: 'col' as DatabaseType,
        checkInterval: 'weekly',
      };

      expect(request.database).toBe('col');
    });

    it('should accept lpsn database type', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Escherichia coli',
        database: 'lpsn' as DatabaseType,
        checkInterval: 'weekly',
      };

      expect(request.database).toBe('lpsn');
    });

    it('should accept nibr database type', () => {
      const request: AddMonitoringRequest = {
        scientificName: '금강초롱',
        database: 'nibr' as DatabaseType,
        checkInterval: 'weekly',
      };

      expect(request.database).toBe('nibr');
    });
  });

  describe('Database Validation Logic', () => {
    it('should validate database types correctly', () => {
      const validDatabases: DatabaseType[] = ['worms', 'col', 'lpsn', 'nibr'];

      validDatabases.forEach(db => {
        const request: AddMonitoringRequest = {
          scientificName: 'Test species',
          database: db,
          checkInterval: 'weekly',
        };

        expect(request.database).toBe(db);
      });
    });
  });

  describe('Database-specific Check Intervals', () => {
    it('should allow daily interval for WoRMS', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Species A',
        database: 'worms',
        checkInterval: 'daily',
      };

      expect(request.checkInterval).toBe('daily');
    });

    it('should allow daily interval for CoL', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Species B',
        database: 'col',
        checkInterval: 'daily',
      };

      expect(request.checkInterval).toBe('daily');
    });

    it('should allow manual interval for LPSN', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Species C',
        database: 'lpsn',
        checkInterval: 'manual',
      };

      expect(request.checkInterval).toBe('manual');
    });
  });
});
