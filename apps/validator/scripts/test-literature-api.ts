/**
 * 문헌 검색 API 단위 테스트
 *
 * 서비스 레이어를 직접 테스트하여 API 없이 검증
 */

import { searchLiterature, getAvailableSources } from '../app/services/first-record/literature';

async function testOpenAlexSearch() {
  console.log('\n=== OpenAlex 검색 테스트 ===\n');

  try {
    const result = await searchLiterature(
      'Sebastes schlegelii',
      [],
      {
        yearFrom: 2020,
        yearTo: 2024,
        sources: ['openalex'],
        maxResultsPerSource: 5,
      }
    );

    console.log(`✅ OpenAlex 검색 완료`);
    console.log(`   - 총 결과: ${result.items.length}개`);
    console.log(`   - 에러: ${result.errors.length}개`);

    if (result.items.length > 0) {
      console.log('\n📄 샘플 결과:');
      result.items.slice(0, 3).forEach((item, i) => {
        console.log(`\n${i + 1}. ${item.title}`);
        console.log(`   - 연도: ${item.year}`);
        console.log(`   - 저자: ${item.authors.slice(0, 3).join(', ')}`);
        console.log(`   - 인용: ${item.citedByCount || 0}회`);
        console.log(`   - URL: ${item.url}`);
      });
    }

    return true;
  } catch (error) {
    console.error(`❌ OpenAlex 테스트 실패:`, error);
    return false;
  }
}

async function testGBIFSearch() {
  console.log('\n=== GBIF 검색 테스트 ===\n');

  try {
    const result = await searchLiterature(
      'Sebastes schlegelii',
      [],
      {
        sources: ['gbif'],
        maxResultsPerSource: 5,
      }
    );

    console.log(`✅ GBIF 검색 완료`);
    console.log(`   - 총 결과: ${result.items.length}개`);
    console.log(`   - 에러: ${result.errors.length}개`);

    if (result.items.length > 0) {
      console.log('\n📄 샘플 결과:');
      result.items.slice(0, 3).forEach((item, i) => {
        console.log(`\n${i + 1}. ${item.title}`);
        console.log(`   - 지역: ${item.locality || 'N/A'}`);
        console.log(`   - 좌표: ${item.coordinates ? `${item.coordinates.lat}, ${item.coordinates.lng}` : 'N/A'}`);
        console.log(`   - 날짜: ${item.eventDate || 'N/A'}`);
        console.log(`   - URL: ${item.url}`);
      });
    }

    return true;
  } catch (error) {
    console.error(`❌ GBIF 테스트 실패:`, error);
    return false;
  }
}

async function testMultiSourceSearch() {
  console.log('\n=== 다중 소스 검색 테스트 ===\n');

  try {
    const result = await searchLiterature(
      'Gadus chalcogrammus',
      ['Theragra chalcogramma'],
      {
        yearFrom: 2015,
        sources: ['openalex', 'gbif', 'obis'],
        maxResultsPerSource: 3,
        includeKoreaKeyword: true,
      }
    );

    console.log(`✅ 다중 소스 검색 완료`);
    console.log(`   - 총 결과: ${result.items.length}개`);
    console.log(`   - 에러: ${result.errors.length}개`);

    // 소스별 카운트
    const sourceCounts: Record<string, number> = {};
    result.items.forEach(item => {
      sourceCounts[item.source] = (sourceCounts[item.source] || 0) + 1;
    });

    console.log('\n📊 소스별 결과:');
    Object.entries(sourceCounts).forEach(([source, count]) => {
      console.log(`   - ${source}: ${count}개`);
    });

    if (result.errors.length > 0) {
      console.log('\n⚠️  에러 발생:');
      result.errors.forEach(err => {
        console.log(`   - ${err.source}: ${err.error}`);
      });
    }

    return true;
  } catch (error) {
    console.error(`❌ 다중 소스 테스트 실패:`, error);
    return false;
  }
}

async function testAvailableSources() {
  console.log('\n=== 사용 가능한 소스 조회 테스트 ===\n');

  try {
    const sources = getAvailableSources();
    console.log(`✅ 사용 가능한 소스: ${sources.join(', ')}`);
    return true;
  } catch (error) {
    console.error(`❌ 소스 조회 실패:`, error);
    return false;
  }
}

async function runTests() {
  console.log('🚀 문헌 검색 서비스 테스트 시작\n');

  const results = [
    { name: '사용 가능한 소스 조회', test: testAvailableSources },
    { name: 'OpenAlex 검색', test: testOpenAlexSearch },
    { name: 'GBIF 검색', test: testGBIFSearch },
    { name: '다중 소스 검색', test: testMultiSourceSearch },
  ];

  const testResults = [];

  for (const { name, test } of results) {
    console.log(`\n${'='.repeat(80)}`);
    console.log(`테스트: ${name}`);
    console.log('='.repeat(80));

    const success = await test();
    testResults.push({ name, success });

    // API rate limit 방지
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // 결과 요약
  console.log('\n' + '='.repeat(80));
  console.log('📊 테스트 결과 요약');
  console.log('='.repeat(80) + '\n');

  testResults.forEach((result, i) => {
    const icon = result.success ? '✅' : '❌';
    console.log(`${icon} ${i + 1}. ${result.name}`);
  });

  const successCount = testResults.filter(r => r.success).length;
  const failCount = testResults.length - successCount;

  console.log(`\n총 ${testResults.length}개 테스트 중 ${successCount}개 성공, ${failCount}개 실패\n`);

  process.exit(failCount > 0 ? 1 : 0);
}

runTests().catch(console.error);
