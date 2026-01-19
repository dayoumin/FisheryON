/**
 * safe-crawler.js 테스트 (실제 모듈 기반)
 *
 * 테스트 범위:
 * 1. CSV/Excel 필터링 로직
 * 2. 키워드 매칭 로직
 * 3. URL 생성 로직
 * 4. 엣지 케이스 처리
 */

const {
  isCSVFile,
  isExcelFile,
  hasDownloadKeyword,
  isAllowedDomain,
  toAbsoluteURL
} = require('../safe-crawler');

describe('LPSN Safe Crawler - 파일 타입 검증', () => {
  describe('isCSVFile()', () => {
    test('CSV 파일 정확히 감지', () => {
      expect(isCSVFile('/downloads/data.csv')).toBe(true);
      expect(isCSVFile('/downloads/data.CSV')).toBe(true);
    });

    test('TSV 파일 정확히 감지', () => {
      expect(isCSVFile('/downloads/data.tsv')).toBe(true);
      expect(isCSVFile('/downloads/data.TSV')).toBe(true);
    });

    test('쿼리 파라미터가 있는 CSV', () => {
      expect(isCSVFile('/downloads/data.csv?t=123')).toBe(true);
    });

    test('CSV가 아닌 파일 거부', () => {
      expect(isCSVFile('/downloads/data.xlsx')).toBe(false);
      expect(isCSVFile('/downloads/data.txt')).toBe(false);
      expect(isCSVFile('/downloads/backup.csv.old')).toBe(false);
    });

    test('잘못된 프로토콜 거부', () => {
      expect(isCSVFile('javascript:alert(1)')).toBe(false);
      expect(isCSVFile('ftp://example.com/data.csv')).toBe(false);
    });
  });

  describe('isExcelFile()', () => {
    test('Excel 파일 정확히 감지', () => {
      expect(isExcelFile('/downloads/data.xlsx')).toBe(true);
      expect(isExcelFile('/downloads/data.xls')).toBe(true);
    });

    test('Excel이 아닌 파일 거부', () => {
      expect(isExcelFile('/downloads/data.csv')).toBe(false);
    });
  });

  describe('hasDownloadKeyword()', () => {
    test('키워드 정확히 매칭', () => {
      expect(hasDownloadKeyword('LPSN Nomenclature')).toBe(true);
      expect(hasDownloadKeyword('Complete Names Database')).toBe(true);
      expect(hasDownloadKeyword('GSS Export')).toBe(true);
    });

    test('대소문자 무관', () => {
      expect(hasDownloadKeyword('nomenclature')).toBe(true);
      expect(hasDownloadKeyword('NOMENCLATURE')).toBe(true);
    });

    test('키워드 없으면 거부', () => {
      expect(hasDownloadKeyword('Random File')).toBe(false);
      expect(hasDownloadKeyword('')).toBe(false);
    });
  });

  describe('isAllowedDomain()', () => {
    test('허용된 도메인 승인', () => {
      expect(isAllowedDomain('https://lpsn.dsmz.de/downloads/file.csv')).toBe(true);
    });

    test('허용되지 않은 도메인 거부', () => {
      expect(isAllowedDomain('https://evil.com/file.csv')).toBe(false);
      expect(isAllowedDomain('http://malicious.org/file.csv')).toBe(false);
    });

    test('상대 URL은 승인 (기본 도메인 적용)', () => {
      expect(isAllowedDomain('/downloads/file.csv')).toBe(true);
    });

    test('잘못된 URL 형식 처리', () => {
      expect(isAllowedDomain('not-a-url')).toBe(true); // 상대 경로로 처리
    });
  });

  describe('toAbsoluteURL()', () => {
    test('절대 URL은 그대로 반환', () => {
      const url = 'https://lpsn.dsmz.de/downloads/file.csv';
      expect(toAbsoluteURL(url)).toBe(url);
    });

    test('상대 URL은 절대 URL로 변환', () => {
      expect(toAbsoluteURL('/downloads/file.csv')).toBe('https://lpsn.dsmz.de/downloads/file.csv');
    });

    test('허용되지 않은 도메인은 null 반환', () => {
      expect(toAbsoluteURL('https://evil.com/file.csv')).toBeNull();
    });
  });
});

describe('LPSN Safe Crawler - 엣지 케이스', () => {
  test('특수 문자가 포함된 파일명', () => {
    expect(isCSVFile('/downloads/data%20(1).csv')).toBe(true);
    expect(isCSVFile('/downloads/file-2025-01-01.csv')).toBe(true);
  });

  test('빈 문자열 처리', () => {
    expect(hasDownloadKeyword('')).toBe(false);
    expect(hasDownloadKeyword(null)).toBe(false);
  });

  test('대소문자 혼합 확장자', () => {
    expect(isCSVFile('/data.CsV')).toBe(true);
    expect(isExcelFile('/data.XlSx')).toBe(true);
  });
});

describe('LPSN Safe Crawler - 통합 시나리오', () => {
  test('실제 LPSN 다운로드 페이지 시뮬레이션', () => {
    const testCases = [
      {
        filename: 'lpsn_gss_2025-11-13.csv',
        text: 'LPSN GSS Nomenclature',
        shouldDownload: true
      },
      {
        filename: 'lpsn_gss_2025-11-13.xlsx',
        text: 'LPSN GSS Nomenclature',
        shouldDownload: false // Excel 제외
      },
      {
        filename: 'random_file.csv',
        text: 'Random Data',
        shouldDownload: false // 키워드 없음
      }
    ];

    testCases.forEach(({ filename, text, shouldDownload }) => {
      const hasKeyword = hasDownloadKeyword(text);
      const isCsv = isCSVFile(`/downloads/${filename}`);
      const result = hasKeyword && isCsv;

      expect(result).toBe(shouldDownload);
    });
  });
});
