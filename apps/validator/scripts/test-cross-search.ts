/**
 * 교차 검색 테스트: 국회도서관 + OpenAlex
 *
 * 플로우:
 * 1. 국회도서관에서 "넙치" 검색 → 제목 리스트
 * 2. 각 제목으로 OpenAlex 검색 → 초록, DOI, PDF 보완
 *
 * 실행: npx tsx scripts/test-cross-search.ts
 */

import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

const NANET_API_KEY = process.env.NANET_API_KEY;

// ============================================================
// 1. 국회도서관 검색
// ============================================================

async function searchNanet(query: string, startYear?: number) {
  console.log('\n' + '='.repeat(60));
  console.log(`🔍 국회도서관 검색: "${query}"${startYear ? ` (${startYear}년 이후)` : ''}`);
  console.log('='.repeat(60));

  const params: Record<string, string> = {
    authKey: NANET_API_KEY!,
    searchTerm: query,
    searchRange: 'ARTICLE',
    pageNo: '1',
    printRowCnt: '3', // 상위 3개만
  };

  if (startYear) {
    params.startYear = startYear.toString();
    params.endYear = new Date().getFullYear().toString();
  }

  const body = new URLSearchParams(params);

  const response = await fetch('http://losi-api.nanet.go.kr/searchTotal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    },
    body: body.toString(),
  });

  const data = await response.json();
  const searchList = data.result?.[0]?.searchList || [];

  console.log(`\n✅ 검색 결과: ${searchList.length}건\n`);

  return searchList.map((item: any) => ({
    title: item.title,
    authors: item.authorList?.map((a: any) => a.name) || [],
    year: item.pubYear,
    publisher: item.publisher,
    lodID: item.lodID,
    divFlag: item.divFlag,
  }));
}

// ============================================================
// 2. OpenAlex 제목 검색
// ============================================================

async function searchOpenAlexByDOI(doi: string) {
  console.log(`\n🔍 OpenAlex DOI 검색: ${doi}`);

  // DOI에서 https://doi.org/ 제거
  const cleanDOI = doi.replace(/^https?:\/\/doi\.org\//, '');
  const url = `https://api.openalex.org/works/doi:${cleanDOI}`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'FisheryON-Validator/1.0 (mailto:your-email@example.com)',
      },
    });

    if (!response.ok) {
      console.log('   ❌ OpenAlex에서 매칭되는 논문 없음');
      return null;
    }

    const work = await response.json();

    console.log('   ✅ 매칭 성공!');
    console.log(`   제목: ${work.title}`);
    console.log(`   인용: ${work.cited_by_count || 0}회`);
    console.log(`   오픈액세스: ${work.open_access?.is_oa ? 'Yes' : 'No'}`);

    return {
      doi: work.doi,
      abstract: work.abstract_inverted_index
        ? reconstructAbstract(work.abstract_inverted_index)
        : null,
      citationCount: work.cited_by_count,
      openAccessUrl: work.open_access?.oa_url,
      pdfUrl: work.best_oa_location?.pdf_url,
    };
  } catch (error) {
    console.log(`   ❌ OpenAlex 검색 실패: ${error}`);
    return null;
  }
}

async function searchOpenAlexByTitle(title: string) {
  console.log(`\n🔍 OpenAlex 제목 검색: "${title.substring(0, 50)}..."`);

  // 제목에서 특수문자 제거 및 정규화
  const cleanTitle = title
    .replace(/[()[\]{}]/g, '') // 괄호 제거
    .replace(/\s+/g, ' ') // 공백 정규화
    .trim();

  const encodedTitle = encodeURIComponent(cleanTitle);
  const url = `https://api.openalex.org/works?filter=title.search:${encodedTitle}&per-page=1`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'FisheryON-Validator/1.0 (mailto:your-email@example.com)',
      },
    });

    const data = await response.json();
    const work = data.results?.[0];

    if (!work) {
      console.log('   ❌ OpenAlex에서 매칭되는 논문 없음');
      return null;
    }

    console.log('   ✅ 매칭 성공!');
    console.log(`   제목 유사도: ${work.title}`);
    console.log(`   DOI: ${work.doi || 'N/A'}`);
    console.log(`   인용: ${work.cited_by_count || 0}회`);

    return {
      doi: work.doi,
      abstract: work.abstract_inverted_index
        ? reconstructAbstract(work.abstract_inverted_index)
        : null,
      citationCount: work.cited_by_count,
      openAccessUrl: work.open_access?.oa_url,
      pdfUrl: work.best_oa_location?.pdf_url,
    };
  } catch (error) {
    console.log(`   ❌ OpenAlex 검색 실패: ${error}`);
    return null;
  }
}

// 초록 재구성 (OpenAlex inverted index → 텍스트)
function reconstructAbstract(invertedIndex: Record<string, number[]>): string {
  const words: string[] = [];

  Object.entries(invertedIndex).forEach(([word, positions]) => {
    positions.forEach(pos => {
      words[pos] = word;
    });
  });

  return words.join(' ').substring(0, 500); // 500자만
}

