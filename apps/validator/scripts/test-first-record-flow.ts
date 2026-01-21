/**
 * 최초기록 전체 플로우 테스트
 *
 * 테스트 시나리오:
 * 1. WoRMS에서 이명 검색
 * 2. 문헌 검색 (OpenAlex, GBIF, OBIS)
 * 3. 결과 검증
 */

const API_BASE = 'http://localhost:3001';

interface TestCase {
  name: string;
  scientificName: string;
  options: {
    yearFrom?: number;
    yearTo?: number;
    includeKoreaKeywords?: boolean;
    sources?: string[];
  };
  expectedMinResults?: number;
}

const testCases: TestCase[] = [
  {
    name: '조피볼락 (Sebastes schlegelii) - 한국 해역 대표 어종',
    scientificName: 'Sebastes schlegelii',
    options: {
      yearFrom: 2000,
      yearTo: 2024,
      includeKoreaKeywords: true,
      sources: ['openalex', 'gbif', 'obis'],
    },
    expectedMinResults: 10,
  },
  {
    name: '명태 (Gadus chalcogrammus)',
    scientificName: 'Gadus chalcogrammus',
    options: {
      yearFrom: 1990,
      includeKoreaKeywords: true,
      sources: ['openalex', 'gbif'],
    },
    expectedMinResults: 5,
  },
  {
    name: '참돔 (Pagrus major) - 전체 기간',
    scientificName: 'Pagrus major',
    options: {
      includeKoreaKeywords: false,
      sources: ['openalex'],
    },
  },
];

async function testFirstRecordFlow(testCase: TestCase) {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`테스트: ${testCase.name}`);
  console.log(`${'='.repeat(80)}\n`);

  try {
    // Step 1: WoRMS 이명 검색
    console.log('📝 Step 1: WoRMS 이명 검색...');
    const searchResponse = await fetch(`${API_BASE}/api/first-record/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scientificName: testCase.scientificName,
        options: {
          yearFrom: testCase.options.yearFrom,
          yearTo: testCase.options.yearTo,
          includeKoreaKeywords: testCase.options.includeKoreaKeywords,
        },
      }),
    });

    if (!searchResponse.ok) {
      throw new Error(`WoRMS 검색 실패: ${searchResponse.status}`);
    }

    const searchData = await searchResponse.json();

    if (!searchData.success) {
      throw new Error(`WoRMS 검색 실패: ${searchData.error}`);
    }

    console.log(`✅ WoRMS 검색 성공`);
    console.log(`   - 입력 학명: ${searchData.inputName}`);
    console.log(`   - 유효명: ${searchData.acceptedName}`);
    console.log(`   - AphiaID: ${searchData.aphiaId}`);
    console.log(`   - 이명 수: ${searchData.synonyms?.length || 0}개`);

    if (searchData.synonyms && searchData.synonyms.length > 0) {
      console.log(`   - 이명 예시: ${searchData.synonyms.slice(0, 3).map((s: any) => s.name).join(', ')}`);
    }

    // Step 2: 문헌 검색
    console.log('\n📚 Step 2: 문헌 검색...');

    const synonyms = [
      searchData.acceptedName,
      ...(searchData.synonyms || []).map((s: any) => s.name),
    ];

    console.log(`   - 검색 대상: ${synonyms.length}개 학명`);
    console.log(`   - 데이터베이스: ${testCase.options.sources?.join(', ')}`);

    const literatureResponse = await fetch(`${API_BASE}/api/first-record/literature`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        synonyms,
        options: {
          yearFrom: testCase.options.yearFrom,
          yearTo: testCase.options.yearTo,
          includeKoreaKeyword: testCase.options.includeKoreaKeywords,
          sources: testCase.options.sources,
          maxResultsPerSource: 20,
        },
      }),
    });

    if (!literatureResponse.ok) {
      throw new Error(`문헌 검색 실패: ${literatureResponse.status}`);
    }

    const literatureData = await literatureResponse.json();

    if (!literatureData.success) {
      throw new Error(`문헌 검색 실패`);
    }

    console.log(`✅ 문헌 검색 완료`);
    console.log(`   - 총 결과: ${literatureData.totalFound}개`);
    console.log(`   - 소스별 결과:`);

    for (const [source, count] of Object.entries(literatureData.sources || {})) {
      console.log(`     • ${source.toUpperCase()}: ${count}개`);
    }

    if (literatureData.errors && literatureData.errors.length > 0) {
      console.log(`   ⚠️  에러:`);
      literatureData.errors.forEach((err: any) => {
        console.log(`     • ${err.source}: ${err.error}`);
      });
    }

    // Step 3: 결과 검증
    console.log('\n🔍 Step 3: 결과 검증...');

    const items = literatureData.items || [];

    if (testCase.expectedMinResults && items.length < testCase.expectedMinResults) {
      console.log(`⚠️  예상보다 적은 결과 (기대: ${testCase.expectedMinResults}개 이상, 실제: ${items.length}개)`);
    } else {
      console.log(`✅ 충분한 결과 확보`);
    }

    // 샘플 결과 출력
    if (items.length > 0) {
      console.log('\n📄 샘플 결과 (최근 3개):');
      items.slice(0, 3).forEach((item: any, i: number) => {
        console.log(`\n${i + 1}. [${item.source.toUpperCase()}] ${item.title}`);
        console.log(`   - 저자: ${item.authors.slice(0, 3).join(', ')}${item.authors.length > 3 ? ' 외' : ''}`);
        console.log(`   - 연도: ${item.year || 'N/A'}`);
        console.log(`   - URL: ${item.url}`);
        if (item.citedByCount) {
          console.log(`   - 인용: ${item.citedByCount}회`);
        }
        if (item.locality) {
          console.log(`   - 지역: ${item.locality}`);
        }
      });
    }

    console.log(`\n✅ 테스트 성공: ${testCase.name}\n`);
    return { success: true, resultsCount: items.length };

  } catch (error) {
    console.error(`\n❌ 테스트 실패: ${error instanceof Error ? error.message : String(error)}\n`);
    return { success: false, error };
  }
}

async function runAllTests() {
  console.log('🚀 최초기록 플로우 통합 테스트 시작\n');
  console.log(`테스트 케이스: ${testCases.length}개\n`);

  const results = [];

  for (const testCase of testCases) {
    const result = await testFirstRecordFlow(testCase);
    results.push({ testCase: testCase.name, ...result });

    // 각 테스트 사이에 1초 대기 (API rate limit 방지)
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // 최종 결과 요약
  console.log('\n' + '='.repeat(80));
  console.log('📊 테스트 결과 요약');
  console.log('='.repeat(80) + '\n');

  const successCount = results.filter(r => r.success).length;
  const failCount = results.length - successCount;

  results.forEach((result, i) => {
    const icon = result.success ? '✅' : '❌';
    const info = result.success
      ? `${result.resultsCount}개 결과`
      : result.error;
    console.log(`${icon} ${i + 1}. ${result.testCase} - ${info}`);
  });

  console.log(`\n총 ${results.length}개 테스트 중 ${successCount}개 성공, ${failCount}개 실패\n`);

  process.exit(failCount > 0 ? 1 : 0);
}

// 실행
runAllTests().catch(console.error);
