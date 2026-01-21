/**
 * 개별 클라이언트 단위 테스트
 *
 * 실행: npx tsx scripts/test-individual-clients.ts
 */

import { OpenAlexClient } from '../app/services/first-record/literature/clients/openalex';
import { GBIFClient } from '../app/services/first-record/literature/clients/gbif';
import { OBISClient } from '../app/services/first-record/literature/clients/obis';

const TEST_SPECIES = 'Sebastes schlegelii';

/**
 * OpenAlex 클라이언트 테스트
 */
async function testOpenAlexClient() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║               OpenAlex Client Test                        ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  const client = new OpenAlexClient();

  // Test 1: 기본 검색
  console.log('[Test 1] 기본 검색 (Korea 키워드 포함)');
  const startTime1 = Date.now();
  const results1 = await client.search(TEST_SPECIES, {
    maxResults: 5,
    includeKoreaKeyword: true,
  });
  const duration1 = Date.now() - startTime1;

  console.log(`✅ 완료: ${results1.length}개 결과 (${duration1}ms)`);
  if (results1.length > 0) {
    const sample = results1[0];
    console.log(`   제목: ${sample.title.slice(0, 60)}...`);
    console.log(`   저자: ${sample.authors.slice(0, 2).join(', ')}${sample.authors.length > 2 ? '...' : ''}`);
    console.log(`   연도: ${sample.year}`);
    console.log(`   초록: ${sample.abstract ? `${sample.abstract.slice(0, 50)}...` : '없음'}`);
    console.log(`   DOI: ${sample.doi || '없음'}`);
    console.log(`   인용: ${sample.citedByCount}회`);
  }

  // Test 2: Korea 키워드 없이 검색
  console.log('\n[Test 2] Korea 키워드 제외 검색');
  const startTime2 = Date.now();
  const results2 = await client.search(TEST_SPECIES, {
    maxResults: 5,
    includeKoreaKeyword: false,
  });
  const duration2 = Date.now() - startTime2;

  console.log(`✅ 완료: ${results2.length}개 결과 (${duration2}ms)`);
  console.log(`   Korea 포함 vs 제외: ${results1.length} vs ${results2.length}`);

  // Test 3: 연도 필터
  console.log('\n[Test 3] 연도 필터 (2010-2015)');
  const startTime3 = Date.now();
  const results3 = await client.search(TEST_SPECIES, {
    maxResults: 10,
    yearFrom: 2010,
    yearTo: 2015,
  });
  const duration3 = Date.now() - startTime3;

  console.log(`✅ 완료: ${results3.length}개 결과 (${duration3}ms)`);
  if (results3.length > 0) {
    const years = results3.map(r => r.year).filter(Boolean) as number[];
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    console.log(`   연도 범위: ${minYear} - ${maxYear}`);
    const inRange = years.every(y => y >= 2010 && y <= 2015);
    console.log(`   필터 준수: ${inRange ? '✅' : '❌'}`);
  }

  // Test 4: 초록 복원 테스트
  console.log('\n[Test 4] 초록 복원 (inverted index → text)');
  const resultsWithAbstract = results1.filter(r => r.abstract && r.abstract.length > 0);
  console.log(`✅ 초록 있는 항목: ${resultsWithAbstract.length}/${results1.length}`);
  if (resultsWithAbstract.length > 0) {
    const sample = resultsWithAbstract[0];
    console.log(`   샘플 (처음 100자): ${sample.abstract?.slice(0, 100)}...`);
    console.log(`   초록 길이: ${sample.abstract?.length}자`);
  }

  return {
    totalTests: 4,
    avgDuration: (duration1 + duration2 + duration3) / 3,
  };
}

/**
 * GBIF 클라이언트 테스트
 */
