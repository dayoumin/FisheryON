import { WoRMSValidator } from '@/app/services/validators/wormsValidator';

// Mock fetch
global.fetch = jest.fn();

describe('WoRMSValidator', () => {
  let validator: WoRMSValidator;
  
  beforeEach(() => {
    validator = new WoRMSValidator();
    jest.clearAllMocks();
  });

  describe('validate', () => {
    it('should validate valid species name successfully', async () => {
      const mockResponse = {
        AphiaID: 123456,
        scientificname: 'Salmo salar',
        authority: 'Linnaeus, 1758',
        status: 'accepted',
        valid_AphiaID: 123456,
        valid_name: 'Salmo salar',
        valid_authority: 'Linnaeus, 1758',
        kingdom: 'Animalia',
        phylum: 'Chordata',
        class: 'Actinopterygii',
        order: 'Salmoniformes',
        family: 'Salmonidae',
        genus: 'Salmo',
        citation: 'WoRMS (2024)',
        lsid: 'urn:lsid:marinespecies.org:taxname:123456',
        isMarine: 1,
        isBrackish: 1,
        isFreshwater: 1,
        isTerrestrial: 0,
        isExtinct: null,
        match_type: 'exact',
        modified: '2024-01-15T10:30:00Z'
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      });

      const result = await validator.validate('Salmo salar');

      expect(result.isValid).toBe(true);
      expect(result.status).toBe('유효');
      expect(result.acceptedName).toBe('Salmo salar');
      expect(result.authority?.name).toBe('Linnaeus, 1758');
      expect(result.worms?.valid).toBe(true);
      expect(result.worms?.link).toContain('123456');
      expect(result.kingdom).toBe('Animalia');
      expect(result.phylum).toBe('Chordata');
    });

    it('should handle synonym correctly', async () => {
      const mockResponse = {
        AphiaID: 111111,
        scientificname: 'Old name',
        authority: 'Author, 1900',
        status: 'synonym',
        valid_AphiaID: 222222,
        valid_name: 'New name',
        valid_authority: 'New Author, 2000',
        match_type: 'exact'
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      });

      const result = await validator.validate('Old name');

      expect(result.isValid).toBe(true);
      expect(result.status).toBe('동의어');
      expect(result.acceptedName).toBe('New name');
      // synonymOf field removed, use synonyms array instead
      expect(result.worms?.synonyms).toBeDefined();
    });

    it('should handle not found species', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => null
      });

      const result = await validator.validate('Invalid species');

      expect(result.isValid).toBe(false);
      expect(result.worms?.valid).toBe(false);
      expect(result.worms?.error).toContain('찾을 수 없습니다');
    });

    it('should handle API errors gracefully', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      const result = await validator.validate('Salmo salar');

      expect(result.worms?.valid).toBe(false);
      expect(result.worms?.error).toContain('Network error');
    });

    it('should handle rate limiting', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests'
      });

      const result = await validator.validate('Salmo salar');

      expect(result.worms?.valid).toBe(false);
      expect(result.worms?.error).toContain('요청이 너무 많습니다');
    });
  });

  describe('isSupported', () => {
    it('should return true', () => {
      expect(validator.isSupported()).toBe(true);
    });
  });
});