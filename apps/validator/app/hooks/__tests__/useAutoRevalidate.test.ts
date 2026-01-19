/**
 * useAutoRevalidate Hook 테스트
 */
import { getValidationStatus } from '../useAutoRevalidate';
import { ValidationResult } from '@/app/lib/types';

describe('useAutoRevalidate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.alert = jest.fn();
  });

  describe('getValidationStatus', () => {
    it('should return "valid" for valid scientific name', () => {
      const result: ValidationResult = {
        original: 'Homo sapiens',
        scientificName: 'Homo sapiens',
        isValid: true,
        status: 'Accepted',
      };

      expect(getValidationStatus(result)).toBe('valid');
    });

    it('should return "synonym" for valid synonym', () => {
      const result: ValidationResult = {
        original: 'Felis catus',
        scientificName: 'Felis catus',
        isValid: true,
        acceptedName: 'Felis silvestris catus',
        status: 'Synonym',
      };

      expect(getValidationStatus(result)).toBe('synonym');
    });

    it('should return "invalid" for invalid scientific name', () => {
      const result: ValidationResult = {
        original: 'Invalid name',
        scientificName: 'Invalid name',
        isValid: false,
        status: 'Not found',
      };

      expect(getValidationStatus(result)).toBe('invalid');
    });

    it('should NOT treat acceptedName same as scientificName as synonym', () => {
      const result: ValidationResult = {
        original: 'Homo sapiens',
        scientificName: 'Homo sapiens',
        isValid: true,
        acceptedName: 'Homo sapiens',
        status: 'Accepted',
      };

      expect(getValidationStatus(result)).toBe('valid');
    });
  });
});