async function testGBIFClient() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║                 GBIF Client Test                          ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  const client = new GBIFClient();

  // Test 1: 기본 검색 (한국 표본)
  console.log('[Test 1] 한국 표본 검색');
  const startTime1 = Date.now();
  const results1 = await client.search(TEST_SPECIES, {
    maxResults: 10,
  });
  const duration1 = Date.now() - startTime1;

  console.log(`✅ 완료: ${results1.length}개 표본 (${duration1}ms)`);
  if (results1.length > 0) {
    const sample = results1[0];
    console.log(`   제목: ${sample.title}`);
    console.log(`   기관: ${sample.institutionCode}`);
    console.log(`   카탈로그: ${sample.catalogNumber || '없음'}`);
    console.log(`   위치: ${sample.locality || '정보 없음'}`);
    console.log(`   좌표: ${sample.coordinates ? `${sample.coordinates.lat.toFixed(2)}, ${sample.coordinates.lng.toFixed(2)}` : '없음'}`);
    console.log(`   날짜: ${sample.eventDate || '정보 없음'}`);
    console.log(`   연도: ${sample.year || '정보 없음'}`);
    console.log(`   기록 유형: ${sample.basisOfRecord || '정보 없음'}`);
  }

  // Test 2: 연도 필터
  console.log('\n[Test 2] 연도 필터 (2000-2010)');
  const startTime2 = Date.now();
  const results2 = await client.search(TEST_SPECIES, {
    maxResults: 10,
    yearFrom: 2000,
    yearTo: 2010,
  });
  const duration2 = Date.now() - startTime2;

  console.log(`✅ 완료: ${results2.length}개 표본 (${duration2}ms)`);
  if (results2.length > 0) {
    const years = results2.map(r => r.year).filter(Boolean) as number[];
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    console.log(`   연도 범위: ${minYear} - ${maxYear}`);
  }

  // Test 3: 좌표 정보 확인
  console.log('\n[Test 3] 지리 정보 품질');
  const withCoordinates = results1.filter(r => r.coordinates);
  const withLocality = results1.filter(r => r.locality);
  console.log(`✅ 좌표 있음: ${withCoordinates.length}/${results1.length}`);
  console.log(`✅ 지역명 있음: ${withLocality.length}/${results1.length}`);

  if (withCoordinates.length > 0) {
    console.log('\n   샘플 좌표 (처음 3개):');
    for (const item of withCoordinates.slice(0, 3)) {
      console.log(`   - ${item.coordinates!.lat.toFixed(2)}°N, ${item.coordinates!.lng.toFixed(2)}°E (${item.locality || '지역명 없음'})`);
    }
  }

  return {
    totalTests: 3,
    avgDuration: (duration1 + duration2) / 2,
  };
}

/**
 * OBIS 클라이언트 테스트
 */
async function testOBISClient() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║                 OBIS Client Test                          ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  const client = new OBISClient();

  // Test 1: 기본 검색 (한국 해역)
  console.log('[Test 1] 한국 해역 출현 기록 검색');
  const startTime1 = Date.now();
  const results1 = await client.search(TEST_SPECIES, {
    maxResults: 10,
  });
  const duration1 = Date.now() - startTime1;

  console.log(`✅ 완료: ${results1.length}개 출현 기록 (${duration1}ms)`);
  if (results1.length > 0) {
    const sample = results1[0];
    console.log(`   제목: ${sample.title}`);
    console.log(`   기관: ${sample.institutionCode}`);
    console.log(`   위치: ${sample.locality || '정보 없음'}`);
    console.log(`   좌표: ${sample.coordinates ? `${sample.coordinates.lat.toFixed(2)}, ${sample.coordinates.lng.toFixed(2)}` : '없음'}`);
    console.log(`   날짜: ${sample.eventDate || '정보 없음'}`);
    console.log(`   연도: ${sample.year || '정보 없음'}`);
  }

  // Test 2: 연도 필터
  console.log('\n[Test 2] 연도 필터 (2005-2015)');
  const startTime2 = Date.now();
  const results2 = await client.search(TEST_SPECIES, {
    maxResults: 10,
    yearFrom: 2005,
    yearTo: 2015,
  });
  const duration2 = Date.now() - startTime2;

  console.log(`✅ 완료: ${results2.length}개 출현 기록 (${duration2}ms)`);
  if (results2.length > 0) {
    const years = results2.map(r => r.year).filter(Boolean) as number[];
    if (years.length > 0) {
      const minYear = Math.min(...years);
      const maxYear = Math.max(...years);
      console.log(`   연도 범위: ${minYear} - ${maxYear}`);
    }
  }

  // Test 3: 해양 지역 분포 확인
  console.log('\n[Test 3] 해양 지리 정보');
  const withCoordinates = results1.filter(r => r.coordinates);
  console.log(`✅ 좌표 있음: ${withCoordinates.length}/${results1.length}`);

  if (withCoordinates.length > 0) {
    console.log('\n   샘플 출현 위치 (처음 3개):');
    for (const item of withCoordinates.slice(0, 3)) {
      const lat = item.coordinates!.lat.toFixed(2);
      const lng = item.coordinates!.lng.toFixed(2);
      console.log(`   - ${lat}°N, ${lng}°E (${item.locality || item.journal || '지역명 없음'})`);
    }
  }

  // Test 4: 한국 해역 범위 확인
  if (withCoordinates.length > 0) {
    console.log('\n[Test 4] 한국 해역 범위 검증');
    const koreaWatersCheck = withCoordinates.every(item => {
      const lat = item.coordinates!.lat;
      const lng = item.coordinates!.lng;
      // 한국 해역 대략 범위: 124-132°E, 33-43°N
      return lng >= 124 && lng <= 132 && lat >= 33 && lat <= 43;
    });
    console.log(`✅ 모두 한국 해역 범위 내: ${koreaWatersCheck ? '✅' : '❌'}`);

    if (!koreaWatersCheck) {
      console.log('   ⚠️  범위 밖 좌표:');
      for (const item of withCoordinates) {
        const lat = item.coordinates!.lat;
        const lng = item.coordinates!.lng;
        if (!(lng >= 124 && lng <= 132 && lat >= 33 && lat <= 43)) {
          console.log(`   - ${lat}°N, ${lng}°E`);
        }
      }
    }
  }

  return {
    totalTests: 4,
    avgDuration: (duration1 + duration2) / 2,
  };
}

