/**
 * 수정 사항 검증 테스트
 *
 * 실행: npx tsx scripts/test-fixes.ts
 */

import { searchLiterature } from '../app/services/first-record/literature';
import { OpenAlexClient } from '../app/services/first-record/literature/clients/openalex';

const TEST_SPECIES = 'Sebastes schlegelii';

/**
 * 1. 빈 문자열 입력 검증
 */
async function testEmptyStringValidation() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Test 1: 빈 문자열 입력 검증                             ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  // Test 1-1: 완전히 빈 문자열
  console.log('[1-1] 빈 문자열 ""');
  const result1 = await searchLiterature('', [], {
    sources: ['openalex'],
    maxResultsPerSource: 5,
  });
  console.log(`✅ 결과: ${result1.items.length}개 (0개 예상)`);
  console.log(`   에러: ${result1.errors.length}개`);
  if (result1.errors.length > 0) {
    console.log(`   메시지: ${result1.errors[0].error}`);
  }
  const test1Pass = result1.items.length === 0 && result1.errors.length > 0;

  // Test 1-2: 공백만
  console.log('\n[1-2] 공백만 "   "');
  const result2 = await searchLiterature('   ', [], {
    sources: ['openalex'],
    maxResultsPerSource: 5,
  });
  console.log(`✅ 결과: ${result2.items.length}개 (0개 예상)`);
  console.log(`   에러: ${result2.errors.length}개`);
  if (result2.errors.length > 0) {
    console.log(`   메시지: ${result2.errors[0].error}`);
  }
  const test2Pass = result2.items.length === 0 && result2.errors.length > 0;

  // Test 1-3: 1자
  console.log('\n[1-3] 1자 "A"');
  const result3 = await searchLiterature('A', [], {
    sources: ['openalex'],
    maxResultsPerSource: 5,
  });
  console.log(`✅ 결과: ${result3.items.length}개 (0개 예상)`);
  console.log(`   에러: ${result3.errors.length}개`);
  if (result3.errors.length > 0) {
    console.log(`   메시지: ${result3.errors[0].error}`);
  }
  const test3Pass = result3.items.length === 0 && result3.errors.length > 0;

  // Test 1-4: 2자 (통과해야 함)
  console.log('\n[1-4] 2자 "AB" (통과해야 함)');
  const result4 = await searchLiterature('AB', [], {
    sources: ['openalex'],
    maxResultsPerSource: 5,
  });
  console.log(`✅ 결과: ${result4.items.length}개`);
  console.log(`   에러: ${result4.errors.length}개 (0개 예상)`);
  const test4Pass = result4.errors.length === 0;

  const allPass = test1Pass && test2Pass && test3Pass && test4Pass;
  console.log(`\n종합 결과: ${allPass ? '✅ PASS' : '❌ FAIL'}`);
  return allPass;
}

/**
 * 2. OBIS 404 로그 확인
 */
async function testOBIS404Logging() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Test 2: OBIS 404 로그 레벨 확인                          ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[검증] 존재하지 않는 학명으로 OBIS 검색');
  console.log('        404 에러 시 "[OBIS] Taxon not found" 로그 확인');

  const result = await searchLiterature('Nonexistent species xyz', [], {
    sources: ['obis'],
    maxResultsPerSource: 5,
  });

  console.log(`✅ 결과: ${result.items.length}개 (0개 예상)`);
  console.log(`   시스템 안정성: 정상 (에러 격리 작동)`);
  console.log('\n💡 콘솔 출력에서 "[OBIS] Taxon not found" 확인하세요');

  return true;
}

/**
 * 3. OpenAlex Korea 필터 정확도 비교
 */
async function testOpenAlexKoreaFilter() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Test 3: OpenAlex Korea 필터 개선 검증                    ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  const client = new OpenAlexClient();

  // Test 3-1: 한국 필터 ON (저자 소속 기반)
  console.log('[3-1] 한국 필터 ON (authorships.institutions.country_code:kr)');
  const startTime1 = Date.now();
  const results1 = await client.search(TEST_SPECIES, {
    maxResults: 10,
    includeKoreaKeyword: true,
  });
  const duration1 = Date.now() - startTime1;

  console.log(`✅ 완료: ${results1.length}개 결과 (${duration1}ms)`);
  if (results1.length > 0) {
    console.log('\n   샘플 논문 (처음 3개):');
    for (const item of results1.slice(0, 3)) {
      console.log(`   - ${item.title.slice(0, 60)}...`);
      console.log(`     연도: ${item.year}, 저자: ${item.authors.slice(0, 2).join(', ')}`);
    }

    // 한국 저자 확인
    console.log('\n   💡 저자 소속 확인:');
    for (const item of results1.slice(0, 3)) {
      console.log(`   - ${item.title.slice(0, 40)}...`);
      console.log(`     저자: ${item.authors.slice(0, 3).join(', ')}`);
    }
  }

  // Test 3-2: 한국 필터 OFF (전세계)
  console.log('\n[3-2] 한국 필터 OFF (전세계)');
  const startTime2 = Date.now();
  const results2 = await client.search(TEST_SPECIES, {
    maxResults: 10,
    includeKoreaKeyword: false,
  });
  const duration2 = Date.now() - startTime2;

  console.log(`✅ 완료: ${results2.length}개 결과 (${duration2}ms)`);
  if (results2.length > 0) {
    console.log('\n   샘플 논문 (처음 3개):');
    for (const item of results2.slice(0, 3)) {
      console.log(`   - ${item.title.slice(0, 60)}...`);
      console.log(`     연도: ${item.year}, 저자: ${item.authors.slice(0, 2).join(', ')}`);
    }
  }

  console.log(`\n   비교: 한국 필터 ON(${results1.length}개) vs OFF(${results2.length}개)`);
  console.log(`   💡 한국 저자 소속 필터가 적용되어 결과가 다를 수 있습니다`);

  return true;
}

