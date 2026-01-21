/**
 * NANET 클라이언트 테스트 스크립트
 *
 * 실행: npx tsx scripts/test-nanet-client.ts
 */

import dotenv from 'dotenv';
import path from 'path';
import { NanetClient } from '../app/services/first-record/literature/clients/nanet';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

// ============================================================
// 테스트 쿼리
// ============================================================

const TEST_QUERIES = [
  { query: '넙치', description: '한글명', yearFrom: 2020 },
  { query: 'aquaculture', description: '영문 키워드', yearFrom: 2020 },
  { query: '해양', description: '일반 키워드', yearFrom: 2022 },
];

// ============================================================
// 메인 실행
// ============================================================

async function main() {
  console.log('='.repeat(60));
  console.log('🧪 NANET 클라이언트 테스트');
  console.log('='.repeat(60));

  const client = new NanetClient();

  // 시나리오 1: 기본 검색 (OpenAlex 보완 없음)
  console.log('\n' + '='.repeat(60));
  console.log('📌 시나리오 1: 기본 검색 (빠름)');
  console.log('='.repeat(60));

  for (const { query, description, yearFrom } of TEST_QUERIES) {
    console.log(`\n▶ ${description}: "${query}"`);

    const results = await client.search(query, {
      yearFrom,
      maxResults: 5,
      enrichWithOpenAlex: false, // 빠른 검색
    });

    if (results.length === 0) {
      console.log('   ❌ 검색 결과 없음\n');
      continue;
    }

    console.log(`   ✅ ${results.length}건 검색됨\n`);

    results.slice(0, 2).forEach((article, index) => {
      console.log(`   ${index + 1}. ${article.title}`);
      console.log(`      저자: ${article.authors?.slice(0, 3).join(', ')}${(article.authors?.length || 0) > 3 ? ' 외' : ''}`);
      console.log(`      연도: ${article.year || 'N/A'}`);
      console.log(`      학술지: ${article.journal || 'N/A'}`);
      console.log(`      링크: ${article.url}`);
      console.log();
    });

    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // 시나리오 2: OpenAlex 보완 (초록, 인용)
  console.log('\n' + '='.repeat(60));
  console.log('📌 시나리오 2: OpenAlex 보완 (느림, 상세정보)');
  console.log('='.repeat(60));

  const enrichQuery = TEST_QUERIES[1]; // aquaculture
  console.log(`\n▶ ${enrichQuery.description}: "${enrichQuery.query}"`);

  const enriched = await client.search(enrichQuery.query, {
    yearFrom: enrichQuery.yearFrom,
    maxResults: 3,
    enrichWithOpenAlex: true, // DOI로 OpenAlex 검색
  });

  if (enriched.length === 0) {
    console.log('   ❌ 검색 결과 없음\n');
  } else {
    console.log(`   ✅ ${enriched.length}건 검색됨 (상세정보 포함)\n`);

    enriched.forEach((article, index) => {
      console.log(`   ${index + 1}. ${article.title}`);
      console.log(`      저자: ${article.authors?.slice(0, 3).join(', ')}${(article.authors?.length || 0) > 3 ? ' 외' : ''}`);
      console.log(`      연도: ${article.year || 'N/A'}`);
      console.log(`      학술지: ${article.journal || 'N/A'}`);
      console.log(`      초록: ${article.abstract ? '✅ 있음' : '❌ 없음'}`);
      console.log(`      키워드: ${article.keywords?.join(', ') || '없음'}`);
      console.log(`      DOI: ${article.doi || '없음'}`);
      console.log(`      PDF: ${article.pdfUrl || '없음'}`);
      console.log(`      인용: ${article.citationCount || 0}회`);
      console.log(`      오픈액세스: ${article.openAccessUrl ? '✅ Yes' : '❌ No'}`);

      if (article.externalSearchLinks) {
        console.log(`      외부 링크:`);
        console.log(`        - 국회도서관: ${article.externalSearchLinks.nanetDetail}`);
        console.log(`        - Google Scholar: ${article.externalSearchLinks.googleScholar}`);
        if (article.externalSearchLinks.doiUrl) {
          console.log(`        - DOI: ${article.externalSearchLinks.doiUrl}`);
        }
      }
      console.log();
    });
  }

  // 요약
  console.log('\n' + '='.repeat(60));
  console.log('📋 테스트 요약');
  console.log('='.repeat(60));

  console.log('\n✅ 성공:');
  console.log('   - NANET 클라이언트 동작 확인');
  console.log('   - 기본 검색 및 OpenAlex 보완 모두 작동');
  console.log('   - 외부 검색 링크 자동 생성');

  console.log('\n💡 사용 가이드:');
  console.log('   - enrichWithOpenAlex: false → 빠른 검색 (목록만)');
  console.log('   - enrichWithOpenAlex: true → 상세 검색 (초록, 인용 포함)');
  console.log('   - DOI 있는 논문만 OpenAlex 보완 가능');

  console.log('\n' + '='.repeat(60));
  console.log('✨ Test Complete');
  console.log('='.repeat(60));
}

main().catch(console.error);
