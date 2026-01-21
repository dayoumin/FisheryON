/**
 * 국회도서관 국가학술정보 OpenAPI 테스트 스크립트
 *
 * 실행: npx ts-node scripts/test-nanet-api.ts
 */

import dotenv from 'dotenv';
import path from 'path';

// 루트 .env.local 로드
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

const NANET_API_KEY = process.env.NANET_API_KEY;

// 실제 확인된 엔드포인트
const ENDPOINTS = {
  searchTotal: 'http://losi-api.nanet.go.kr/searchTotal',  // 통합검색
  searchView: 'http://losi-api.nanet.go.kr/searchView',    // 상세보기
  relJournal: 'http://losi-api.nanet.go.kr/relJournal',    // 연관 학술지
};

// 테스트용 학명
const TEST_QUERIES = [
  '해양',  // 매우 일반적인 키워드
  '물고기',  // 매우 일반적인 키워드
  '수산',  // 일반적인 키워드
  '조피볼락', // 한글명
];

interface TestResult {
  endpoint: string;
  query: string;
  status: number;
  success: boolean;
  data?: any;
  error?: string;
  contentType?: string;
}

async function testEndpoint(
  endpoint: string,
  query: string,
  params: Record<string, any> = {},
  useFormData: boolean = false
): Promise<TestResult> {
  // POST 요청 바디 구성
  const bodyData = {
    authKey: NANET_API_KEY,
    searchTerm: query,
    // searchType 생략 시 전체 검색
    pageNo: 1,
    printRowCnt: 10,
    ...params,
  };

  console.log(`\n🔍 Testing: ${endpoint}`);
  console.log(`   Query: ${query}`);
  console.log(`   Format: ${useFormData ? 'form-urlencoded' : 'JSON'}`);
  console.log(`   Body:`, JSON.stringify(bodyData, null, 2));

  try {
    let headers: HeadersInit;
    let body: string;

    if (useFormData) {
      // application/x-www-form-urlencoded 형식
      headers = {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'FisheryON-Validator/1.0',
      };
      const formBody = new URLSearchParams();
      Object.entries(bodyData).forEach(([key, value]) => {
        formBody.append(key, String(value));
      });
      body = formBody.toString();
    } else {
      // JSON 형식
      headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'FisheryON-Validator/1.0',
      };
      body = JSON.stringify(bodyData);
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    let data;
    if (isJson) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = text.substring(0, 500); // 처음 500자만
    }

    const result: TestResult = {
      endpoint,
      query,
      status: response.status,
      success: response.ok,
      contentType,
      data,
    };

    if (response.ok) {
      console.log(`   ✅ Status: ${response.status}`);
      console.log(`   Content-Type: ${contentType}`);
      if (isJson) {
        console.log(`   Response keys:`, Object.keys(data || {}).slice(0, 10));
      }
    } else {
      console.log(`   ❌ Status: ${response.status}`);
      result.error = `HTTP ${response.status}`;
    }

    return result;
  } catch (error) {
    console.log(`   ❌ Error: ${error instanceof Error ? error.message : String(error)}`);
    return {
      endpoint,
      query,
      status: 0,
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main() {
  console.log('='.repeat(60));
  console.log('🏛️  국회도서관 국가학술정보 OpenAPI 테스트');
  console.log('='.repeat(60));

  if (!NANET_API_KEY) {
    console.error('\n❌ Error: NANET_API_KEY not found in .env.local');
    console.log('Please add your API key to .env.local:');
    console.log('NANET_API_KEY=your-api-key-here');
    process.exit(1);
  }

  console.log(`\n✅ API Key found: ${NANET_API_KEY.substring(0, 10)}...`);

  const results: TestResult[] = [];

  // 1. 연관 학술지 API 테스트 - form-urlencoded
  console.log('\n' + '='.repeat(60));
  console.log('📡 Phase 1: Testing Related Journal API (form-urlencoded)');
  console.log('='.repeat(60));

  const testQuery = TEST_QUERIES[0];
  const journalResult = await testEndpoint(ENDPOINTS.relJournal, testQuery, {}, true);
  results.push(journalResult);

  // 2. 통합검색 API 테스트 - form-urlencoded
  console.log('\n' + '='.repeat(60));
  console.log('📡 Phase 2: Testing Search Total API (form-urlencoded)');
  console.log('='.repeat(60));

  const searchResult = await testEndpoint(ENDPOINTS.searchTotal, testQuery, {}, true);
  results.push(searchResult);

  // form-urlencoded로 검색 범위별 테스트
  if (!searchResult.success) {
    console.log('\n📚 Testing with different search ranges (form-urlencoded)...');
    const ranges = ['ARTICLE', 'THESIS', 'BOOK'];
    for (const range of ranges) {
      const result = await testEndpoint(ENDPOINTS.searchTotal, testQuery, {
        searchRange: range,
      }, true);
      results.push(result);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  // 3. 성공한 엔드포인트로 다른 쿼리 테스트
  const successfulEndpoints = results.filter(r => r.success);

  if (successfulEndpoints.length > 0) {
    console.log('\n' + '='.repeat(60));
    console.log('📡 Phase 3: Testing Successful Endpoints with Different Queries');
    console.log('='.repeat(60));

    const bestEndpoint = successfulEndpoints[0].endpoint;
    console.log(`\n✅ Using endpoint: ${bestEndpoint}\n`);

    for (const query of TEST_QUERIES.slice(1)) {
      const result = await testEndpoint(bestEndpoint, query, {}, true);
      results.push(result);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  // 4. 결과 요약
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Results Summary');
  console.log('='.repeat(60));

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`\n✅ Successful: ${successful.length}`);
  console.log(`❌ Failed: ${failed.length}`);

  if (successful.length > 0) {
    console.log('\n🎉 Working Endpoints:');
    successful.forEach(r => {
      console.log(`   - ${r.endpoint}`);
      console.log(`     Query: ${r.query}`);
      console.log(`     Status: ${r.status}, Type: ${r.contentType}`);
    });

    // searchTotal 응답 상세 출력
    const searchTotalResults = successful.filter(r => r.endpoint.includes('searchTotal'));
    if (searchTotalResults.length > 0) {
      console.log('\n📄 SearchTotal Response:');
      console.log(JSON.stringify(searchTotalResults[0].data, null, 2).substring(0, 2000));
    }

    // 첫 번째 성공 결과 상세 출력
    console.log('\n📄 Sample Response (first successful):');
    console.log(JSON.stringify(successful[0].data, null, 2).substring(0, 1000));
  }

  if (failed.length > 0) {
    console.log('\n❌ Failed Endpoints:');
    failed.forEach(r => {
      console.log(`   - ${r.endpoint}: ${r.error || `HTTP ${r.status}`}`);
    });
  }

  // 4. 추가 시도: 다양한 파라미터 조합
  if (successful.length === 0) {
    console.log('\n' + '='.repeat(60));
    console.log('📡 Phase 3: Trying Alternative Parameters');
    console.log('='.repeat(60));

    const alternativeParams = [
      { apiKey: NANET_API_KEY, q: testQuery },
      { serviceKey: NANET_API_KEY, query: testQuery },
      { auth: NANET_API_KEY, search: testQuery },
    ];

    for (const params of alternativeParams) {
      console.log(`\n🔍 Trying params:`, Object.keys(params));
      const result = await testEndpoint(ENDPOINTS.searchTotal, testQuery, params as any);
      results.push(result);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('✨ Test Complete');
  console.log('='.repeat(60));

  // 성공한 엔드포인트와 파라미터 정보 저장
  if (successful.length > 0) {
    console.log('\n💡 Recommendation:');
    console.log(`   Use endpoint: ${successful[0].endpoint}`);
    console.log(`   Parameters: key=${NANET_API_KEY.substring(0, 10)}..., query=<search_term>`);
    console.log(`\n   Update apps/validator/app/services/first-record/literature/clients/nanet.ts`);
    console.log(`   with this endpoint information.`);
  } else {
    console.log('\n⚠️  No working endpoints found.');
    console.log('   Please contact: 국회도서관 데이터융복합분석과 (02-6788-4475)');
    console.log('   Email: cloud@nanet.go.kr');
  }
}

main().catch(console.error);
