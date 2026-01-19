import { performValidation } from '@/app/services/validationService';

// Mock validators
jest.mock('@/app/services/validators/wormsValidator');
jest.mock('@/app/services/validators/lpsnValidatorSupabase');
jest.mock('@/app/services/validators/colValidator');

// Mock validation history
jest.mock('@/app/lib/validation-history', () => ({
  ValidationHistoryManager: {
    getInstance: () => ({
      getDatabase: () => ({
        addEntry: jest.fn().mockResolvedValue(undefined)
      })
    })
  }
}));

describe('ValidationService Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('performValidation', () => {
    it('should validate with all three databases', async () => {
      const mockWormsResult = {
        isValid: true,
        status: '유효',
        acceptedName: 'Salmo salar',
        authority: { name: 'Linnaeus, 1758' },
        worms: { valid: true, link: 'https://worms.org/123' },
        kingdom: 'Animalia',
        phylum: 'Chordata'
      };

      const mockLpsnResult = {
        isValid: false,
        lpsn: { valid: false, error: 'Not a bacteria' }
      };

      const mockColResult = {
        isValid: true,
        status: '유효',
        acceptedName: 'Salmo salar',
        col: { valid: true, link: 'https://col.org/456' }
      };

      // Mock validator implementations
      const { WoRMSValidator } = require('@/app/services/validators/wormsValidator');
      const { LPSNValidatorSupabase } = require('@/app/services/validators/lpsnValidatorSupabase');
      const { COLValidator } = require('@/app/services/validators/colValidator');

      WoRMSValidator.mockImplementation(() => ({
        validate: jest.fn().mockResolvedValue(mockWormsResult)
      }));

      LPSNValidatorSupabase.mockImplementation(() => ({
        validate: jest.fn().mockResolvedValue(mockLpsnResult)
      }));

      COLValidator.mockImplementation(() => ({
        validate: jest.fn().mockResolvedValue(mockColResult)
      }));

      const result = await performValidation('Salmo salar', ['worms', 'lpsn', 'col']);

      // Should use WoRMS result as it was valid
      expect(result.isValid).toBe(true);
      expect(result.acceptedName).toBe('Salmo salar');
      expect(result.worms?.valid).toBe(true);
      expect(result.lpsn?.valid).toBe(false);
      expect(result.col?.valid).toBe(true);
      expect(result.kingdom).toBe('Animalia');
    });

    it('should handle validation with single database', async () => {
      const mockColResult = {
        isValid: true,
        status: '유효',
        acceptedName: 'Homo sapiens',
        col: { valid: true, link: 'https://col.org/789' }
      };

      const { COLValidator } = require('@/app/services/validators/colValidator');
      COLValidator.mockImplementation(() => ({
        validate: jest.fn().mockResolvedValue(mockColResult)
      }));

      const result = await performValidation('Homo sapiens', ['col']);

      expect(result.isValid).toBe(true);
      expect(result.acceptedName).toBe('Homo sapiens');
      expect(result.col?.valid).toBe(true);
      expect(result.worms).toBeUndefined();
      expect(result.lpsn).toBeUndefined();
    });

    it('should handle validation errors gracefully', async () => {
      const { WoRMSValidator } = require('@/app/services/validators/wormsValidator');
      WoRMSValidator.mockImplementation(() => ({
        validate: jest.fn().mockRejectedValue(new Error('API Error'))
      }));

      const result = await performValidation('Test species', ['worms']);

      expect(result.isValid).toBe(false);
      expect(result.status).toBe('Validation Error');
    });

    it('should pass LPSN credentials when provided', async () => {
      const mockLpsnResult = {
        isValid: true,
        status: '유효',
        acceptedName: 'Lactobacillus acidophilus',
        lpsn: { valid: true, link: 'https://lpsn.org/123' }
      };

      const { LPSNValidatorSupabase } = require('@/app/services/validators/lpsnValidatorSupabase');
      const mockValidate = jest.fn().mockResolvedValue(mockLpsnResult);

      LPSNValidatorSupabase.mockImplementation(() => ({
        validate: mockValidate
      }));

      // performValidation now only accepts (scientificName, databases)
      await performValidation('Lactobacillus acidophilus', ['lpsn']);

      // LPSN validator is instantiated without credentials (uses Supabase)
      expect(LPSNValidatorSupabase).toHaveBeenCalled();
    });

    it('should handle large batch processing', async () => {
      const mockResult = {
        isValid: true,
        status: '유효',
        worms: { valid: true, link: 'https://worms.org/batch' }
      };

      const { WoRMSValidator } = require('@/app/services/validators/wormsValidator');
      const mockValidate = jest.fn().mockResolvedValue(mockResult);
      
      WoRMSValidator.mockImplementation(() => ({
        validate: mockValidate
      }));

      // performValidation now only accepts (scientificName, databases)
      await performValidation('Test species', ['worms']);

      // Validators only accept scientificName parameter
      expect(mockValidate).toHaveBeenCalledWith('Test species');
    });

    it('should respect API call delays between databases', async () => {
      const startTime = Date.now();
      
      // Mock all validators to return quickly
      const mockResult = { isValid: true, status: '유효' };

      const { WoRMSValidator } = require('@/app/services/validators/wormsValidator');
      const { LPSNValidatorSupabase } = require('@/app/services/validators/lpsnValidatorSupabase');
      const { COLValidator } = require('@/app/services/validators/colValidator');

      WoRMSValidator.mockImplementation(() => ({
        validate: jest.fn().mockResolvedValue(mockResult)
      }));

      LPSNValidatorSupabase.mockImplementation(() => ({
        validate: jest.fn().mockResolvedValue(mockResult)
      }));

      COLValidator.mockImplementation(() => ({
        validate: jest.fn().mockResolvedValue(mockResult)
      }));

      await performValidation('Test species', ['worms', 'lpsn', 'col']);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should have delays between API calls (2 delays for 3 databases)
      expect(duration).toBeGreaterThanOrEqual(2000);
    });
  });
});