// ============================================================
// 3. 결과 병합 (Enrich)
// ============================================================

async function enrichPaper(nanetPaper: any) {
  console.log('\n' + '='.repeat(60));
  console.log(`📚 논문 정보 보완: ${nanetPaper.title.substring(0, 40)}...`);
  console.log('='.repeat(60));

  // 국회도서관 상세보기
  console.log('\n1️⃣ 국회도서관 상세보기...');
  const nanetDetail = await getNanetDetail(nanetPaper.lodID, nanetPaper.divFlag);

  // OpenAlex 검색 (DOI 우선, 없으면 제목)
  let openAlexData = null;
  if (nanetDetail?.doi) {
    console.log('\n2️⃣ OpenAlex DOI 검색...');
    openAlexData = await searchOpenAlexByDOI(nanetDetail.doi);
  }

  if (!openAlexData) {
    console.log('\n2️⃣ OpenAlex 제목 검색...');
    openAlexData = await searchOpenAlexByTitle(nanetPaper.title);
  }

  // 결과 병합
  const enriched = {
    // 기본 정보 (국회도서관)
    title: nanetPaper.title,
    authors: nanetPaper.authors,
    year: nanetPaper.year,
    publisher: nanetPaper.publisher,

    // 상세 정보 (국회도서관 상세보기)
    keywords: nanetDetail?.keyword || [],
    journal: nanetDetail?.journalName,

    // 보완 정보 (OpenAlex or 국회도서관)
    abstract: nanetDetail?.abst || openAlexData?.abstract || null,
    doi: nanetDetail?.doi || openAlexData?.doi || null,
    pdfUrl: openAlexData?.pdfUrl || nanetDetail?.docUrl || null,

    // 추가 정보 (OpenAlex)
    citationCount: openAlexData?.citationCount || null,
    openAccessUrl: openAlexData?.openAccessUrl || null,
  };

  console.log('\n✨ 최종 결과:');
  console.log(`   제목: ${enriched.title}`);
  console.log(`   저자: ${enriched.authors.join(', ')}`);
  console.log(`   초록: ${enriched.abstract ? '✅ 있음' : '❌ 없음'}`);
  console.log(`   DOI: ${enriched.doi || '❌ 없음'}`);
  console.log(`   PDF: ${enriched.pdfUrl || '❌ 없음'}`);
  console.log(`   인용: ${enriched.citationCount || 0}회`);

  return enriched;
}

async function getNanetDetail(lodID: string, divFlag: string) {
  const body = new URLSearchParams({
    authKey: NANET_API_KEY!,
    lodID,
    divFlag,
  });

  const response = await fetch('http://losi-api.nanet.go.kr/searchView', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    },
    body: body.toString(),
  });

  const data = await response.json();
  return data.result?.[0]?.searchView;
}

// ============================================================
// 메인 실행
// ============================================================

async function main() {
  console.log('='.repeat(60));
  console.log('🧪 교차 검색 테스트: 국회도서관 + OpenAlex');
  console.log('='.repeat(60));

  if (!NANET_API_KEY) {
    console.error('\n❌ Error: NANET_API_KEY not found');
    process.exit(1);
  }

  // 1. 국회도서관 검색
  console.log('\n📌 시나리오 1: 영문 논문 (aquaculture, 2020년 이후)');
  const nanetResults1 = await searchNanet('aquaculture', 2020);
  if (nanetResults1.length > 0) {
    await enrichPaper(nanetResults1[0]);
  }

  // 2. 한글 논문 테스트
  console.log('\n📌 시나리오 2: 한글 논문 (넙치, 전체)');
  const nanetResults = await searchNanet('넙치');

  if (nanetResults.length === 0) {
    console.log('\n⚠️  검색 결과가 없습니다.');
    return;
  }

  // 2. 첫 번째 논문만 교차 검색 테스트
  console.log('\n' + '='.repeat(60));
  console.log('📊 교차 검색 시작 (첫 번째 논문만)');
  console.log('='.repeat(60));

  const enrichedPaper = await enrichPaper(nanetResults[0]);

  // 3. 요약
  console.log('\n' + '='.repeat(60));
  console.log('📋 테스트 요약');
  console.log('='.repeat(60));

  console.log('\n✅ 성공:');
  console.log(`   - 국회도서관 검색: ${nanetResults.length}건`);
  console.log(`   - 정보 보완: ${enrichedPaper.abstract ? '초록 확보' : '초록 없음'}`);
  console.log(`   - DOI: ${enrichedPaper.doi ? '있음' : '없음'}`);
  console.log(`   - PDF: ${enrichedPaper.pdfUrl ? '있음' : '없음'}`);

  console.log('\n💡 결론:');
  if (enrichedPaper.abstract && !nanetResults[0].abstract) {
    console.log('   OpenAlex를 통해 초록을 성공적으로 보완했습니다!');
  }
  if (enrichedPaper.pdfUrl) {
    console.log('   무료 PDF 링크를 찾았습니다!');
  }

  console.log('\n' + '='.repeat(60));
  console.log('✨ Test Complete');
  console.log('='.repeat(60));
}

main().catch(console.error);
