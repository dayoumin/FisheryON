/**
 * 중복 제거 개선 사항 테스트
 *
 * 실행: npx tsx scripts/test-deduplication-improvements.ts
 */

import { searchLiterature } from '../app/services/first-record/literature';

/**
 * 1. DOI 기반 중복 제거 테스트
 */
async function testDOIDeduplication() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Test 1: DOI 기반 중복 제거                               ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[검증] 같은 논문을 다른 이명으로 검색해도 DOI로 중복 제거');

  const result = await searchLiterature(
    'Sebastes schlegelii',
    ['Sebastes schlegeli', 'Sebastes schlegelii'], // 의도적 중복
    {
      sources: ['openalex'],
      maxResultsPerSource: 10,
    }
  );

  console.log(`✅ 총 결과: ${result.items.length}개`);

  // DOI 있는 항목 중복 체크
  const itemsWithDOI = result.items.filter(item => item.doi);
  const uniqueDOIs = new Set(itemsWithDOI.map(item => item.doi));

  console.log(`   DOI 있는 항목: ${itemsWithDOI.length}개`);
  console.log(`   고유 DOI: ${uniqueDOIs.size}개`);
  console.log(`   중복 제거 성공: ${itemsWithDOI.length === uniqueDOIs.size ? '✅' : '❌'}`);

  if (itemsWithDOI.length > 0) {
    console.log('\n   샘플 DOI (처음 3개):');
    for (const item of itemsWithDOI.slice(0, 3)) {
      console.log(`   - ${item.doi}`);
      console.log(`     ${item.title.slice(0, 60)}...`);
    }
  }

  return itemsWithDOI.length === uniqueDOIs.size;
}

/**
 * 2. URL 기반 중복 제거 테스트
 */
async function testURLDeduplication() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Test 2: URL 기반 중복 제거                               ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[검증] 같은 표본을 여러 이름으로 검색해도 URL로 중복 제거');

  const result = await searchLiterature(
    'Sebastes schlegelii',
    ['Sebastes schlegeli'],
    {
      sources: ['gbif', 'obis'],
      maxResultsPerSource: 10,
    }
  );

  console.log(`✅ 총 결과: ${result.items.length}개`);

  // URL 중복 체크
  const normalizeUrl = (url: string) =>
    url.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');

  const normalizedUrls = result.items.map(item => normalizeUrl(item.url));
  const uniqueUrls = new Set(normalizedUrls);

  console.log(`   전체 URL: ${normalizedUrls.length}개`);
  console.log(`   고유 URL: ${uniqueUrls.size}개`);
  console.log(`   중복 제거 성공: ${normalizedUrls.length === uniqueUrls.size ? '✅' : '❌'}`);

  // 소스별 분포
  const sourceCounts: Record<string, number> = {};
  for (const item of result.items) {
    sourceCounts[item.source] = (sourceCounts[item.source] || 0) + 1;
  }

  console.log('\n   소스별 결과:');
  for (const [source, count] of Object.entries(sourceCounts)) {
    console.log(`   - ${source}: ${count}개`);
  }

  return normalizedUrls.length === uniqueUrls.size;
}

/**
 * 3. 제목+연도 fallback 테스트
 */
async function testTitleYearFallback() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Test 3: 제목+연도 Fallback 중복 제거                    ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[검증] DOI/URL 없는 경우 제목+연도로 중복 제거');

  const result = await searchLiterature(
    'Sebastes schlegelii',
    ['Sebastes schlegeli'],
    {
      sources: ['openalex', 'gbif'],
      maxResultsPerSource: 5,
    }
  );

  console.log(`✅ 총 결과: ${result.items.length}개`);

  // 제목+연도 조합으로 중복 체크
  const titleYearCombos = result.items.map(
    item => `${item.title.toLowerCase().trim()}|${item.year || 'null'}`
  );
  const uniqueCombos = new Set(titleYearCombos);

  console.log(`   전체 제목+연도 조합: ${titleYearCombos.length}개`);
  console.log(`   고유 조합: ${uniqueCombos.size}개`);
  console.log(`   중복 제거 성공: ${titleYearCombos.length === uniqueCombos.size ? '✅' : '❌'}`);

  // DOI 없는 항목 확인
  const itemsWithoutDOI = result.items.filter(item => !item.doi);
  console.log(`\n   DOI 없는 항목: ${itemsWithoutDOI.length}개`);
  if (itemsWithoutDOI.length > 0) {
    console.log('   샘플 (처음 3개):');
    for (const item of itemsWithoutDOI.slice(0, 3)) {
      console.log(`   - [${item.source}] ${item.title.slice(0, 50)}... (${item.year})`);
    }
  }

  return titleYearCombos.length === uniqueCombos.size;
}

/**
 * 4. 종합 중복 제거 스트레스 테스트
 */
