import { COLValidator } from '@/app/services/validators/colValidator';

// Mock fetch
global.fetch = jest.fn();

describe('COLValidator', () => {
  let validator: COLValidator;
  
  beforeEach(() => {
    validator = new COLValidator();
    jest.clearAllMocks();
  });

  describe('validate', () => {
    it('should validate valid species name successfully', async () => {
      const mockSearchResponse = {
        result: [{
          id: 'COL123456',
          name: 'Homo sapiens',
          authorship: 'Linnaeus, 1758',
          rank: 'species',
          status: 'accepted',
          classification: {
            kingdom: 'Animalia',
            phylum: 'Chordata',
            class: 'Mammalia',
            order: 'Primates',
            family: 'Hominidae',
            genus: 'Homo'
          }
        }],
        total: 1
      };

      const mockDetailsResponse = {
        result: {
          id: 'COL123456',
          name: 'Homo sapiens',
          authorship: 'Linnaeus, 1758',
          status: 'accepted',
          nameHtml: '<i>Homo sapiens</i> Linnaeus, 1758',
          synonyms: [],
          modified: '2024-01-15T10:30:00Z',
          link: 'https://www.catalogueoflife.org/data/taxon/COL123456'
        }
      };

      // Mock search API call
      (global.fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockSearchResponse
        })
        // Mock details API call
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockDetailsResponse
        });

      const result = await validator.validate('Homo sapiens');

      expect(result.isValid).toBe(true);
      expect(result.status).toBe('유효');
      expect(result.acceptedName).toBe('Homo sapiens');
      expect(result.authority?.name).toBe('Linnaeus, 1758');
      expect(result.col?.valid).toBe(true);
      expect(result.col?.link).toContain('COL123456');
      expect(result.kingdom).toBe('Animalia');
      expect(result.phylum).toBe('Chordata');
    });

    it('should handle synonym correctly', async () => {
      const mockSearchResponse = {
        result: [{
          id: 'COL111111',
          name: 'Old name',
          authorship: 'Author, 1900',
          rank: 'species',
          status: 'synonym',
          accepted: {
            id: 'COL222222',
            name: 'New name',
            authorship: 'New Author, 2000'
          }
        }],
        total: 1
      };

      const mockDetailsResponse = {
        result: {
          id: 'COL222222',
          name: 'New name',
          authorship: 'New Author, 2000',
          status: 'accepted',
          nameHtml: '<i>New name</i> New Author, 2000'
        }
      };

      (global.fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockSearchResponse
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockDetailsResponse
        });

      const result = await validator.validate('Old name');

      expect(result.isValid).toBe(true);
      expect(result.status).toBe('동의어');
      expect(result.acceptedName).toBe('New name');
      // synonymOf field removed, use synonyms array instead
      expect(result.col?.synonyms).toBeDefined();
    });

    it('should handle not found species', async () => {
      const mockResponse = {
        result: [],
        total: 0
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      });

      const result = await validator.validate('Invalid species');

      expect(result.isValid).toBe(false);
      expect(result.col?.valid).toBe(false);
      expect(result.col?.error).toContain('찾을 수 없습니다');
    });

    it('should handle API errors gracefully', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      const result = await validator.validate('Homo sapiens');

      expect(result.col?.valid).toBe(false);
      expect(result.col?.error).toContain('Network error');
    });

    it('should handle rate limiting', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests'
      });

      const result = await validator.validate('Homo sapiens');

      expect(result.col?.valid).toBe(false);
      expect(result.col?.error).toContain('API 요청 한도');
    });

    it('should handle provisional status correctly', async () => {
      const mockSearchResponse = {
        result: [{
          id: 'COL333333',
          name: 'Provisional species',
          authorship: 'Author, 2024',
          rank: 'species',
          status: 'provisionally accepted'
        }],
        total: 1
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockSearchResponse
      });

      const result = await validator.validate('Provisional species');

      expect(result.isValid).toBe(true);
      expect(result.status).toBe('유효');
      // status field is no longer in ColResult, check result.status instead
      expect(result.status).toContain('유효');
    });

    it('should include vernacular names when available', async () => {
      const mockSearchResponse = {
        result: [{
          id: 'COL444444',
          name: 'Ursus maritimus',
          authorship: 'Phipps, 1774',
          status: 'accepted',
          vernacularNames: [
            { name: 'Polar bear', language: 'en' },
            { name: '북극곰', language: 'ko' }
          ]
        }],
        total: 1
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockSearchResponse
      });

      const result = await validator.validate('Ursus maritimus');

      // vernacularNames field is no longer in ColResult
      // commonName is extracted but array is not stored
      expect(result.commonName).toBe('북극곰');
    });
  });

  describe('isSupported', () => {
    it('should return true', () => {
      expect(validator.isSupported()).toBe(true);
    });
  });
});