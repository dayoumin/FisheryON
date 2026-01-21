/**
 * 성능 분석 테스트
 *
 * 실행: npx tsx scripts/test-performance.ts
 */

import { OpenAlexClient } from '../app/services/first-record/literature/clients/openalex';
import { GBIFClient } from '../app/services/first-record/literature/clients/gbif';
import { OBISClient } from '../app/services/first-record/literature/clients/obis';
import { searchLiterature } from '../app/services/first-record/literature';

const TEST_SPECIES = 'Sebastes schlegelii';

/**
 * 1. 각 클라이언트 순수 속도 측정
 */
async function testIndividualClientSpeed() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  각 클라이언트 순수 속도 측정                             ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  // OpenAlex
  console.log('[1] OpenAlex 클라이언트');
  const openAlexClient = new OpenAlexClient();
  const t1 = Date.now();
  const openAlexResults = await openAlexClient.search(TEST_SPECIES, { maxResults: 10 });
  const openAlexTime = Date.now() - t1;
  console.log(`   ✅ ${openAlexResults.length}개 결과 - ${openAlexTime}ms`);

  await new Promise(r => setTimeout(r, 1000));

  // GBIF
  console.log('\n[2] GBIF 클라이언트');
  const gbifClient = new GBIFClient();
  const t2 = Date.now();
  const gbifResults = await gbifClient.search(TEST_SPECIES, { maxResults: 10 });
  const gbifTime = Date.now() - t2;
  console.log(`   ✅ ${gbifResults.length}개 결과 - ${gbifTime}ms`);

  await new Promise(r => setTimeout(r, 1000));

  // OBIS
  console.log('\n[3] OBIS 클라이언트');
  const obisClient = new OBISClient();
  const t3 = Date.now();
  const obisResults = await obisClient.search(TEST_SPECIES, { maxResults: 10 });
  const obisTime = Date.now() - t3;
  console.log(`   ✅ ${obisResults.length}개 결과 - ${obisTime}ms`);

  console.log('\n📊 순수 클라이언트 속도:');
  console.log(`   - OpenAlex: ${openAlexTime}ms`);
  console.log(`   - GBIF: ${gbifTime}ms`);
  console.log(`   - OBIS: ${obisTime}ms`);
  console.log(`   - 예상 합계: ${openAlexTime + gbifTime + obisTime}ms (순차 실행 시)`);

  return { openAlexTime, gbifTime, obisTime };
}

/**
 * 2. Collector 오버헤드 측정
 */
async function testCollectorOverhead() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Collector 오버헤드 측정                                  ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[검증] 3개 DB 통합 검색 시간');
  const startTime = Date.now();

  const result = await searchLiterature(TEST_SPECIES, [], {
    sources: ['openalex', 'gbif', 'obis'],
    maxResultsPerSource: 10,
  });

  const totalTime = Date.now() - startTime;

  console.log(`✅ 총 ${result.items.length}개 결과 - ${totalTime}ms`);
  console.log(`   에러: ${result.errors.length}개`);

  return totalTime;
}

/**
 * 3. 이명 검색 시 추가 시간 측정
 */
async function testSynonymSearchOverhead() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  이명 검색 추가 시간 측정                                 ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  // 이명 없이
  console.log('[1] 이명 없이 검색');
  const t1 = Date.now();
  const result1 = await searchLiterature(TEST_SPECIES, [], {
    sources: ['openalex'],
    maxResultsPerSource: 10,
  });
  const time1 = Date.now() - t1;
  console.log(`   ✅ ${result1.items.length}개 결과 - ${time1}ms`);

  await new Promise(r => setTimeout(r, 1000));

  // 이명 3개
  console.log('\n[2] 이명 3개 포함 검색');
  const t2 = Date.now();
  const result2 = await searchLiterature(TEST_SPECIES, [
    'Sebastes schlegeli',
    'Sebastichthys schlegeli',
    'Sebastes schlegelii'
  ], {
    sources: ['openalex'],
    maxResultsPerSource: 10,
  });
  const time2 = Date.now() - t2;
  console.log(`   ✅ ${result2.items.length}개 결과 - ${time2}ms`);

  console.log('\n📊 이명 검색 오버헤드:');
  console.log(`   - 이명 없음: ${time1}ms`);
  console.log(`   - 이명 3개: ${time2}ms`);
  console.log(`   - 추가 시간: ${time2 - time1}ms`);

  return { time1, time2 };
}

/**
 * 4. Rate Limiting 영향 측정
 */
