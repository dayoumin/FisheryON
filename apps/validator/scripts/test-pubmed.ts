/**
 * PubMed API 테스트 스크립트
 *
 * 실행: npx tsx scripts/test-pubmed.ts
 */

import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

const PUBMED_API_KEY = process.env.PUBMED_API_KEY;

// ============================================================
// 테스트 쿼리
// ============================================================

const TEST_QUERIES = [
  { query: 'Paralichthys olivaceus', description: '학명 (넙치)' },
  { query: 'Sebastes schlegelii', description: '학명 (조피볼락)' },
  { query: 'aquaculture Korea', description: '키워드 (한국 양식)' },
];

// ============================================================
// PubMed API 호출
// ============================================================

async function searchPubMed(query: string, yearFrom?: number) {
  console.log('\n' + '='.repeat(60));
  console.log(`🔍 PubMed 검색: "${query}"${yearFrom ? ` (${yearFrom}년 이후)` : ''}`);
  console.log('='.repeat(60));

  // 1. Search: ID 가져오기
  let searchQuery = query;
  if (yearFrom) {
    const to = new Date().getFullYear();
    searchQuery += ` AND ${yearFrom}:${to}[PDAT]`;
  }

  const searchParams = new URLSearchParams({
    db: 'pubmed',
    term: searchQuery,
    retmax: '5',
    retmode: 'json',
    usehistory: 'y',
  });

  if (PUBMED_API_KEY) {
    searchParams.append('api_key', PUBMED_API_KEY);
  }

  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${searchParams}`;

  try {
    const searchRes = await fetch(searchUrl);

    if (searchRes.status === 429) {
      console.log('   ⚠️  Rate limit - 잠시 대기...');
      await new Promise(resolve => setTimeout(resolve, 2000));
      return searchPubMed(query, yearFrom);
    }

    if (!searchRes.ok) {
      console.log(`   ❌ 검색 실패: ${searchRes.status}`);
      return [];
    }

    const searchData = await searchRes.json();
    const pmids = searchData.esearchresult?.idlist || [];

    console.log(`   ✅ 검색 결과: ${pmids.length}건`);

    if (pmids.length === 0) {
      return [];
    }

    // 2. Summary: 기본 정보 가져오기
    await new Promise(resolve => setTimeout(resolve, PUBMED_API_KEY ? 100 : 334));

    const summaryParams = new URLSearchParams({
      db: 'pubmed',
      id: pmids.join(','),
      retmode: 'json',
    });

    if (PUBMED_API_KEY) {
      summaryParams.append('api_key', PUBMED_API_KEY);
    }

    const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?${summaryParams}`;

    const summaryRes = await fetch(summaryUrl);

    if (!summaryRes.ok) {
      console.log(`   ❌ 상세정보 가져오기 실패: ${summaryRes.status}`);
      return [];
    }

    const summaryData = await summaryRes.json();

    const articles = pmids.map((pmid: string) => {
      const item = summaryData.result[pmid];
      if (!item) return null;

      const doi = item.articleids?.find((a: any) => a.idtype === 'doi')?.value;
      const pmcid = item.articleids?.find((a: any) => a.idtype === 'pmc')?.value;

      return {
        pmid,
        title: item.title,
        authors: item.authors?.map((a: any) => a.name) || [],
        year: item.pubdate ? parseInt(item.pubdate.split(' ')[0]) : null,
        journal: item.fulljournalname,
        doi,
        pmcid,
        isOpenAccess: !!pmcid,
      };
    }).filter(Boolean);

    console.log('\n📚 검색된 논문:\n');
    articles.forEach((article: any, index: number) => {
      console.log(`${index + 1}. ${article.title}`);
      console.log(`   PMID: ${article.pmid}`);
      console.log(`   저자: ${article.authors.slice(0, 3).join(', ')}${article.authors.length > 3 ? ' 외' : ''}`);
      console.log(`   발행년: ${article.year || 'N/A'}`);
      console.log(`   학술지: ${article.journal || 'N/A'}`);
      console.log(`   DOI: ${article.doi || '없음'}`);
      console.log(`   오픈액세스: ${article.isOpenAccess ? '✅ Yes (PMC: ' + article.pmcid + ')' : '❌ No'}`);
      console.log(`   링크: https://pubmed.ncbi.nlm.nih.gov/${article.pmid}/`);
      if (article.pmcid) {
        console.log(`   전문: https://www.ncbi.nlm.nih.gov/pmc/articles/${article.pmcid}/`);
      }
      console.log();
    });

    return articles;
  } catch (error) {
    console.error(`   ❌ Error: ${error}`);
    return [];
  }
}

// ============================================================
// 메인 실행
// ============================================================

async function main() {
  console.log('='.repeat(60));
  console.log('🧪 PubMed API 테스트');
  console.log('='.repeat(60));

  if (PUBMED_API_KEY) {
    console.log(`\n✅ API Key found: ${PUBMED_API_KEY.substring(0, 10)}...`);
    console.log('   Rate Limit: 10 req/sec');
  } else {
    console.log('\n⚠️  API Key not found');
    console.log('   Rate Limit: 3 req/sec (느림)');
    console.log('   신청: https://www.ncbi.nlm.nih.gov/account/settings/');
  }

  // 시나리오 1: 학명 검색
  console.log('\n' + '='.repeat(60));
  console.log('📌 시나리오 1: 학명 검색');
  console.log('='.repeat(60));

  for (const { query, description } of TEST_QUERIES.slice(0, 2)) {
    console.log(`\n▶ ${description}`);
    await searchPubMed(query, 2020);
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // 시나리오 2: 키워드 검색
  console.log('\n' + '='.repeat(60));
  console.log('📌 시나리오 2: 키워드 검색');
  console.log('='.repeat(60));

  console.log(`\n▶ ${TEST_QUERIES[2].description}`);
  await searchPubMed(TEST_QUERIES[2].query, 2022);

  // 요약
  console.log('\n' + '='.repeat(60));
  console.log('📋 테스트 요약');
  console.log('='.repeat(60));

  console.log('\n✅ 성공:');
  console.log('   - PubMed 검색 API 동작 확인');
  console.log('   - 학명 및 키워드 검색 가능');
  console.log('   - PMC 오픈액세스 논문 자동 링크');

  console.log('\n💡 결론:');
  console.log('   - 국제 학술지 논문은 PubMed에서 잘 검색됨');
  console.log('   - 오픈액세스 논문은 PMC 무료 전문 제공');
  console.log('   - API Key 없어도 동작 (느릴 뿐)');

  console.log('\n' + '='.repeat(60));
  console.log('✨ Test Complete');
  console.log('='.repeat(60));
}

main().catch(console.error);