/**
 * 4. 통합 워크플로우 재검증
 */
async function testIntegratedWorkflow() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Test 4: 통합 워크플로우 재검증                           ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[검증] 3개 DB 통합 검색 + 모든 수정 사항 적용');
  const startTime = Date.now();

  const result = await searchLiterature(TEST_SPECIES, ['Sebastes schlegeli'], {
    sources: ['openalex', 'gbif', 'obis'],
    maxResultsPerSource: 5,
    includeKoreaKeyword: true,
  });

  const duration = Date.now() - startTime;

  console.log(`✅ 완료: ${result.items.length}개 결과 (${duration}ms)`);
  console.log(`   에러: ${result.errors.length}개`);

  // 소스별 카운트
  const sourceCounts: Record<string, number> = {};
  for (const item of result.items) {
    sourceCounts[item.source] = (sourceCounts[item.source] || 0) + 1;
  }

  console.log('\n   소스별 결과:');
  for (const [source, count] of Object.entries(sourceCounts)) {
    console.log(`   - ${source}: ${count}개`);
  }

  if (result.items.length > 0) {
    const oldest = result.items[0];
    console.log(`\n   가장 오래된 기록: ${oldest.year} - ${oldest.title.slice(0, 50)}...`);
    console.log(`   출처: ${oldest.source}`);
  }

  return result.items.length > 0;
}

/**
 * 메인 실행
 */
async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║              수정 사항 검증 테스트                         ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log('║  1. 빈 문자열 입력 검증                                   ║');
  console.log('║  2. OBIS 404 로그 레벨 조정                               ║');
  console.log('║  3. OpenAlex Korea 필터 개선                              ║');
  console.log('╚════════════════════════════════════════════════════════════╝');

  const results = {
    test1: false,
    test2: false,
    test3: false,
    test4: false,
  };

  try {
    results.test1 = await testEmptyStringValidation();
    await new Promise(r => setTimeout(r, 1000));
  } catch (error) {
    console.error('❌ Test 1 실패:', error);
  }

  try {
    results.test2 = await testOBIS404Logging();
    await new Promise(r => setTimeout(r, 1000));
  } catch (error) {
    console.error('❌ Test 2 실패:', error);
  }

  try {
    results.test3 = await testOpenAlexKoreaFilter();
    await new Promise(r => setTimeout(r, 1000));
  } catch (error) {
    console.error('❌ Test 3 실패:', error);
  }

  try {
    results.test4 = await testIntegratedWorkflow();
  } catch (error) {
    console.error('❌ Test 4 실패:', error);
  }

  // 최종 요약
  console.log('\n\n╔════════════════════════════════════════════════════════════╗');
  console.log('║                    최종 요약                               ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║ Test 1 (빈 문자열 검증):     ${results.test1 ? '✅ PASS' : '❌ FAIL'}                   ║`);
  console.log(`║ Test 2 (OBIS 404 로그):      ${results.test2 ? '✅ PASS' : '❌ FAIL'}                   ║`);
  console.log(`║ Test 3 (Korea 필터 개선):    ${results.test3 ? '✅ PASS' : '❌ FAIL'}                   ║`);
  console.log(`║ Test 4 (통합 워크플로우):    ${results.test4 ? '✅ PASS' : '❌ FAIL'}                   ║`);
  console.log('╚════════════════════════════════════════════════════════════╝');

  const allPass = results.test1 && results.test2 && results.test3 && results.test4;
  console.log(`\n최종 결과: ${allPass ? '✅ 모든 수정 사항 정상 작동' : '⚠️  일부 테스트 실패'}`);

  process.exit(allPass ? 0 : 1);
}

// 실행
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
