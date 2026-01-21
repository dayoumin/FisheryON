/**
 * OpenAlex API 테스트
 *
 * 참고: https://docs.openalex.org/api-entities/works/search-works
 */

interface OpenAlexWork {
  id: string;
  doi: string | null;
  title: string;
  display_name: string;
  publication_year: number;
  publication_date: string;
  type: string;
  cited_by_count: number;
  is_retracted: boolean;
  is_paratext: boolean;
  primary_location: {
    source: {
      id: string;
      display_name: string;
      issn_l: string | null;
      type: string;
    } | null;
  } | null;
  authorships: Array<{
    author_position: string;
    author: {
      id: string;
      display_name: string;
    };
  }>;
  abstract_inverted_index: Record<string, number[]> | null;
  concepts: Array<{
    id: string;
    display_name: string;
    score: number;
  }>;
}

interface OpenAlexResponse {
  meta: {
    count: number;
    db_response_time_ms: number;
    page: number;
    per_page: number;
  };
  results: OpenAlexWork[];
}

/**
 * Abstract inverted index를 일반 텍스트로 변환
 */
function invertedIndexToText(invertedIndex: Record<string, number[]> | null): string {
  if (!invertedIndex) return '';

  const words: [string, number][] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words.push([word, pos]);
    }
  }

  words.sort((a, b) => a[1] - b[1]);
  return words.map(([word]) => word).join(' ');
}

/**
 * OpenAlex에서 키워드로 논문 검색
 */
async function searchOpenAlex(keyword: string, fromDate?: string) {
  const baseUrl = 'https://api.openalex.org/works';

  // 필터 구성
  const filters: string[] = [];

  // 날짜 필터 (최근 1주일)
  if (fromDate) {
    filters.push(`from_publication_date:${fromDate}`);
  }

  // 오픈액세스 우선 (선택사항)
  // filters.push('is_oa:true');

  const filterParam = filters.length > 0 ? `&filter=${filters.join(',')}` : '';

  // URL 구성
  const url = `${baseUrl}?search=${encodeURIComponent(keyword)}&per-page=25&sort=publication_date:desc${filterParam}`;

  console.log(`[OpenAlex] Searching: ${keyword}`);
  console.log(`[OpenAlex] URL: ${url}\n`);

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'FisheryON/1.0 (mailto:your-email@example.com)',
    },
  });

  if (!response.ok) {
    throw new Error(`OpenAlex API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as OpenAlexResponse;

  console.log(`[OpenAlex] Found ${data.meta.count} results`);
  console.log(`[OpenAlex] Response time: ${data.meta.db_response_time_ms}ms\n`);

  return data;
}

/**
 * 결과를 보기 좋게 출력
 */
function printResults(data: OpenAlexResponse) {
  console.log('='.repeat(80));
  console.log(`📚 Recent Papers (${data.results.length} of ${data.meta.count} total)`);
  console.log('='.repeat(80));
  console.log();

  data.results.forEach((work, index) => {
    console.log(`${index + 1}. ${work.display_name}`);
    console.log(`   Year: ${work.publication_year} | Citations: ${work.cited_by_count}`);

    // 저자
    const authors = work.authorships.slice(0, 3).map(a => a.author.display_name);
    if (work.authorships.length > 3) {
      authors.push('et al.');
    }
    console.log(`   Authors: ${authors.join(', ')}`);

    // 저널
    if (work.primary_location?.source) {
      console.log(`   Journal: ${work.primary_location.source.display_name}`);
    }

    // DOI
    if (work.doi) {
      console.log(`   DOI: ${work.doi}`);
    }

    // Abstract (처음 200자)
    const abstract = invertedIndexToText(work.abstract_inverted_index);
    if (abstract) {
      const preview = abstract.substring(0, 200) + (abstract.length > 200 ? '...' : '');
      console.log(`   Abstract: ${preview}`);
    }

    console.log();
  });
}

/**
 * 메인 테스트
 */
async function main() {
  try {
    // 테스트 키워드
    const keywords = ['AI aquaculture', 'eDNA fish', 'climate change fisheries'];

    // 최근 1개월 논문
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    const fromDate = oneMonthAgo.toISOString().split('T')[0];

    for (const keyword of keywords) {
      console.log(`\n${'='.repeat(80)}`);
      console.log(`🔍 Testing keyword: "${keyword}"`);
      console.log(`   Date range: ${fromDate} ~ now`);
      console.log('='.repeat(80));
      console.log();

      const data = await searchOpenAlex(keyword, fromDate);
      printResults(data);

      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log('\n✅ Test completed successfully!');

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

main();
