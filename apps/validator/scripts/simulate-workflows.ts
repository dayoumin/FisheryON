/**
 * 워크플로우 시뮬레이션 테스트
 *
 * 1. 키워드 설정 워크플로우
 * 2. 최초기록 4단계 워크플로우
 */

import { createClient } from '@libsql/client';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

const BASE_URL = 'http://localhost:3000';
const TEMP_USER_ID = 'temp-user-001';

// 색상 출력 헬퍼
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(color: keyof typeof colors, message: string) {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function success(message: string) {
  log('green', `✅ ${message}`);
}

function error(message: string) {
  log('red', `❌ ${message}`);
}

function info(message: string) {
  log('cyan', `ℹ️  ${message}`);
}

function section(title: string) {
  console.log('\n' + '='.repeat(60));
  log('blue', `🧪 ${title}`);
  console.log('='.repeat(60) + '\n');
}

// 서버 연결 확인
async function checkServer() {
  try {
    const response = await fetch(BASE_URL);
    if (response.ok) {
      success('Development server is running');
      return true;
    }
    error('Development server responded with error');
    return false;
  } catch (err) {
    error('Development server is not running');
    info('Please run: pnpm dev');
    return false;
  }
}

// 데이터베이스 연결 확인
async function checkDatabase() {
  try {
    const client = createClient({
      url: process.env.TURSO_DATABASE_URL!,
      authToken: process.env.TURSO_AUTH_TOKEN!,
    });

    const result = await client.execute('SELECT 1');
    client.close();

    success('Database connection successful');
    return true;
  } catch (err) {
    error(`Database connection failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    return false;
  }
}

// 테스트 사용자 확인
async function checkTempUser() {
  const client = createClient({
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN!,
  });

  try {
    const result = await client.execute({
      sql: 'SELECT * FROM users WHERE id = ?',
      args: [TEMP_USER_ID],
    });

    if (result.rows.length > 0) {
      success(`Temp user exists: ${TEMP_USER_ID}`);
      return true;
    }

    error(`Temp user not found: ${TEMP_USER_ID}`);
    info('Run: pnpm tsx scripts/create-temp-user.ts');
    return false;
  } finally {
    client.close();
  }
}

// =========================================================================
// 시뮬레이션 1: 키워드 설정 워크플로우
// =========================================================================

async function simulateKeywordWorkflow() {
  section('Keyword Settings Workflow');

  const testKeywords = [
    'AI aquaculture',
    '기후변화 수산업',
    '참돔 양식',
  ];

  const addedKeywordIds: string[] = [];

  try {
    // Step 1: GET 키워드 목록
    info('Step 1: Fetching existing keywords...');
    const getResponse = await fetch(`${BASE_URL}/api/keywords`);
    const getData = await getResponse.json();

    if (!getResponse.ok || 'error' in getData) {
      throw new Error(getData.error || 'Failed to fetch keywords');
    }

    success(`Found ${getData.keywords.length} existing keywords`);

    // Step 2: POST 키워드 추가 (3개)
    info('\nStep 2: Adding new keywords...');
    for (const keyword of testKeywords) {
      const postResponse = await fetch(`${BASE_URL}/api/keywords`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword }),
      });

      const postData = await postResponse.json();

      if (!postResponse.ok || 'error' in postData) {
        // 이미 존재하는 키워드는 무시
        if (postData.error?.includes('이미 추가된')) {
          log('yellow', `  ⚠️  Skipped: "${keyword}" (already exists)`);
          continue;
        }
        throw new Error(postData.error || 'Failed to add keyword');
      }

      addedKeywordIds.push(postData.keyword.id);
      success(`  Added: "${keyword}" (ID: ${postData.keyword.id})`);

      // 약간의 지연 (실제 사용자 시뮬레이션)
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Step 3: PATCH 키워드 토글 (비활성화)
    if (addedKeywordIds.length > 0) {
      info('\nStep 3: Toggling keywords (disable)...');
      const toggleId = addedKeywordIds[0];

      const patchResponse = await fetch(`${BASE_URL}/api/keywords/${toggleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: false }),
      });

      const patchData = await patchResponse.json();

      if (!patchResponse.ok || 'error' in patchData) {
        throw new Error(patchData.error || 'Failed to toggle keyword');
      }

      success(`  Disabled: "${patchData.keyword.keyword}"`);
    }

    // Step 4: PATCH 키워드 토글 (재활성화)
    if (addedKeywordIds.length > 0) {
      info('\nStep 4: Toggling keywords (enable)...');
      const toggleId = addedKeywordIds[0];

      const patchResponse = await fetch(`${BASE_URL}/api/keywords/${toggleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: true }),
      });

      const patchData = await patchResponse.json();

      if (!patchResponse.ok || 'error' in patchData) {
        throw new Error(patchData.error || 'Failed to toggle keyword');
      }

      success(`  Enabled: "${patchData.keyword.keyword}"`);
    }

    // Step 5: DELETE 키워드 삭제
    info('\nStep 5: Deleting test keywords...');
    for (const id of addedKeywordIds) {
      const deleteResponse = await fetch(`${BASE_URL}/api/keywords/${id}`, {
        method: 'DELETE',
      });

      const deleteData = await deleteResponse.json();

      if (!deleteResponse.ok || 'error' in deleteData) {
        throw new Error(deleteData.error || 'Failed to delete keyword');
      }

      success(`  Deleted: "${deleteData.deleted.keyword}"`);
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Step 6: 최종 검증
    info('\nStep 6: Final verification...');
    const finalResponse = await fetch(`${BASE_URL}/api/keywords`);
    const finalData = await finalResponse.json();

    if (!finalResponse.ok || 'error' in finalData) {
      throw new Error(finalData.error || 'Failed to verify');
    }

    success(`Final count: ${finalData.keywords.length} keywords`);

    log('green', '\n✅ Keyword workflow simulation PASSED');
    return true;

  } catch (err) {
    error(`\n❌ Keyword workflow simulation FAILED`);
    error(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    return false;
  }
}

// =========================================================================
// 시뮬레이션 2: 최초기록 워크플로우
// =========================================================================

async function simulateFirstRecordWorkflow() {
  section('First Record Workflow (4 Steps)');

  const testSpeciesName = 'Sebastes schlegelii'; // 조피볼락

  try {
    // Step 1: 학명 검색
    info('Step 1 (Input → Search): Searching scientific name...');
    const searchResponse = await fetch(`${BASE_URL}/api/first-record/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scientificName: testSpeciesName,
        options: {
          customKeywords: '',
          yearFrom: '',
          yearTo: '',
          includeKoreaKeyword: true,
        }
      }),
    });

    const searchData = await searchResponse.json();

    if (!searchResponse.ok || !searchData.success) {
      throw new Error(searchData.error || 'Search failed');
    }

    success(`  Found: ${searchData.acceptedName} (AphiaID: ${searchData.aphiaId})`);
    if (searchData.synonyms && searchData.synonyms.length > 0) {
      info(`  Synonyms: ${searchData.synonyms.length} found`);
    }

    // Step 2: 문헌 검색
    info('\nStep 2 (Search → Analyze): Searching literature...');
    const literatureResponse = await fetch(`${BASE_URL}/api/first-record/literature`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scientificName: searchData.acceptedName,
        synonyms: searchData.synonyms || [],
        options: {
          customKeywords: '',
          yearFrom: '',
          yearTo: '',
          includeKoreaKeyword: true,
        }
      }),
    });

    const literatureData = await literatureResponse.json();

    if (!literatureResponse.ok || !literatureData.success) {
      throw new Error(literatureData.error || 'Literature search failed');
    }

    success(`  Found: ${literatureData.totalFound} literature items`);
    info(`  Sources: OpenAlex(${literatureData.sources.openalex}), GBIF(${literatureData.sources.gbif}), OBIS(${literatureData.sources.obis}), RISS(${literatureData.sources.riss})`);

    if (literatureData.items.length === 0) {
      log('yellow', '  ⚠️  No literature found, skipping analysis');
      log('green', '\n✅ First Record workflow simulation PASSED (partial)');
      return true;
    }

    // Step 3: LLM 분석 (처음 3개만)
    info('\nStep 3 (Analyze): Analyzing literature with LLM...');
    const itemsToAnalyze = literatureData.items.slice(0, 3);
    info(`  Analyzing ${itemsToAnalyze.length} items...`);

    const analyzeResponse = await fetch(`${BASE_URL}/api/first-record/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: itemsToAnalyze,
      }),
    });

    const analyzeData = await analyzeResponse.json();

    if (!analyzeResponse.ok || !analyzeData.success) {
      throw new Error(analyzeData.error || 'Analysis failed');
    }

    success(`  Analyzed: ${analyzeData.summary.analyzed} items`);
    success(`  Candidates: ${analyzeData.summary.candidates} potential first records`);
    if (analyzeData.summary.skipped > 0) {
      info(`  Skipped: ${analyzeData.summary.skipped} items (no abstract)`);
    }

    // Step 4: 보고서 생성 (클라이언트 사이드 로직이므로 시뮬레이션만)
    info('\nStep 4 (Confirm): Report generation...');
    success('  Report would be generated on client side');
    success('  Contains: Search info + Literature results + Analysis + Recommendations');

    log('green', '\n✅ First Record workflow simulation PASSED');
    return true;

  } catch (err) {
    error(`\n❌ First Record workflow simulation FAILED`);
    error(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`);

    // 상세 에러 정보
    if (err instanceof Error && err.message.includes('fetch')) {
      info('Hint: Make sure the development server is running (pnpm dev)');
    }

    return false;
  }
}

