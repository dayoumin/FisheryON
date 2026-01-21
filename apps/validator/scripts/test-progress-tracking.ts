/**
 * 진행 상황 추적 기능 테스트
 *
 * 실시간 진행 상황 표시가 정상 작동하는지 확인
 */

import { searchLiterature } from '../app/services/first-record/literature/collector';
import { progressStore } from '../app/services/first-record/literature/progress-store';

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message: string, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function section(title: string) {
  console.log('\n' + '='.repeat(80));
  log(title, colors.bright + colors.cyan);
  console.log('='.repeat(80) + '\n');
}

function success(message: string) {
  log(`✓ ${message}`, colors.green);
}

function error(message: string) {
  log(`✗ ${message}`, colors.red);
}

function info(message: string) {
  log(`ℹ ${message}`, colors.blue);
}

/**
 * 진행 상황 폴링 시뮬레이션
 */
async function simulateProgressPolling(sessionId: string, duration: number) {
  const startTime = Date.now();
  const updates: any[] = [];

  return new Promise((resolve) => {
    const interval = setInterval(() => {
      const progress = progressStore.get(sessionId);
      const elapsed = Date.now() - startTime;

      if (progress) {
        updates.push({
          elapsed,
          completedSources: progress.completedSources,
          totalSources: progress.totalSources,
          totalResults: progress.totalResults,
          sources: { ...progress.sources },
        });

        // 콘솔 출력
        console.log(`\n[${elapsed}ms] Progress Update:`);
        console.log(`  Completed: ${progress.completedSources}/${progress.totalSources}`);
        console.log(`  Total Results: ${progress.totalResults}`);
        Object.entries(progress.sources).forEach(([source, status]) => {
          console.log(
            `    ${source}: ${status.status} (${status.resultCount} results, ${status.elapsed.toFixed(2)}s)`
          );
        });

        if (progress.isComplete) {
          clearInterval(interval);
          resolve(updates);
        }
      }

      if (elapsed > duration) {
        clearInterval(interval);
        resolve(updates);
      }
    }, 500); // 500ms 폴링 간격
  });
}

/**
 * Test 1: 기본 진행 상황 추적
 */
async function testBasicProgressTracking() {
  section('Test 1: 기본 진행 상황 추적');

  const scientificName = 'Sebastes schlegelii';
  const sessionId = crypto.randomUUID();

  info(`Scientific name: ${scientificName}`);
  info(`Session ID: ${sessionId}`);

  // 검색과 폴링을 병렬 실행
  const [searchResult, updates] = await Promise.all([
    searchLiterature(scientificName, [], {
      maxResultsPerSource: 5,
      includeKoreaKeyword: true,
      sessionId,
    }),
    simulateProgressPolling(sessionId, 10000), // 최대 10초
  ]);

  // 결과 검증
  console.log('\n' + '-'.repeat(80));
  info('검증 결과:');

  if ((updates as any[]).length > 0) {
    success(`진행 상황 업데이트: ${(updates as any[]).length}회 수신`);
  } else {
    error('진행 상황 업데이트가 없음');
  }

  if (searchResult.items.length > 0) {
    success(`문헌 검색 완료: ${searchResult.items.length}건`);
  } else {
    error('문헌 검색 결과 없음');
  }

  // 진행 상황 완료 확인
  const finalProgress = progressStore.get(sessionId);
  if (finalProgress?.isComplete) {
    success('진행 상황이 완료로 표시됨');
  } else {
    error('진행 상황이 완료되지 않음');
  }

  // 각 소스가 완료/에러 상태인지 확인
  let allSourcesFinished = true;
  if (finalProgress) {
    Object.entries(finalProgress.sources).forEach(([source, status]) => {
      if (status.status !== 'completed' && status.status !== 'error') {
        allSourcesFinished = false;
        error(`${source}가 완료되지 않음: ${status.status}`);
      }
    });
  }

  if (allSourcesFinished) {
    success('모든 소스가 완료/에러 상태');
  }

  return { updates, searchResult, finalProgress };
}

/**
 * Test 2: 여러 세션 동시 추적
 */
async function testMultipleSessions() {
  section('Test 2: 여러 세션 동시 추적');

  const species = [
    { name: 'Scomber japonicus', common: '고등어' },
    { name: 'Thunnus obesus', common: '눈다랑어' },
  ];

  const sessions = species.map((sp) => ({
    sessionId: crypto.randomUUID(),
    scientificName: sp.name,
    common: sp.common,
  }));

  info(`동시 실행: ${sessions.length}개 세션`);

  // 모든 검색 병렬 실행
  const results = await Promise.all(
    sessions.map((session) =>
      searchLiterature(session.scientificName, [], {
        maxResultsPerSource: 3,
        includeKoreaKeyword: true,
        sessionId: session.sessionId,
      })
    )
  );

  // 각 세션 결과 확인
  sessions.forEach((session, idx) => {
    const result = results[idx];
    const progress = progressStore.get(session.sessionId);

    console.log(`\n${session.scientificName} (${session.common}):`);
    info(`  결과: ${result.items.length}건`);
    info(`  완료: ${progress?.isComplete ? 'Yes' : 'No'}`);

    if (progress?.isComplete && result.items.length > 0) {
      success(`  ✓ 정상 완료`);
    }
  });
}

/**
 * Test 3: 저장소 자동 정리 확인
 */
async function testStoreCleanup() {
  section('Test 3: 저장소 크기 확인');

  const storeSize = progressStore.size();
  info(`현재 저장소 크기: ${storeSize}개 세션`);

  if (storeSize < 10) {
    success('저장소 크기가 적절함 (< 10)');
  } else {
    error(`저장소 크기가 큼: ${storeSize}개`);
  }

  info('Note: 5분 후 자동 정리됨');
}

async function main() {
  log('\n', colors.bright + colors.cyan);
  log('═══════════════════════════════════════════════════════════════════════════════');
  log('                      진행 상황 추적 기능 테스트                               ');
  log('═══════════════════════════════════════════════════════════════════════════════');
  log('', colors.reset);

  try {
    await testBasicProgressTracking();
    await testMultipleSessions();
    await testStoreCleanup();

    section('테스트 완료');
    success('진행 상황 추적 기능이 정상 작동합니다!');
  } catch (err) {
    section('테스트 실패');
    error(`오류: ${err instanceof Error ? err.message : String(err)}`);
    if (err instanceof Error && err.stack) {
      console.error(err.stack);
    }
    process.exit(1);
  }
}

main();