async function testComprehensiveDeduplication() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Test 4: 종합 중복 제거 (3개 DB + 이명)                  ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[검증] 모든 소스 + 여러 이명 검색 시 중복 제거 정확도');

  const result = await searchLiterature(
    'Sebastes schlegelii',
    [
      'Sebastes schlegeli',
      'Sebastichthys schlegeli',
      'Sebastes schlegelii', // 의도적 중복
    ],
    {
      sources: ['openalex', 'gbif', 'obis'],
      maxResultsPerSource: 10,
    }
  );

  console.log(`✅ 총 결과: ${result.items.length}개`);
  console.log(`   검색 소스: 3개 (OpenAlex, GBIF, OBIS)`);
  console.log(`   검색 이명: 4개 (유효명 + 이명 3개)`);

  // 다양한 방법으로 중복 체크
  const checks = {
    doi: 0,
    url: 0,
    titleYear: 0,
  };

  // DOI 중복 체크
  const itemsWithDOI = result.items.filter(item => item.doi);
  const uniqueDOIs = new Set(itemsWithDOI.map(item => item.doi));
  checks.doi = itemsWithDOI.length === uniqueDOIs.size ? 1 : 0;

  // URL 중복 체크
  const normalizeUrl = (url: string) =>
    url.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
  const normalizedUrls = result.items.map(item => normalizeUrl(item.url));
  const uniqueUrls = new Set(normalizedUrls);
  checks.url = normalizedUrls.length === uniqueUrls.size ? 1 : 0;

  // 제목+연도 중복 체크
  const titleYearCombos = result.items.map(
    item => `${item.title.toLowerCase().trim()}|${item.year || 'null'}`
  );
  const uniqueCombos = new Set(titleYearCombos);
  checks.titleYear = titleYearCombos.length === uniqueCombos.size ? 1 : 0;

  console.log('\n   중복 체크 결과:');
  console.log(`   - DOI 기반: ${checks.doi ? '✅' : '❌'} (${uniqueDOIs.size}/${itemsWithDOI.length}개 고유)`);
  console.log(`   - URL 기반: ${checks.url ? '✅' : '❌'} (${uniqueUrls.size}/${normalizedUrls.length}개 고유)`);
  console.log(`   - 제목+연도: ${checks.titleYear ? '✅' : '❌'} (${uniqueCombos.size}/${titleYearCombos.length}개 고유)`);

  // 소스별 분포
  const sourceCounts: Record<string, number> = {};
  for (const item of result.items) {
    sourceCounts[item.source] = (sourceCounts[item.source] || 0) + 1;
  }

  console.log('\n   소스별 결과:');
  for (const [source, count] of Object.entries(sourceCounts)) {
    console.log(`   - ${source}: ${count}개`);
  }

  return Boolean(checks.doi && checks.url && checks.titleYear);
}

/**
 * 메인 실행
 */
async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║        중복 제거 개선 사항 검증 테스트                    ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log('║  DOI → URL → 제목+연도 우선순위 검증                     ║');
  console.log('╚════════════════════════════════════════════════════════════╝');

  const results = {
    test1: false,
    test2: false,
    test3: false,
    test4: false,
  };

  try {
    results.test1 = await testDOIDeduplication();
    await new Promise(r => setTimeout(r, 1000));
  } catch (error) {
    console.error('❌ Test 1 실패:', error);
  }

  try {
    results.test2 = await testURLDeduplication();
    await new Promise(r => setTimeout(r, 1000));
  } catch (error) {
    console.error('❌ Test 2 실패:', error);
  }

  try {
    results.test3 = await testTitleYearFallback();
    await new Promise(r => setTimeout(r, 1000));
  } catch (error) {
    console.error('❌ Test 3 실패:', error);
  }

  try {
    results.test4 = await testComprehensiveDeduplication();
  } catch (error) {
    console.error('❌ Test 4 실패:', error);
  }

  // 최종 요약
  console.log('\n\n╔════════════════════════════════════════════════════════════╗');
  console.log('║                    최종 요약                               ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║ Test 1 (DOI 중복 제거):       ${results.test1 ? '✅ PASS' : '❌ FAIL'}                   ║`);
  console.log(`║ Test 2 (URL 중복 제거):       ${results.test2 ? '✅ PASS' : '❌ FAIL'}                   ║`);
  console.log(`║ Test 3 (제목+연도 Fallback):  ${results.test3 ? '✅ PASS' : '❌ FAIL'}                   ║`);
  console.log(`║ Test 4 (종합 스트레스):       ${results.test4 ? '✅ PASS' : '❌ FAIL'}                   ║`);
  console.log('╚════════════════════════════════════════════════════════════╝');

  const allPass = results.test1 && results.test2 && results.test3 && results.test4;
  console.log(`\n최종 결과: ${allPass ? '✅ 모든 중복 제거 개선 정상 작동' : '⚠️  일부 테스트 실패'}`);

  process.exit(allPass ? 0 : 1);
}

// 실행
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