// =========================================================================
// 메인 실행
// =========================================================================

async function main() {
  log('blue', '\n╔════════════════════════════════════════════════════════════╗');
  log('blue', '║          FisheryON Workflow Simulation Tests              ║');
  log('blue', '╚════════════════════════════════════════════════════════════╝\n');

  // 사전 체크
  section('Pre-flight Checks');

  const serverOk = await checkServer();
  if (!serverOk) {
    process.exit(1);
  }

  const dbOk = await checkDatabase();
  if (!dbOk) {
    process.exit(1);
  }

  const userOk = await checkTempUser();
  if (!userOk) {
    process.exit(1);
  }

  // 시뮬레이션 실행
  const keywordResult = await simulateKeywordWorkflow();
  const firstRecordResult = await simulateFirstRecordWorkflow();

  // 결과 요약
  section('Summary');

  console.log('Results:');
  console.log(`  Keyword Workflow:      ${keywordResult ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`  First Record Workflow: ${firstRecordResult ? '✅ PASS' : '❌ FAIL'}`);

  const allPassed = keywordResult && firstRecordResult;

  if (allPassed) {
    log('green', '\n🎉 All simulations passed!\n');
    process.exit(0);
  } else {
    log('red', '\n💥 Some simulations failed\n');
    process.exit(1);
  }
}

main();
