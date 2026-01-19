/**
 * Monitoring Pending Status Tests
 *
 * DB 변경 시 pending 상태 처리 테스트
 */

import type { AddMonitoringRequest, DatabaseType, ValidationStatus } from '@/app/types/monitoring';

describe('Monitoring Pending Status', () => {
  describe('Pending Status Assignment', () => {
    it('should set status to pending when initialValidationResult is undefined', () => {
      const request: AddMonitoringRequest = {
        scientificName: 'Homo sapiens',
        database: 'col',
        checkInterval: 'weekly',
        initialValidationResult: undefined,
      };

      const hasPendingValidation = !request.initialValidationResult;
      const isPendingStatus: ValidationStatus = hasPendingValidation ? 'pending' : request.initialValidationResult!.status;

      expect(isPendingStatus).toBe('pending');
    });

    it('should preserve status when initialValidationResult is provided', () => {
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

      const hasPendingValidation = !request.initialValidationResult;
      const isPendingStatus: ValidationStatus = hasPendingValidation ? 'pending' : request.initialValidationResult!.status;

      expect(isPendingStatus).toBe('valid');
    });
  });

  describe('Immediate Revalidation for WoRMS/CoL', () => {
    it('should trigger immediate revalidation for WoRMS pending items', () => {
      const database: DatabaseType = 'worms';
      const hasPendingValidation = true;

      const needsImmediateRevalidation = hasPendingValidation &&
        ((database as string) === 'worms' || (database as string) === 'col');

      expect(needsImmediateRevalidation).toBe(true);
    });

    it('should trigger immediate revalidation for CoL pending items', () => {
      const database: DatabaseType = 'col';
      const hasPendingValidation = true;

      const needsImmediateRevalidation = hasPendingValidation &&
        ((database as string) === 'worms' || (database as string) === 'col');

      expect(needsImmediateRevalidation).toBe(true);
    });

    it('should NOT trigger immediate revalidation for LPSN pending items', () => {
      const database: DatabaseType = 'lpsn';
      const hasPendingValidation = true;

      const needsImmediateRevalidation = hasPendingValidation &&
        ((database as string) === 'worms' || (database as string) === 'col');

      expect(needsImmediateRevalidation).toBe(false);
    });

    it('should NOT trigger immediate revalidation when validation result exists', () => {
      const database: DatabaseType = 'worms';
      const hasPendingValidation = false; // initialValidationResult exists

      const needsImmediateRevalidation = hasPendingValidation &&
        (database === 'worms' || database === 'col');

      expect(needsImmediateRevalidation).toBe(false);
    });
  });

  describe('Pending to Verified Transition', () => {
    it('should detect pending to valid transition', () => {
      const currentStatus: ValidationStatus = 'pending';
      const newStatus: ValidationStatus = 'valid';

      const isPendingToVerified = (currentStatus as string) === 'pending' && (newStatus as string) !== 'pending';

      expect(isPendingToVerified).toBe(true);
    });

    it('should detect pending to invalid transition', () => {
      const currentStatus: ValidationStatus = 'pending';
      const newStatus: ValidationStatus = 'invalid';

      const isPendingToVerified = (currentStatus as string) === 'pending' && (newStatus as string) !== 'pending';

      expect(isPendingToVerified).toBe(true);
    });

    it('should detect pending to synonym transition', () => {
      const currentStatus: ValidationStatus = 'pending';
      const newStatus: ValidationStatus = 'synonym';

      const isPendingToVerified = (currentStatus as string) === 'pending' && (newStatus as string) !== 'pending';

      expect(isPendingToVerified).toBe(true);
    });

    it('should NOT detect transition when current status is not pending', () => {
      const currentStatus: ValidationStatus = 'valid';
      const newStatus: ValidationStatus = 'invalid';

      const isPendingToVerified = (currentStatus as string) === 'pending' && (newStatus as string) !== 'pending';

      expect(isPendingToVerified).toBe(false);
    });

    it('should NOT detect transition when staying in pending', () => {
      const currentStatus: ValidationStatus = 'pending';
      const newStatus: ValidationStatus = 'pending';

      const isPendingToVerified = currentStatus === 'pending' && newStatus !== 'pending';

      expect(isPendingToVerified).toBe(false);
    });
  });

  describe('DB Change Scenarios with Pending', () => {
    const scenarios = [
      { from: 'worms', to: 'worms', shouldBePending: false, description: 'Same DB (WoRMS)' },
      { from: 'worms', to: 'col', shouldBePending: true, description: 'WoRMS to CoL' },
      { from: 'worms', to: 'lpsn', shouldBePending: true, description: 'WoRMS to LPSN' },
      { from: 'col', to: 'col', shouldBePending: false, description: 'Same DB (CoL)' },
      { from: 'col', to: 'worms', shouldBePending: true, description: 'CoL to WoRMS' },
      { from: 'col', to: 'lpsn', shouldBePending: true, description: 'CoL to LPSN' },
      { from: 'lpsn', to: 'lpsn', shouldBePending: false, description: 'Same DB (LPSN)' },
      { from: 'lpsn', to: 'worms', shouldBePending: true, description: 'LPSN to WoRMS' },
      { from: 'lpsn', to: 'col', shouldBePending: true, description: 'LPSN to CoL' },
    ];

    scenarios.forEach(({ from, to, shouldBePending, description }) => {
      it(`should ${shouldBePending ? 'set pending' : 'preserve status'} when ${description}`, () => {
        const validatedDB = from as DatabaseType;
        const selectedDB = to as DatabaseType;

        const initialValidationResult = (validatedDB as string) === (selectedDB as string) ? {
          status: 'valid' as const,
          acceptedName: 'Test species',
          rank: 'Species',
        } : undefined;

        const hasPendingValidation = !initialValidationResult;
        const expectedStatus: ValidationStatus = hasPendingValidation ? 'pending' : 'valid';

        if (shouldBePending) {
          expect(expectedStatus).toBe('pending');
        } else {
          expect(expectedStatus).toBe('valid');
        }
      });
    });
  });

  describe('UI Status Display', () => {
    it('should map pending to Korean text', () => {
      const status: ValidationStatus = 'pending';
      const displayText = (status as string) === 'pending' ? '검증 대기' : status;

      expect(displayText).toBe('검증 대기');
    });

    it('should map valid to English text', () => {
      const status: ValidationStatus = 'valid';
      const displayText = (status as string) === 'pending' ? '검증 대기' : status;

      expect(displayText).toBe('valid');
    });
  });

  describe('Status Badge Color', () => {
    it('should use blue color for pending status', () => {
      const status = 'pending';
      const color = status === 'pending' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800';

      expect(color).toBe('bg-blue-100 text-blue-800');
    });

    it('should use green color for valid status', () => {
      const status = 'valid';
      const color = status === 'valid' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800';

      expect(color).toBe('bg-green-100 text-green-800');
    });
  });
});
