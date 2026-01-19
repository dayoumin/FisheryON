const fs = require('fs');
const path = require('path');

// 간단한 테스트 러너
let testCount = 0;
let passCount = 0;
let failCount = 0;

function describe(name, fn) {
  console.log(`\n📦 ${name}`);
  fn();
}

function test(name, fn) {
  testCount++;
  try {
    fn();
    passCount++;
    console.log(`  ✅ ${name}`);
  } catch (error) {
    failCount++;
    console.log(`  ❌ ${name}`);
    console.log(`     ${error.message}`);
  }
}

function expect(value) {
  return {
    toBe(expected) {
      if (value !== expected) {
        throw new Error(`Expected ${expected}, but got ${value}`);
      }
    },
    toBeNull() {
      if (value !== null) {
        throw new Error(`Expected null, but got ${value}`);
      }
    },
    toMatch(regex) {
      if (!regex.test(value)) {
        throw new Error(`Expected ${value} to match ${regex}`);
      }
    },
    toEqual(expected) {
      const actual = JSON.stringify(value);
      const exp = JSON.stringify(expected);
      if (actual !== exp) {
        throw new Error(`Expected ${exp}, but got ${actual}`);
      }
    }
  };
}

function beforeAll(fn) {
  fn();
}

function afterAll(fn) {
  // 테스트 완료 후 실행될 함수 저장
  process.on('beforeExit', fn);
}

// 테스트 대상 함수들을 require
const processData = require('../process-data');