/**
 * 메인 실행
 */
async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║          Individual Client Unit Tests                     ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log('║  각 클라이언트의 세부 기능 테스트                          ║');
  console.log('╚════════════════════════════════════════════════════════════╝');

  const results = {
    openAlex: { success: false, avgDuration: 0 },
    gbif: { success: false, avgDuration: 0 },
    obis: { success: false, avgDuration: 0 },
  };

  try {
    const openAlexResult = await testOpenAlexClient();
    results.openAlex = { success: true, avgDuration: openAlexResult.avgDuration };
    await new Promise(r => setTimeout(r, 1000));
  } catch (error) {
    console.error('\n❌ OpenAlex 테스트 실패:', error);
  }

  try {
    const gbifResult = await testGBIFClient();
    results.gbif = { success: true, avgDuration: gbifResult.avgDuration };
    await new Promise(r => setTimeout(r, 1000));
  } catch (error) {
    console.error('\n❌ GBIF 테스트 실패:', error);
  }

  try {
    const obisResult = await testOBISClient();
    results.obis = { success: true, avgDuration: obisResult.avgDuration };
  } catch (error) {
    console.error('\n❌ OBIS 테스트 실패:', error);
  }

  // 최종 요약
  console.log('\n\n╔════════════════════════════════════════════════════════════╗');
  console.log('║                    Final Summary                           ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║ OpenAlex: ${results.openAlex.success ? '✅ PASS' : '❌ FAIL'} (평균 ${results.openAlex.avgDuration.toFixed(0)}ms)${' '.repeat(22)}║`);
  console.log(`║ GBIF:     ${results.gbif.success ? '✅ PASS' : '❌ FAIL'} (평균 ${results.gbif.avgDuration.toFixed(0)}ms)${' '.repeat(22)}║`);
  console.log(`║ OBIS:     ${results.obis.success ? '✅ PASS' : '❌ FAIL'} (평균 ${results.obis.avgDuration.toFixed(0)}ms)${' '.repeat(22)}║`);
  console.log('╚════════════════════════════════════════════════════════════╝');

  const allPassed = results.openAlex.success && results.gbif.success && results.obis.success;
  console.log(`\n종합 결과: ${allPassed ? '✅ 모든 클라이언트 정상 작동' : '❌ 일부 클라이언트 실패'}`);

  process.exit(allPassed ? 0 : 1);
}

// 실행
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