async function testRateLimitingImpact() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  Rate Limiting 영향 측정                                  ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[분석] 각 클라이언트의 API 호출 간격');
  console.log('   - OpenAlex: fetchWithRetry 후 고정 150ms 대기');
  console.log('   - GBIF: 동적 300ms (lastRequestTime 기반)');
  console.log('   - OBIS: 동적 500ms (lastRequestTime 기반)');

  console.log('\n[시뮬레이션] GBIF 연속 2회 검색');
  const gbifClient = new GBIFClient();

  const t1 = Date.now();
  await gbifClient.search(TEST_SPECIES, { maxResults: 5 });
  const firstCall = Date.now() - t1;
  console.log(`   첫 번째 호출: ${firstCall}ms`);

  const t2 = Date.now();
  await gbifClient.search(TEST_SPECIES, { maxResults: 5 });
  const secondCall = Date.now() - t2;
  console.log(`   두 번째 호출: ${secondCall}ms (rate limiting 포함)`);

  console.log('\n💡 Rate limiting이 실제 API 응답 시간에 추가됩니다.');
}

/**
 * 5. 병렬 vs 순차 비교
 */
async function testParallelVsSequential() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║  병렬 vs 순차 실행 비교                                   ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  console.log('[현재] 순차 실행 (collector.ts for loop)');
  const t1 = Date.now();
  await searchLiterature(TEST_SPECIES, [], {
    sources: ['openalex', 'gbif', 'obis'],
    maxResultsPerSource: 5,
  });
  const sequentialTime = Date.now() - t1;
  console.log(`   ✅ ${sequentialTime}ms`);

  await new Promise(r => setTimeout(r, 2000));

  console.log('\n[가상] 병렬 실행 (Promise.all)');
  const t2 = Date.now();
  const openAlexClient = new OpenAlexClient();
  const gbifClient = new GBIFClient();
  const obisClient = new OBISClient();

  await Promise.all([
    openAlexClient.search(TEST_SPECIES, { maxResults: 5 }),
    gbifClient.search(TEST_SPECIES, { maxResults: 5 }),
    obisClient.search(TEST_SPECIES, { maxResults: 5 }),
  ]);
  const parallelTime = Date.now() - t2;
  console.log(`   ✅ ${parallelTime}ms`);

  console.log('\n📊 비교 결과:');
  console.log(`   - 순차 실행: ${sequentialTime}ms`);
  console.log(`   - 병렬 실행: ${parallelTime}ms`);
  console.log(`   - 절감 시간: ${sequentialTime - parallelTime}ms (${((1 - parallelTime / sequentialTime) * 100).toFixed(1)}%)`);

  return { sequentialTime, parallelTime };
}

/**
 * 메인 실행
 */
async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║              성능 분석 및 병목 지점 측정                   ║');
  console.log('╚════════════════════════════════════════════════════════════╝');

  try {
    const clientSpeeds = await testIndividualClientSpeed();
    await new Promise(r => setTimeout(r, 2000));

    const collectorTime = await testCollectorOverhead();
    await new Promise(r => setTimeout(r, 2000));

    const synonymTimes = await testSynonymSearchOverhead();
    await new Promise(r => setTimeout(r, 2000));

    await testRateLimitingImpact();
    await new Promise(r => setTimeout(r, 2000));

    const parallelComparison = await testParallelVsSequential();

    // 최종 분석
    console.log('\n\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                   성능 분석 결과                           ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log(`║ 순수 API 응답 시간 (예상):                                ║`);
    console.log(`║   OpenAlex: ~${clientSpeeds.openAlexTime}ms                                     ║`);
    console.log(`║   GBIF: ~${clientSpeeds.gbifTime}ms                                        ║`);
    console.log(`║   OBIS: ~${clientSpeeds.obisTime}ms                                        ║`);
    console.log(`║                                                            ║`);
    console.log(`║ 현재 순차 실행: ${parallelComparison.sequentialTime}ms                                ║`);
    console.log(`║ 병렬 실행 가능: ${parallelComparison.parallelTime}ms (${((1 - parallelComparison.parallelTime / parallelComparison.sequentialTime) * 100).toFixed(0)}% 개선)                      ║`);
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log('║ 병목 지점:                                                 ║');
    console.log('║ 1. 순차 실행 (for loop) - 가장 큰 원인                    ║');
    console.log('║ 2. Rate limiting 대기 시간                                ║');
    console.log('║ 3. 이명 검색 추가 API 호출                                ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log('║ 개선 방안:                                                 ║');
    console.log('║ ✅ Promise.all로 병렬 실행 (가장 효과적)                  ║');
    console.log('║ ✅ 이명 검색도 병렬화                                     ║');
    console.log('║ ⚠️  Rate limiting은 API 제약으로 불가피                  ║');
    console.log('╚════════════════════════════════════════════════════════════╝');

  } catch (error) {
    console.error('❌ 테스트 중 에러:', error);
  }
}

// 실행
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
