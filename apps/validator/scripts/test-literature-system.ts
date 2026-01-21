/**
 * 문헌 검색 시스템 통합 테스트
 *
 * 실행: npx tsx scripts/test-literature-system.ts
 */

import { searchLiterature, getAvailableSources } from '../app/services/first-record/literature';

// 테스트용 학명
const TEST_SPECIES = 'Sebastes schlegelii'; // 조피볼락
const TEST_SYNONYMS = ['Sebastichthys schlegeli', 'Sebastes schlegeli'];

interface TestResult {
  name: string;
  success: boolean;
  duration: number;
  itemCount?: number;
  sources?: Record<string, number>;
  error?: string;
}

/**
 * 1. 사용 가능한 소스 확인
 */
async function testAvailableSources(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 1: 사용 가능한 소스 확인');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const sources = getAvailableSources();
    console.log('✅ Available sources:', sources.join(', '));

    return {
      name: 'Available Sources',
      success: true,
      duration: Date.now() - startTime,
      itemCount: sources.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error:', errorMsg);
    return {
      name: 'Available Sources',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 2. 단일 소스 검색 (OpenAlex)
 */
async function testSingleSource(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 2: 단일 소스 검색 (OpenAlex)');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature(TEST_SPECIES, [], {
      sources: ['openalex'],
      maxResultsPerSource: 5,
      includeKoreaKeyword: true,
    });

    console.log(`✅ Found ${items.length} items from OpenAlex`);
    if (items.length > 0) {
      console.log('   Sample:', items[0].title.slice(0, 60) + '...');
      console.log('   Year:', items[0].year);
      console.log('   Has abstract:', !!items[0].abstract);
    }

    if (errors.length > 0) {
      console.warn('⚠️ Errors:', errors);
    }

    return {
      name: 'Single Source (OpenAlex)',
      success: items.length > 0,
      duration: Date.now() - startTime,
      itemCount: items.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error:', errorMsg);
    return {
      name: 'Single Source (OpenAlex)',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 3. 다중 소스 검색 (OpenAlex, GBIF, OBIS)
 */
async function testMultipleSources(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 3: 다중 소스 검색 (OpenAlex, GBIF, OBIS)');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature(TEST_SPECIES, TEST_SYNONYMS, {
      sources: ['openalex', 'gbif', 'obis'],
      maxResultsPerSource: 5,
      includeKoreaKeyword: true,
    });

    // 소스별 카운트
    const sourceCounts: Record<string, number> = {};
    for (const item of items) {
      sourceCounts[item.source] = (sourceCounts[item.source] || 0) + 1;
    }

    console.log(`✅ Found ${items.length} total items`);
    console.log('   Source breakdown:');
    for (const [source, count] of Object.entries(sourceCounts)) {
      console.log(`   - ${source}: ${count} items`);
    }

    // 가장 오래된 기록 표시
    if (items.length > 0) {
      const oldest = items[0]; // 이미 연도순 정렬됨
      console.log(`   Oldest record: ${oldest.year} - ${oldest.title.slice(0, 50)}...`);
      console.log(`   Source: ${oldest.source}`);
    }

    if (errors.length > 0) {
      console.warn('⚠️ Errors:');
      for (const err of errors) {
        console.warn(`   - ${err.source}: ${err.error}`);
      }
    }

    return {
      name: 'Multiple Sources',
      success: items.length > 0,
      duration: Date.now() - startTime,
      itemCount: items.length,
      sources: sourceCounts,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error:', errorMsg);
    return {
      name: 'Multiple Sources',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 4. 연도 필터 테스트
 */
async function testYearFilter(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 4: 연도 필터 (1980-2000)');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature(TEST_SPECIES, [], {
      sources: ['openalex'],
      maxResultsPerSource: 10,
      yearFrom: 1980,
      yearTo: 2000,
    });

    console.log(`✅ Found ${items.length} items (1980-2000)`);
    if (items.length > 0) {
      const years = items.map(i => i.year).filter(Boolean);
      console.log(`   Year range: ${Math.min(...(years as number[]))} - ${Math.max(...(years as number[]))}`);
    }

    if (errors.length > 0) {
      console.warn('⚠️ Errors:', errors);
    }

    return {
      name: 'Year Filter',
      success: true,
      duration: Date.now() - startTime,
      itemCount: items.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error:', errorMsg);
    return {
      name: 'Year Filter',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 5. 이명 검색 테스트
 */
async function testSynonymSearch(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 5: 이명 검색');
  console.log('========================================');

  const startTime = Date.now();
  try {
    const { items, errors } = await searchLiterature(TEST_SPECIES, TEST_SYNONYMS, {
      sources: ['openalex'],
      maxResultsPerSource: 3,
    });

    // 어떤 학명으로 검색되었는지 확인
    const searchedNames = new Set(items.map(i => i.searchedName));
    console.log(`✅ Found ${items.length} items using ${searchedNames.size} names`);
    console.log('   Searched names:', Array.from(searchedNames).join(', '));

    if (errors.length > 0) {
      console.warn('⚠️ Errors:', errors);
    }

    return {
      name: 'Synonym Search',
      success: items.length > 0,
      duration: Date.now() - startTime,
      itemCount: items.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error:', errorMsg);
    return {
      name: 'Synonym Search',
      success: false,
      duration: Date.now() - startTime,
      error: errorMsg,
    };
  }
}

/**
 * 6. 중복 제거 테스트
 */
async function testDeduplication(): Promise<TestResult> {
  console.log('\n========================================');
  console.log('Test 6: 중복 제거');
  console.log('========================================');

  const startTime = Date.now();
  try {
    // 같은 학명을 이명으로도 추가 (의도적으로 중복 생성)
    const { items, errors } = await searchLiterature(TEST_SPECIES, [TEST_SPECIES], {
      sources: ['openalex'],
      maxResultsPerSource: 5,
    });

    console.log(`✅ Found ${items.length} unique items (중복 제거됨)`);

    // ID 중복 체크
    const ids = items.map(i => i.id);
    const uniqueIds = new Set(ids);
    console.log(`   Total IDs: ${ids.length}, Unique IDs: ${uniqueIds.size}`);
    console.log(`   ✅ Deduplication ${ids.length === uniqueIds.size ? 'working' : 'FAILED'}`);

    if (errors.length > 0) {
      console.warn('⚠️ Errors:', errors);
    }

    return {
      name: 'Deduplication',
      success: ids.length === uniqueIds.size,
      duration: Date.now() - startTime,
      itemCount: items.length,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Error:', errorMsg);
    return {
      name: 'Deduplication',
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
  console.log('║     Literature Search System Integration Test             ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║ Test Species: ${TEST_SPECIES.padEnd(43)}║`);
  console.log('╚════════════════════════════════════════════════════════════╝');

  const results: TestResult[] = [];

  // 순차 실행 (Rate limiting 존중)
  results.push(await testAvailableSources());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testSingleSource());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testMultipleSources());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testYearFilter());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testSynonymSearch());
  await new Promise(r => setTimeout(r, 1000));

  results.push(await testDeduplication());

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

  // 종료 코드
  process.exit(failed > 0 ? 1 : 0);
}

// 실행
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