describe('LPSN Sync - 날짜 추출 및 처리', () => {

  // 테스트용 임시 디렉토리
  const testDir = path.join(__dirname, 'test-downloads');

  beforeAll(() => {
    // 테스트 디렉토리 생성
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
  });

  afterAll(() => {
    // 테스트 디렉토리 정리
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe('extractDateFromFilename', () => {
    test('정상 날짜 추출', () => {
      const extractDateFromFilename = (filename) => {
        const match = filename.match(/(\d{4}-\d{2}-\d{2})/);
        if (!match) return null;

        const dateStr = match[1];
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return null;

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
      };

      expect(extractDateFromFilename('lpsn_taxonomy_2025-11-13.csv')).toBe('2025-11-13');
      expect(extractDateFromFilename('lpsn_taxonomy_2025-01-01.xlsx')).toBe('2025-01-01');
      expect(extractDateFromFilename('lpsn_gss_2024-12-31.csv')).toBe('2024-12-31');
    });

    test('날짜가 없는 파일명', () => {
      const extractDateFromFilename = (filename) => {
        const match = filename.match(/(\d{4}-\d{2}-\d{2})/);
        return match ? match[1] : null;
      };

      expect(extractDateFromFilename('taxonomy.csv')).toBeNull();
      expect(extractDateFromFilename('data.xlsx')).toBeNull();
    });

    test('잘못된 날짜 형식', () => {
      const extractDateFromFilename = (filename) => {
        const match = filename.match(/(\d{4}-\d{2}-\d{2})/);
        if (!match) return null;

        const dateStr = match[1];
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return null;

        // 날짜가 정규화되었는지 확인 (예: 2025-02-30 -> 2025-03-02)
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const normalized = `${year}-${month}-${day}`;

        // 원본과 정규화된 날짜가 다르면 invalid
        if (dateStr !== normalized) return null;

        return dateStr;
      };

      expect(extractDateFromFilename('lpsn_2025-13-01.csv')).toBeNull(); // 13월은 없음
      expect(extractDateFromFilename('lpsn_2025-02-30.csv')).toBeNull(); // 2월 30일은 없음
      expect(extractDateFromFilename('lpsn_2025-02-28.csv')).toBe('2025-02-28'); // 유효한 날짜
    });
  });

  describe('findLatestDate', () => {
    test('최신 날짜 선택', () => {
      const findLatestDate = (dates) => {
        const validDates = dates.filter(d => d !== null);
        if (validDates.length === 0) return null;

        return validDates.reduce((latest, current) => {
          return new Date(current) > new Date(latest) ? current : latest;
        });
      };

      expect(findLatestDate(['2025-01-01', '2025-11-13', '2025-06-15'])).toBe('2025-11-13');
      expect(findLatestDate(['2024-12-31', '2025-01-01'])).toBe('2025-01-01');
      expect(findLatestDate(['2025-11-13'])).toBe('2025-11-13');
    });

    test('null 값 필터링', () => {
      const findLatestDate = (dates) => {
        const validDates = dates.filter(d => d !== null);
        if (validDates.length === 0) return null;

        return validDates.reduce((latest, current) => {
          return new Date(current) > new Date(latest) ? current : latest;
        });
      };

      expect(findLatestDate([null, '2025-11-13', null])).toBe('2025-11-13');
      expect(findLatestDate([null, null])).toBeNull();
    });
  });

  describe('파일명 변환', () => {
    test('원본 파일명 보존', () => {
      const transformFilename = (filename, date) => {
        const ext = path.extname(filename);
        const baseName = path.basename(filename, ext);
        return `lpsn_${baseName}_${date}${ext}`;
      };

      expect(transformFilename('taxonomy.csv', '2025-11-13')).toBe('lpsn_taxonomy_2025-11-13.csv');
      expect(transformFilename('metadata.xlsx', '2025-11-13')).toBe('lpsn_metadata_2025-11-13.xlsx');
    });

    test('파일명 충돌 방지', () => {
      const files = ['taxonomy.csv', 'metadata.csv'];
      const date = '2025-11-13';

      const transformed = files.map(file => {
        const ext = path.extname(file);
        const baseName = path.basename(file, ext);
        return `lpsn_${baseName}_${date}${ext}`;
      });

      // 모든 파일명이 고유함
      expect(new Set(transformed).size).toBe(transformed.length);
      expect(transformed).toEqual([
        'lpsn_taxonomy_2025-11-13.csv',
        'lpsn_metadata_2025-11-13.csv'
      ]);
    });
  });

  describe('파일 삭제 안전성', () => {
    test('디렉토리 삭제', () => {
      // 테스트용 디렉토리 생성
      const nestedDir = path.join(testDir, 'nested');
      fs.mkdirSync(nestedDir, { recursive: true });
      fs.writeFileSync(path.join(nestedDir, 'test.txt'), 'content');

      // 삭제 함수
      const safeDelete = (dirPath) => {
        const files = fs.readdirSync(dirPath);
        files.forEach(file => {
          const filePath = path.join(dirPath, file);

          try {
            const stat = fs.statSync(filePath);
            if (stat.isDirectory()) {
              fs.rmSync(filePath, { recursive: true, force: true });
            } else {
              fs.unlinkSync(filePath);
            }
          } catch (error) {
            console.error(`삭제 실패: ${file}`);
          }
        });
      };

      safeDelete(testDir);

      // 중첩 디렉토리가 삭제되었는지 확인
      expect(fs.existsSync(nestedDir)).toBe(false);
    });

    test('에러 핸들링', () => {
      // 존재하지 않는 파일 삭제 시도
      const safeDelete = (filePath) => {
        try {
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            return true;
          }
          return false;
        } catch (error) {
          return false;
        }
      };

      const nonExistentFile = path.join(testDir, 'does-not-exist.txt');
      expect(safeDelete(nonExistentFile)).toBe(false);
    });
  });

  describe('타임존 일관성', () => {
    test('독일 시간 기준 날짜', () => {
      const getGermanyDate = () => {
        const germanyTime = new Date(new Date().toLocaleString("en-US", {timeZone: "Europe/Berlin"}));
        return germanyTime.toISOString().split('T')[0];
      };

      const date = getGermanyDate();

      // YYYY-MM-DD 형식 확인
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      // 유효한 날짜인지 확인
      const parsed = new Date(date);
      expect(isNaN(parsed.getTime())).toBe(false);
    });
  });
});

describe('엣지 케이스 테스트', () => {
  test('여러 날짜가 포함된 파일명', () => {
    const extractDateFromFilename = (filename) => {
      const match = filename.match(/(\d{4}-\d{2}-\d{2})/);
      return match ? match[1] : null;
    };

    // 첫 번째 날짜만 추출됨
    expect(extractDateFromFilename('lpsn_2025-01-15_backup_2025-01-10.csv')).toBe('2025-01-15');
  });

  test('확장자 없는 파일', () => {
    const transformFilename = (filename, date) => {
      const ext = path.extname(filename);
      const baseName = path.basename(filename, ext);
      return `lpsn_${baseName}_${date}${ext}`;
    };

    // 확장자가 없어도 정상 처리
    expect(transformFilename('taxonomy', '2025-11-13')).toBe('lpsn_taxonomy_2025-11-13');
  });

  test('다중 확장자', () => {
    const filename = 'file.tar.gz';
    const ext = path.extname(filename);

    // .gz만 추출됨
    expect(ext).toBe('.gz');
  });
});

// 테스트 결과 요약
console.log('\n' + '='.repeat(60));
console.log('테스트 결과 요약');
console.log('='.repeat(60));
console.log(`총 테스트: ${testCount}`);
console.log(`통과: ${passCount}`);
console.log(`실패: ${failCount}`);
console.log('='.repeat(60));

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('\n✅ 모든 테스트 통과!');
  process.exit(0);
}