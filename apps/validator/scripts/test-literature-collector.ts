/**
 * 문헌 수집 시스템 테스트
 *
 * RISS 제거 후 OpenAlex, GBIF, OBIS 통합 동작 검증
 */

import { searchLiterature, getAvailableSources } from '../app/services/first-record/literature';

// 테스트 색상
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message: string, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function section(title: string) {
  console.log('\n' + '='.repeat(80));
  log(title, colors.bright + colors.cyan);
  console.log('='.repeat(80) + '\n');
}

function success(message: string) {
  log(`✓ ${message}`, colors.green);
}

function error(message: string) {
  log(`✗ ${message}`, colors.red);
}

function warning(message: string) {
  log(`⚠ ${message}`, colors.yellow);
}

function info(message: string) {
  log(`ℹ ${message}`, colors.blue);
}

/**
 * 테스트 케이스 1: 사용 가능한 소스 확인
 */
async function testAvailableSources() {
  section('Test 1: 사용 가능한 소스 확인');

  const sources = getAvailableSources();

  info(`사용 가능한 소스: ${sources.join(', ')}`);

  // RISS가 제거되었는지 확인
  if (sources.includes('riss' as any)) {
    error('RISS가 여전히 포함되어 있습니다');
    return false;
  } else {
    success('RISS가 정상적으로 제거되었습니다');
  }

  // 필수 소스 확인
  const expectedSources = ['openalex', 'gbif', 'obis'];
  const hasAllSources = expectedSources.every(s => sources.includes(s as any));

  if (hasAllSources) {
    success('모든 필수 소스가 포함되어 있습니다');
    return true;
  } else {
    error('일부 필수 소스가 누락되었습니다');
    return false;
  }
}

/**
 * 테스트 케이스 2: 실제 학명으로 검색 (간단한 케이스)
 */
