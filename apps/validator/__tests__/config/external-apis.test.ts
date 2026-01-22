/**
 * 외부 API URL 중앙화 테스트
 */

import {
  WORMS_API,
  COL_API,
  OPENALEX_API,
  GBIF_API,
  OBIS_API,
  PUBMED_API,
  RISS_API,
  OPENROUTER_API,
  getWormsUrl,
  getColUrl,
  getOpenAlexUrl,
  getGbifUrl,
  getObisUrl,
  getPubmedUrl,
} from '@/app/config/external-apis';

describe('External APIs Configuration', () => {
  describe('API 상수 정의', () => {
    test('WoRMS API URL이 올바르게 정의됨', () => {
      expect(WORMS_API.BASE_URL).toBe('https://www.marinespecies.org/rest');
      expect(WORMS_API.DOCS).toBeDefined();
    });

    test('CoL API URL이 올바르게 정의됨', () => {
      expect(COL_API.BASE_URL).toBe('https://api.catalogueoflife.org');
      expect(COL_API.DATASET_ID).toBe('3LR');
    });

    test('OpenAlex API URL이 올바르게 정의됨', () => {
      expect(OPENALEX_API.BASE_URL).toBe('https://api.openalex.org');
    });

    test('GBIF API URL이 올바르게 정의됨', () => {
      expect(GBIF_API.BASE_URL).toBe('https://api.gbif.org/v1');
    });

    test('OBIS API URL이 올바르게 정의됨', () => {
      expect(OBIS_API.BASE_URL).toBe('https://api.obis.org/v3');
    });

    test('PubMed API URL이 올바르게 정의됨', () => {
      expect(PUBMED_API.BASE_URL).toBe('https://eutils.ncbi.nlm.nih.gov/entrez/eutils');
    });

    test('RISS API URL이 올바르게 정의됨', () => {
      expect(RISS_API.BASE_URL).toBe('http://openapi.riss.kr/openapi/search');
    });

    test('OpenRouter API URL이 올바르게 정의됨', () => {
      expect(OPENROUTER_API.BASE_URL).toBe('https://openrouter.ai/api/v1');
    });
  });

  describe('헬퍼 함수', () => {
    test('getWormsUrl이 올바른 URL을 생성함', () => {
      const url = getWormsUrl('/AphiaRecordsByMatchNames');
      expect(url).toBe('https://www.marinespecies.org/rest/AphiaRecordsByMatchNames');
    });

    test('getColUrl이 올바른 URL을 생성함', () => {
      const url = getColUrl('/nameusage/search');
      expect(url).toBe('https://api.catalogueoflife.org/dataset/3LR/nameusage/search');
    });

    test('getColUrl이 taxon 경로를 올바르게 생성함', () => {
      const url = getColUrl('/taxon/12345');
      expect(url).toBe('https://api.catalogueoflife.org/dataset/3LR/taxon/12345');
    });

    test('getOpenAlexUrl이 올바른 URL을 생성함', () => {
      const url = getOpenAlexUrl('/works');
      expect(url).toBe('https://api.openalex.org/works');
    });

    test('getGbifUrl이 올바른 URL을 생성함', () => {
      const url = getGbifUrl('/species/search');
      expect(url).toBe('https://api.gbif.org/v1/species/search');
    });

    test('getObisUrl이 올바른 URL을 생성함', () => {
      const url = getObisUrl('/occurrence');
      expect(url).toBe('https://api.obis.org/v3/occurrence');
    });

    test('getPubmedUrl이 올바른 URL을 생성함', () => {
      const url = getPubmedUrl('/esearch.fcgi');
      expect(url).toBe('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi');
    });
  });

  describe('URL 형식 검증', () => {
    test('모든 BASE_URL이 https://로 시작함 (RISS 제외)', () => {
      expect(WORMS_API.BASE_URL).toMatch(/^https:\/\//);
      expect(COL_API.BASE_URL).toMatch(/^https:\/\//);
      expect(OPENALEX_API.BASE_URL).toMatch(/^https:\/\//);
      expect(GBIF_API.BASE_URL).toMatch(/^https:\/\//);
      expect(OBIS_API.BASE_URL).toMatch(/^https:\/\//);
      expect(PUBMED_API.BASE_URL).toMatch(/^https:\/\//);
      expect(OPENROUTER_API.BASE_URL).toMatch(/^https:\/\//);
    });

    test('RISS는 http:// (레거시)', () => {
      expect(RISS_API.BASE_URL).toMatch(/^http:\/\//);
    });

    test('모든 BASE_URL이 슬래시로 끝나지 않음', () => {
      expect(WORMS_API.BASE_URL).not.toMatch(/\/$/);
      expect(COL_API.BASE_URL).not.toMatch(/\/$/);
      expect(OPENALEX_API.BASE_URL).not.toMatch(/\/$/);
      expect(GBIF_API.BASE_URL).not.toMatch(/\/$/);
      expect(OBIS_API.BASE_URL).not.toMatch(/\/$/);
      expect(PUBMED_API.BASE_URL).not.toMatch(/\/$/);
    });
  });

  describe('실제 사용 시나리오', () => {
    test('WoRMS 학명 검색 URL', () => {
      const name = 'Sebastes schlegelii';
      const encodedName = encodeURIComponent(name);
      const url = `${WORMS_API.BASE_URL}/AphiaRecordsByMatchNames?scientificnames[]=${encodedName}&marine_only=false`;

      expect(url).toContain('https://www.marinespecies.org/rest');
      expect(url).toContain('AphiaRecordsByMatchNames');
      expect(url).toContain('Sebastes%20schlegelii');
    });

    test('CoL 학명 검색 URL', () => {
      const url = getColUrl('/nameusage/search') + '?q=Homo+sapiens&limit=20';

      expect(url).toContain('https://api.catalogueoflife.org/dataset/3LR');
      expect(url).toContain('nameusage/search');
      expect(url).toContain('q=Homo+sapiens');
    });

    test('OpenAlex 논문 검색 URL', () => {
      const params = new URLSearchParams({
        search: 'marine biodiversity',
        'per-page': '25',
      });
      const url = `${OPENALEX_API.BASE_URL}/works?${params.toString()}`;

      expect(url).toContain('https://api.openalex.org/works');
      expect(url).toContain('search=marine+biodiversity');
    });

    test('GBIF 표본 검색 URL', () => {
      const params = new URLSearchParams({
        scientificName: 'Thunnus thynnus',
        country: 'KR',
      });
      const url = `${GBIF_API.BASE_URL}/occurrence/search?${params.toString()}`;

      expect(url).toContain('https://api.gbif.org/v1/occurrence/search');
      expect(url).toContain('country=KR');
    });
  });
});
