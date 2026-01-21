/**
 * 엣지 케이스 및 에러 상황 테스트
 *
 * 실행: npx tsx scripts/test-edge-cases.ts
 */

import { searchLiterature } from '../app/services/first-record/literature';

interface TestResult {
  name: string;
  success: boolean;
  duration: number;
  error?: string;
  itemCount?: number;
  errorCount?: number;
}

/**
 * 1. 존재하지 않는 학명
 */
async function testInvalidSpeciesName(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 1: 존재하지 않는 학명');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature(
      'Fake species name that does not exist',
      [],
      {
        sources: ['openalex', 'gbif', 'obis'],
        maxResultsPerSource: 5,
      }
    );

    console.log(`✅ 검색 완료 (시스템 안정성 확인)`);
    console.log(`   결과: ${items.length}개`);
    console.log(`   에러: ${errors.length}개 소스에서 발생`);

    if (errors.length > 0) {
      console.log('   에러 상세:');
      for (const err of errors) {
        console.log(`   - ${err.source}: ${err.error.slice(0, 50)}...`);
      }
    }

    return {
      name: 'Invalid Species Name',
      success: true, // 시스템이 중단되지 않으면 성공
      duration: Date.now() - startTime,
      itemCount: items.length,
      errorCount: errors.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ 시스템 에러:', errorMsg);
    return {
      name: 'Invalid Species Name',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 2. 특수문자가 포함된 학명
 */
async function testSpecialCharacters(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 2: 특수문자 포함 학명');
  console.log('========================================');

  const startTime = Date.now();
  const testNames = [
    'Sebastes schlegelii (Hilgendorf, 1880)', // 괄호 포함
    'Sebastes × schlegelii', // 하이브리드 표시
    'Sebastes schlegelii var. koreanensis', // 변종
  ];

  try {
    for (const name of testNames) {
      console.log(`\n테스트: "${name}"`);
      const { items, errors } = await searchLiterature(name, [], {
        sources: ['openalex'],
        maxResultsPerSource: 3,
      });

      console.log(`   결과: ${items.length}개, 에러: ${errors.length}개`);
      await new Promise(r => setTimeout(r, 500));
    }

    return {
      name: 'Special Characters',
      success: true,
      duration: Date.now() - startTime,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ 에러:', errorMsg);
    return {
      name: 'Special Characters',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 3. 매우 오래된 연도 검색 (경계값)
 */
async function testOldYearRange(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 3: 오래된 연도 범위 (1700-1800)');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature(
      'Sebastes schlegelii',
      [],
      {
        sources: ['openalex', 'gbif'],
        maxResultsPerSource: 10,
        yearFrom: 1700,
        yearTo: 1800,
      }
    );

    console.log(`✅ 검색 완료`);
    console.log(`   결과: ${items.length}개`);

    if (items.length > 0) {
      const years = items.map(i => i.year).filter(Boolean) as number[];
      console.log(`   연도 범위: ${Math.min(...years)} - ${Math.max(...years)}`);
      const inRange = years.every(y => y >= 1700 && y <= 1800);
      console.log(`   필터 준수: ${inRange ? '✅ YES' : '❌ NO'}`);
    } else {
      console.log('   해당 기간 기록 없음 (정상)');
    }

    return {
      name: 'Old Year Range',
      success: true,
      duration: Date.now() - startTime,
      itemCount: items.length,
      errorCount: errors.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ 에러:', errorMsg);
    return {
      name: 'Old Year Range',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 4. 미래 연도 검색 (경계값)
 */
async function testFutureYear(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 4: 미래 연도 (2030-2050)');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature(
      'Sebastes schlegelii',
      [],
      {
        sources: ['openalex'],
        maxResultsPerSource: 10,
        yearFrom: 2030,
        yearTo: 2050,
      }
    );

    console.log(`✅ 검색 완료`);
    console.log(`   결과: ${items.length}개 (0개 예상)`);

    if (items.length > 0) {
      console.warn('   ⚠️  미래 연도에 결과 존재 (데이터 품질 이슈 가능)');
    }

    return {
      name: 'Future Year',
      success: items.length === 0, // 미래엔 결과가 없어야 정상
      duration: Date.now() - startTime,
      itemCount: items.length,
      errorCount: errors.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ 에러:', errorMsg);
    return {
      name: 'Future Year',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 5. 빈 문자열 처리
 */
async function testEmptyString(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 5: 빈 문자열 입력');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature('', [], {
      sources: ['openalex'],
      maxResultsPerSource: 5,
    });

    console.log(`✅ 검색 완료`);
    console.log(`   결과: ${items.length}개`);
    console.log(`   에러: ${errors.length}개`);

    return {
      name: 'Empty String',
      success: true,
      duration: Date.now() - startTime,
      itemCount: items.length,
      errorCount: errors.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.log(`✅ 예상된 에러 처리: ${errorMsg.slice(0, 60)}`);
    return {
      name: 'Empty String',
      success: true, // 적절히 에러 처리하면 성공
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 6. 매우 긴 학명 (100자+)
 */
async function testVeryLongName(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 6: 매우 긴 학명 (100자+)');
  console.log('========================================');

  const startTime = Date.now();
  const longName = 'Sebastes ' + 'x'.repeat(100);

  try {
    const { items, errors } = await searchLiterature(longName, [], {
      sources: ['openalex'],
      maxResultsPerSource: 5,
    });

    console.log(`✅ 검색 완료 (시스템 안정성 확인)`);
    console.log(`   결과: ${items.length}개`);

    return {
      name: 'Very Long Name',
      success: true,
      duration: Date.now() - startTime,
      itemCount: items.length,
      errorCount: errors.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ 에러:', errorMsg);
    return {
      name: 'Very Long Name',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 7. 단일 소스만 선택하고 해당 소스 실패
 */
async function testSingleSourceFailure(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 7: 단일 소스 선택 + 잘못된 학명 (최악의 시나리오)');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature('Nonexistent species xyz', [], {
      sources: ['openalex'], // 단일 소스만
      maxResultsPerSource: 5,
    });

    console.log(`✅ 검색 완료 (시스템 안정성 확인)`);
    console.log(`   결과: ${items.length}개 (0개 예상)`);
    console.log(`   에러: ${errors.length}개`);

    // 결과가 0개여도 시스템이 안정적이면 성공
    return {
      name: 'Single Source Failure',
      success: true,
      duration: Date.now() - startTime,
      itemCount: items.length,
      errorCount: errors.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ 시스템 에러:', errorMsg);
    return {
      name: 'Single Source Failure',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 8. 중복 이명 (같은 이명 여러 번)
 */
async function testDuplicateSynonyms(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 8: 중복 이명 처리');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const duplicateSynonyms = [
      'Sebastes schlegelii',
      'Sebastes schlegelii', // 중복
      'Sebastes schlegeli',
      'Sebastes schlegeli', // 중복
    ];

    const { items, errors } = await searchLiterature('Sebastes schlegelii', duplicateSynonyms, {
      sources: ['openalex'],
      maxResultsPerSource: 5,
    });

    console.log(`✅ 검색 완료`);
    console.log(`   결과: ${items.length}개`);

    // ID 중복 체크
    const ids = items.map(i => i.id);
    const uniqueIds = new Set(ids);
    const hasNoDuplicates = ids.length === uniqueIds.size;

    console.log(`   중복 제거: ${hasNoDuplicates ? '✅ 작동' : '❌ 실패'}`);

    return {
      name: 'Duplicate Synonyms',
      success: hasNoDuplicates,
      duration: Date.now() - startTime,
      itemCount: items.length,
      errorCount: errors.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ 에러:', errorMsg);
    return {
      name: 'Duplicate Synonyms',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 메인 실행
 */
async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║        Edge Cases & Error Handling Test Suite            ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log('║  시스템 안정성 및 엣지 케이스 처리 검증                   ║');
  console.log('╚════════════════════════════════════════════════════════════╝');

  const results: TestResult[] = [];

  // 순차 실행 (Rate limiting 존중)
  results.push(await testInvalidSpeciesName());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testSpecialCharacters());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testOldYearRange());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testFutureYear());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testEmptyString());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testVeryLongName());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testSingleSourceFailure());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testDuplicateSynonyms());

  // 결과 요약
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║                     Test Summary                           ║');
  console.log('╠════════════════════════════════════════════════════════════╣');

  for (const result of results) {
    const status = result.success ? '✅' : '❌';
    const name = result.name.padEnd(25);
    const duration = `${result.duration}ms`.padEnd(8);
    const items = result.itemCount !== undefined ? `${result.itemCount} items` : 'N/A';
    console.log(`║ ${status} ${name} ${duration} ${items.padEnd(15)}║`);
  }

  console.log('╚════════════════════════════════════════════════════════════╝');

  // 통계
  const passed = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

  console.log(`\nTotal: ${passed} passed, ${failed} failed`);
  console.log(`Duration: ${(totalDuration / 1000).toFixed(2)}s`);

  // 실패한 테스트 상세
  if (failed > 0) {
    console.log('\n⚠️  실패한 테스트:');
    for (const result of results.filter(r => !r.success)) {
      console.log(`   - ${result.name}: ${result.error}`);
    }
  }

  // 종료 코드
  process.exit(failed > 0 ? 1 : 0);
}

// 실행
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
