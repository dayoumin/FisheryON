/**
 * 국회도서관 국가학술정보 OpenAPI 특정 검색 테스트
 *
 * 실행: npx tsx scripts/test-nanet-specific.ts
 */

import dotenv from 'dotenv';
import path from 'path';

// 루트 .env.local 로드
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

const NANET_API_KEY = process.env.NANET_API_KEY;

async function testSearchTotal(query: string, startYear?: number) {
  console.log('\n' + '='.repeat(60));
  console.log(`🔍 통합검색 테스트: "${query}"${startYear ? ` (${startYear}년 이후)` : ''}`);
  console.log('='.repeat(60));

  const params: Record<string, string> = {
    authKey: NANET_API_KEY!,
    searchTerm: query,
    pageNo: '1',
    printRowCnt: '5',
  };

  if (startYear) {
    params.startYear = startYear.toString();
    params.endYear = new Date().getFullYear().toString();
  }

  // 학술기사만 검색 (초록이 있을 가능성이 높음)
  params.searchRange = 'ARTICLE';

  const body = new URLSearchParams(params);

  try {
    const response = await fetch('http://losi-api.nanet.go.kr/searchTotal', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Accept': 'application/json',
      },
      body: body.toString(),
    });

    const data = await response.json();

    console.log(`Status: ${response.status}`);
    console.log('\n📄 응답 데이터:');
    console.log(JSON.stringify(data, null, 2));

    // searchList 추출
    const searchList = data.result?.[0]?.searchList || [];
    const totalCount = data.result?.[0]?.totalCount || 0;

    console.log(`\n📊 검색 결과: 총 ${totalCount}건`);

    if (searchList.length > 0) {
      console.log('\n📚 검색된 문헌:');
      searchList.forEach((item: any, index: number) => {
        console.log(`\n${index + 1}. ${item.title}`);
        console.log(`   LOD ID: ${item.lodID}`);
        console.log(`   발행년: ${item.pubYear}`);
        console.log(`   저자: ${item.authorList?.map((a: any) => a.name).join(', ') || 'N/A'}`);
        console.log(`   발행기관: ${item.publisher || 'N/A'}`);
        console.log(`   유형: ${item.divFlag}`);
        if (item.journal) {
          console.log(`   학술지: ${item.journal.title}`);
        }
      });

      return {
        lodID: searchList[0].lodID,
        divFlag: searchList[0].divFlag,
      }; // 첫 번째 결과의 LOD ID와 divFlag 반환
    }

    return null;
  } catch (error) {
    console.error('❌ Error:', error);
    return null;
  }
}

async function testSearchView(lodID: string, divFlag: string) {
  console.log('\n' + '='.repeat(60));
  console.log(`🔍 상세보기 테스트: LOD ID ${lodID} (${divFlag})`);
  console.log('='.repeat(60));

  const body = new URLSearchParams({
    authKey: NANET_API_KEY!,
    lodID: lodID,
    divFlag: divFlag,
  });

  try {
    const response = await fetch('http://losi-api.nanet.go.kr/searchView', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Accept': 'application/json',
      },
      body: body.toString(),
    });

    const data = await response.json();

    console.log(`Status: ${response.status}`);
    console.log('\n📄 상세 정보:');
    console.log(JSON.stringify(data, null, 2));

  } catch (error) {
    console.error('❌ Error:', error);
  }
}

async function main() {
  console.log('='.repeat(60));
  console.log('🏛️  국회도서관 국가학술정보 OpenAPI 특정 검색 테스트');
  console.log('='.repeat(60));

  if (!NANET_API_KEY) {
    console.error('\n❌ Error: NANET_API_KEY not found in .env.local');
    process.exit(1);
  }

  // 1. 통합검색 테스트
  const result = await testSearchTotal('넙치');

  // 2. 상세보기 테스트 (검색 결과가 있으면)
  if (result) {
    await testSearchView(result.lodID, result.divFlag);

    // 3. 최근 논문으로 추가 테스트 (초록이 있을 가능성이 높음)
    console.log('\n💡 최근 논문(2020년 이후)으로 추가 검색 테스트...');
    const recentResult = await testSearchTotal('넙치', 2020);
    if (recentResult) {
      await testSearchView(recentResult.lodID, recentResult.divFlag);
    }
  } else {
    console.log('\n⚠️  검색 결과가 없어 상세보기를 테스트할 수 없습니다.');
  }

  console.log('\n' + '='.repeat(60));
  console.log('✨ Test Complete');
  console.log('='.repeat(60));
}

main().catch(console.error);