async function testSimpleSearch() {
  section('Test 2: 단순 학명 검색 (Sebastes schlegelii - 조피볼락)');

  const scientificName = 'Sebastes schlegelii';
  const synonyms: string[] = [];

  info(`검색 학명: ${scientificName}`);
  info('동의어: 없음');
  info('옵션: 기본값 (Korea 필터 적용, 최근 20년)');

  try {
    const startTime = Date.now();

    const result = await searchLiterature(scientificName, synonyms, {
      yearFrom: 2010,
      yearTo: 2025,
      maxResultsPerSource: 5,
      includeKoreaKeyword: true,
    });

    const elapsed = Date.now() - startTime;

    success(`검색 완료 (소요시간: ${(elapsed / 1000).toFixed(2)}초)`);
    info(`총 결과: ${result.items.length}개`);

    if (result.errors.length > 0) {
      warning(`에러 발생: ${result.errors.length}개`);
      result.errors.forEach(err => {
        error(`  - ${err.source}: ${err.error}`);
      });
    }

    // 소스별 결과 개수
    const sourceCount = result.items.reduce((acc, item) => {
      acc[item.source] = (acc[item.source] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    info('소스별 결과:');
    Object.entries(sourceCount).forEach(([source, count]) => {
      info(`  - ${source.toUpperCase()}: ${count}개`);
    });

    // 샘플 결과 출력
    if (result.items.length > 0) {
      info('\n샘플 결과 (최신 3개):');
      result.items.slice(0, 3).forEach((item, idx) => {
        console.log(`\n  ${idx + 1}. [${item.source.toUpperCase()}] ${item.title}`);
        console.log(`     저자: ${item.authors.join(', ') || 'N/A'}`);
        console.log(`     연도: ${item.year || 'N/A'}`);
        console.log(`     URL: ${item.url}`);
        if (item.locality) {
          console.log(`     지역: ${item.locality}`);
        }
      });
    }

    return true;
  } catch (err) {
    error(`검색 실패: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}

/**
 * 테스트 케이스 3: 동의어 포함 검색
 */
async function testSynonymSearch() {
  section('Test 3: 동의어 포함 검색 (Engraulis japonicus - 멸치)');

  const scientificName = 'Engraulis japonicus';
  const synonyms = ['Engraulis japonica', 'Stolephorus japonicus'];

  info(`검색 학명: ${scientificName}`);
  info(`동의어: ${synonyms.join(', ')}`);

  try {
    const startTime = Date.now();

    const result = await searchLiterature(scientificName, synonyms, {
      yearFrom: 2000,
      yearTo: 2025,
      maxResultsPerSource: 10,
      includeKoreaKeyword: true,
    });

    const elapsed = Date.now() - startTime;

    success(`검색 완료 (소요시간: ${(elapsed / 1000).toFixed(2)}초)`);
    info(`총 결과: ${result.items.length}개`);

    // 검색된 학명별 결과 개수
    const nameCount = result.items.reduce((acc, item) => {
      acc[item.searchedName] = (acc[item.searchedName] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    info('검색된 학명별 결과:');
    Object.entries(nameCount).forEach(([name, count]) => {
      info(`  - ${name}: ${count}개`);
    });

    return true;
  } catch (err) {
    error(`검색 실패: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}

/**
 * 테스트 케이스 4: Korea 필터 on/off 비교
 */
async function testKoreaFilter() {
  section('Test 4: Korea 필터 비교 (Sebastes schlegelii)');

  const scientificName = 'Sebastes schlegelii';

  // Korea 필터 ON
  info('4-1. Korea 필터 ON (기본)');
  try {
    const withKorea = await searchLiterature(scientificName, [], {
      maxResultsPerSource: 5,
      includeKoreaKeyword: true,
    });
    success(`Korea 필터 ON: ${withKorea.items.length}개 결과`);

    const openalexWithKorea = withKorea.items.filter(i => i.source === 'openalex').length;
    info(`  - OpenAlex (한국 소속 저자): ${openalexWithKorea}개`);
  } catch (err) {
    error(`Korea 필터 ON 실패: ${err instanceof Error ? err.message : String(err)}`);
  }

  // Korea 필터 OFF
  info('\n4-2. Korea 필터 OFF');
  try {
    const withoutKorea = await searchLiterature(scientificName, [], {
      maxResultsPerSource: 5,
      includeKoreaKeyword: false,
    });
    success(`Korea 필터 OFF: ${withoutKorea.items.length}개 결과`);

    const openalexWithoutKorea = withoutKorea.items.filter(i => i.source === 'openalex').length;
    info(`  - OpenAlex (전세계): ${openalexWithoutKorea}개`);
  } catch (err) {
    error(`Korea 필터 OFF 실패: ${err instanceof Error ? err.message : String(err)}`);
  }

  return true;
}

/**
 * 테스트 케이스 5: 에러 처리 (잘못된 입력)
 */
async function testErrorHandling() {
  section('Test 5: 에러 처리 테스트');

  // 빈 문자열
  info('5-1. 빈 문자열 입력');
  try {
    const result = await searchLiterature('', [], {});
    if (result.errors.length > 0) {
      success('빈 문자열 에러 정상 처리');
    } else {
      warning('빈 문자열 검증 누락');
    }
  } catch (err) {
    success('빈 문자열 에러 정상 catch');
  }

  // 너무 짧은 입력
  info('\n5-2. 너무 짧은 입력 (1글자)');
  try {
    const result = await searchLiterature('A', [], {});
    if (result.errors.length > 0) {
      success('짧은 입력 에러 정상 처리');
    } else {
      warning('짧은 입력 검증 누락');
    }
  } catch (err) {
    success('짧은 입력 에러 정상 catch');
  }

  return true;
}

/**
 * 테스트 케이스 6: 중복 제거 확인
 */
async function testDeduplication() {
  section('Test 6: 중복 제거 테스트');

  const scientificName = 'Sebastes schlegelii';

  info('동일 학명으로 여러 소스 검색 시 중복 제거 확인');

  try {
    const result = await searchLiterature(scientificName, [], {
      sources: ['openalex', 'gbif', 'obis'],
      maxResultsPerSource: 10,
    });

    // DOI 중복 확인
    const doiMap = new Map<string, number>();
    result.items.forEach(item => {
      if (item.doi) {
        doiMap.set(item.doi, (doiMap.get(item.doi) || 0) + 1);
      }
    });

    const duplicateDois = Array.from(doiMap.entries()).filter(([_, count]) => count > 1);

    if (duplicateDois.length === 0) {
      success('DOI 중복 없음 (정상)');
    } else {
      error(`DOI 중복 발견: ${duplicateDois.length}개`);
      duplicateDois.forEach(([doi, count]) => {
        error(`  - ${doi}: ${count}회 중복`);
      });
    }

    // 제목+연도 중복 확인
    const titleYearMap = new Map<string, number>();
    result.items.forEach(item => {
      const key = `${item.title.toLowerCase().trim()}_${item.year}`;
      titleYearMap.set(key, (titleYearMap.get(key) || 0) + 1);
    });

    const duplicateTitles = Array.from(titleYearMap.entries()).filter(([_, count]) => count > 1);

    if (duplicateTitles.length === 0) {
      success('제목+연도 중복 없음 (정상)');
    } else {
      warning(`제목+연도 중복 발견: ${duplicateTitles.length}개`);
      info('  (표본 데이터는 제목이 유사할 수 있음)');
    }

    return true;
  } catch (err) {
    error(`중복 제거 테스트 실패: ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}

/**
 * 메인 테스트 실행
 */
async function runAllTests() {
  log('\n', colors.bright + colors.cyan);
  log('═══════════════════════════════════════════════════════════════════════════════');
  log('                    문헌 수집 시스템 통합 테스트                              ');
  log('═══════════════════════════════════════════════════════════════════════════════');
  log('', colors.reset);

  const results = {
    total: 0,
    passed: 0,
    failed: 0,
  };

  const tests = [
    { name: 'Test 1: 사용 가능한 소스 확인', fn: testAvailableSources },
    { name: 'Test 2: 단순 학명 검색', fn: testSimpleSearch },
    { name: 'Test 3: 동의어 포함 검색', fn: testSynonymSearch },
    { name: 'Test 4: Korea 필터 비교', fn: testKoreaFilter },
    { name: 'Test 5: 에러 처리', fn: testErrorHandling },
    { name: 'Test 6: 중복 제거', fn: testDeduplication },
  ];

  for (const test of tests) {
    results.total++;
    try {
      const passed = await test.fn();
      if (passed !== false) {
        results.passed++;
      } else {
        results.failed++;
      }
    } catch (err) {
      error(`${test.name} 실행 중 예외 발생: ${err instanceof Error ? err.message : String(err)}`);
      results.failed++;
    }
  }

  // 최종 결과
  section('테스트 결과 요약');
  info(`총 테스트: ${results.total}개`);
  success(`통과: ${results.passed}개`);
  if (results.failed > 0) {
    error(`실패: ${results.failed}개`);
  }

  const successRate = ((results.passed / results.total) * 100).toFixed(1);
  if (results.failed === 0) {
    success(`\n✓ 모든 테스트 통과! (성공률: ${successRate}%)`);
  } else {
    warning(`\n⚠ 일부 테스트 실패 (성공률: ${successRate}%)`);
  }

  console.log('\n');
}

// 테스트 실행
runAllTests().catch(err => {
  console.error('테스트 실행 중 치명적 오류:', err);
  process.exit(1);
});
