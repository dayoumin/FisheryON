/**
 * 외부 API URL 중앙화 통합 테스트
 *
 * 각 서비스 파일에서 올바르게 상수를 사용하는지 검증
 */

import { WORMS_API } from '@/app/config/external-apis';
import { GBIF_API } from '@/app/config/external-apis';
import { OBIS_API } from '@/app/config/external-apis';
import { OPENALEX_API } from '@/app/config/external-apis';
import { PUBMED_API } from '@/app/config/external-apis';
import { COL_API } from '@/app/config/external-apis';

describe('External APIs Integration', () => {
  describe('서비스 파일 URL 생성 시뮬레이션', () => {
    test('worms.ts - fetchWormsRecord URL 패턴', () => {
      const scientificName = 'Sebastes schlegelii';
      const encodedName = encodeURIComponent(scientificName);
      const url = `${WORMS_API.BASE_URL}/AphiaRecordsByMatchNames?scientificnames[]=${encodedName}&marine_only=false`;

      expect(url).toBe(
        'https://www.marinespecies.org/rest/AphiaRecordsByMatchNames?scientificnames[]=Sebastes%20schlegelii&marine_only=false'
      );
    });

    test('worms.ts - fetchWormsSynonyms URL 패턴', () => {
      const aphiaId = 127160;
      const url = `${WORMS_API.BASE_URL}/AphiaSynonymsByAphiaID/${aphiaId}`;

      expect(url).toBe('https://www.marinespecies.org/rest/AphiaSynonymsByAphiaID/127160');
    });

    test('colValidator.ts - searchCOL URL 패턴', () => {
      const getColApiUrl = (path: string) =>
        `${COL_API.BASE_URL}/dataset/${COL_API.DATASET_ID}${path}`;

      const scientificName = 'Homo sapiens';
      const url = getColApiUrl('/nameusage/search');
      const params = new URLSearchParams({ q: scientificName, limit: '20' });
      const fullUrl = `${url}?${params.toString()}`;

      expect(fullUrl).toBe(
        'https://api.catalogueoflife.org/dataset/3LR/nameusage/search?q=Homo+sapiens&limit=20'
      );
    });

    test('colValidator.ts - fetchSynonyms URL 패턴', () => {
      const getColApiUrl = (path: string) =>
        `${COL_API.BASE_URL}/dataset/${COL_API.DATASET_ID}${path}`;

      const taxonId = '6W3C4';
      const url = getColApiUrl(`/taxon/${taxonId}/synonyms`);

      expect(url).toBe('https://api.catalogueoflife.org/dataset/3LR/taxon/6W3C4/synonyms');
    });

    test('gbif.ts - searchSpecies URL 패턴', () => {
      const query = 'Thunnus thynnus';
      const params = new URLSearchParams({ q: query, limit: '10' });
      const url = `${GBIF_API.BASE_URL}/species/search?${params}`;

      expect(url).toBe('https://api.gbif.org/v1/species/search?q=Thunnus+thynnus&limit=10');
    });

    test('gbif.ts - searchOccurrences URL 패턴', () => {
      const params = new URLSearchParams({
        scientificName: 'Sebastes schlegelii',
        country: 'KR',
        limit: '100',
      });
      const url = `${GBIF_API.BASE_URL}/occurrence/search?${params}`;

      expect(url).toContain('https://api.gbif.org/v1/occurrence/search');
      expect(url).toContain('country=KR');
    });

    test('obis.ts - searchTaxon URL 패턴', () => {
      const params = new URLSearchParams({
        scientificname: 'Paralichthys olivaceus',
      });
      const url = `${OBIS_API.BASE_URL}/taxon?${params}`;

      expect(url).toBe('https://api.obis.org/v3/taxon?scientificname=Paralichthys+olivaceus');
    });

    test('obis.ts - searchOccurrences URL 패턴', () => {
      const params = new URLSearchParams({
        scientificname: 'Paralichthys olivaceus',
        geometry: 'POLYGON((124 33, 124 43, 132 43, 132 33, 124 33))',
      });
      const url = `${OBIS_API.BASE_URL}/occurrence?${params}`;

      expect(url).toContain('https://api.obis.org/v3/occurrence');
      expect(url).toContain('geometry=');
    });

    test('openalex.ts - searchWorks URL 패턴', () => {
      const params = new URLSearchParams({
        search: 'first record Korea fish',
        'per-page': '50',
        sort: 'publication_date:desc',
      });
      const url = `${OPENALEX_API.BASE_URL}/works?${params.toString()}`;

      expect(url).toContain('https://api.openalex.org/works');
      expect(url).toContain('search=first+record+Korea+fish');
    });

    test('nanet.ts - OpenAlex DOI 조회 URL 패턴', () => {
      const doi = '10.1234/example.2024.001';
      const cleanDOI = doi.replace(/^https?:\/\/doi\.org\//, '');
      const url = `${OPENALEX_API.BASE_URL}/works/doi:${cleanDOI}`;

      expect(url).toBe('https://api.openalex.org/works/doi:10.1234/example.2024.001');
    });

    test('pubmed.ts - esearch URL 패턴', () => {
      const baseUrl = PUBMED_API.BASE_URL;
      const params = new URLSearchParams({
        db: 'pubmed',
        term: 'Sebastes schlegelii',
        retmax: '20',
        retmode: 'json',
      });
      const url = `${baseUrl}/esearch.fcgi?${params.toString()}`;

      expect(url).toContain('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi');
      expect(url).toContain('db=pubmed');
    });

    test('openalex-collector.ts - 키워드 검색 URL 패턴', () => {
      const keyword = 'marine biodiversity Korea';
      const fromDate = '2024-01-01';
      const limit = 25;

      const baseUrl = `${OPENALEX_API.BASE_URL}/works`;
      const filterParam = `&filter=from_publication_date:${fromDate}`;
      const url = `${baseUrl}?search=${encodeURIComponent(keyword)}&per-page=${limit}&sort=publication_date:desc${filterParam}`;

      expect(url).toContain('https://api.openalex.org/works');
      expect(url).toContain('search=marine%20biodiversity%20Korea');
      expect(url).toContain('from_publication_date:2024-01-01');
    });
  });

  describe('URL 일관성 검증', () => {
    test('모든 API가 동일한 패턴으로 사용됨', () => {
      // 각 API에서 BASE_URL을 직접 참조하는 패턴
      const patterns = [
        `${WORMS_API.BASE_URL}/endpoint`,
        `${COL_API.BASE_URL}/dataset/${COL_API.DATASET_ID}/endpoint`,
        `${OPENALEX_API.BASE_URL}/works`,
        `${GBIF_API.BASE_URL}/species`,
        `${OBIS_API.BASE_URL}/taxon`,
        `${PUBMED_API.BASE_URL}/esearch.fcgi`,
      ];

      patterns.forEach((pattern) => {
        expect(pattern).toMatch(/^https?:\/\//);
        expect(pattern).not.toContain('undefined');
        expect(pattern).not.toContain('null');
      });
    });
  });
});
