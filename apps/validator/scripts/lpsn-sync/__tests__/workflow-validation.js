const fs = require('fs');
const path = require('path');
const yaml = require('yaml');

/**
 * GitHub Actions 워크플로우 검증 스크립트
 *
 * 검증 항목:
 * 1. YAML 구문 유효성
 * 2. Permissions 블록 존재 여부
 * 3. Concurrency 블록 검증
 * 4. Secret 검증 로직 안전성
 * 5. Cache 키 최적화
 */

const WORKFLOW_PATH = path.join(__dirname, '../../../.github/workflows/lpsn-sync.yml');

// 색상 출력 (터미널)
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// 워크플로우 파일 로드
function loadWorkflow() {
  try {
    const content = fs.readFileSync(WORKFLOW_PATH, 'utf8');
    return yaml.parse(content);
  } catch (error) {
    throw new Error(`워크플로우 파일 로드 실패: ${error.message}`);
  }
}

// 1. YAML 구문 검증
function validateYamlSyntax() {
  log('\n[Test 1] YAML 구문 검증', 'blue');

  try {
    const workflow = loadWorkflow();

    if (!workflow || typeof workflow !== 'object') {
      throw new Error('워크플로우가 유효한 객체가 아닙니다.');
    }

    log('✅ YAML 구문 유효', 'green');
    return { passed: true };
  } catch (error) {
    log(`❌ YAML 구문 오류: ${error.message}`, 'red');
    return { passed: false, error: error.message };
  }
}

// 2. Permissions 블록 검증
function validatePermissions() {
  log('\n[Test 2] Permissions 블록 검증', 'blue');

  const workflow = loadWorkflow();
  const job = workflow.jobs['check-and-sync'];

  const results = [];

  // Permissions 존재 확인
  if (!job.permissions) {
    log('❌ Permissions 블록이 없습니다.', 'red');
    results.push({ passed: false, message: 'Permissions 블록 누락' });
  } else {
    log('✅ Permissions 블록 존재', 'green');

    // contents: write 확인
    if (job.permissions.contents === 'write') {
      log('✅ contents: write 설정됨', 'green');
      results.push({ passed: true, message: 'contents: write' });
    } else {
      log('❌ contents: write 누락', 'red');
      results.push({ passed: false, message: 'contents: write 누락' });
    }

    // issues: write 확인
    if (job.permissions.issues === 'write') {
      log('✅ issues: write 설정됨', 'green');
      results.push({ passed: true, message: 'issues: write' });
    } else {
      log('❌ issues: write 누락', 'red');
      results.push({ passed: false, message: 'issues: write 누락' });
    }
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 3. Concurrency 블록 검증
function validateConcurrency() {
  log('\n[Test 3] Concurrency 블록 검증', 'blue');

  const workflow = loadWorkflow();
  const results = [];

  // Concurrency 존재 확인
  if (!workflow.concurrency) {
    log('❌ Concurrency 블록이 없습니다.', 'red');
    results.push({ passed: false, message: 'Concurrency 블록 누락' });
  } else {
    log('✅ Concurrency 블록 존재', 'green');

    // group 필드 확인
    if (workflow.concurrency.group) {
      const expectedGroup = 'lpsn-sync-${{ github.ref }}';
      if (workflow.concurrency.group === expectedGroup) {
        log(`✅ Group: ${workflow.concurrency.group}`, 'green');
        results.push({ passed: true, message: 'Group 설정 정확' });
      } else {
        log(`⚠️ Group이 예상과 다름: ${workflow.concurrency.group}`, 'yellow');
        results.push({ passed: true, message: 'Group 설정 (다른 패턴)' });
      }
    } else {
      log('❌ Group 필드 누락', 'red');
      results.push({ passed: false, message: 'Group 필드 누락' });
    }

    // cancel-in-progress 확인
    if (workflow.concurrency['cancel-in-progress'] === false) {
      log('✅ cancel-in-progress: false (안전한 큐잉)', 'green');
      results.push({ passed: true, message: 'cancel-in-progress: false' });
    } else if (workflow.concurrency['cancel-in-progress'] === true) {
      log('⚠️ cancel-in-progress: true (이전 실행 취소됨)', 'yellow');
      results.push({ passed: true, message: 'cancel-in-progress: true' });
    } else {
      log('❌ cancel-in-progress 설정 없음', 'red');
      results.push({ passed: false, message: 'cancel-in-progress 누락' });
    }
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 4. Secret 검증 로직 안전성
function validateSecretHandling() {
  log('\n[Test 4] Secret 검증 로직 안전성', 'blue');

  const content = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const results = [];

  // 위험한 패턴: ${{ secrets.XXX }}를 직접 bash에서 사용
  const dangerousPattern = /if \[ -z "\$\{\{ secrets\.\w+ \}\}" \]/g;
  const dangerousMatches = content.match(dangerousPattern);

  if (dangerousMatches) {
    log(`❌ 위험: secrets를 직접 bash에서 참조 (${dangerousMatches.length}건)`, 'red');
    log('   권장: env 블록을 통해 환경변수로 전달', 'yellow');

    dangerousMatches.forEach(match => {
      log(`   - ${match}`, 'red');
    });

    results.push({
      passed: false,
      message: `직접 secret 참조 ${dangerousMatches.length}건`,
      critical: true
    });
  } else {
    log('✅ Secret을 안전하게 처리 (env 블록 사용)', 'green');
    results.push({ passed: true, message: 'Secret 안전 처리' });
  }

  // exit 1 확인 (secret 누락 시 실패해야 함)
  const exitOnMissingSecret = /exit 1/.test(content);

  if (exitOnMissingSecret) {
    log('✅ Secret 누락 시 워크플로우 실패 (exit 1)', 'green');
    results.push({ passed: true, message: 'Secret 누락 시 실패' });
  } else {
    log('❌ Secret 누락 시에도 워크플로우 계속 진행 (위험)', 'red');
    results.push({ passed: false, message: 'Secret 누락 시 실패 로직 없음' });
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 5. Cache 키 최적화 검증
function validateCacheStrategy() {
  log('\n[Test 5] Cache 키 최적화 검증', 'blue');

  const workflow = loadWorkflow();
  const cacheStep = workflow.jobs['check-and-sync'].steps.find(
    step => step.name && step.name.includes('캐시')
  );

  const results = [];

  if (!cacheStep) {
    log('❌ Cache 스텝을 찾을 수 없습니다.', 'red');
    results.push({ passed: false, message: 'Cache 스텝 누락' });
    return { passed: false, results };
  }

  log('✅ Cache 스텝 존재', 'green');

  // Cache key 확인
  const cacheKey = cacheStep.with?.key;

  if (!cacheKey) {
    log('❌ Cache key가 없습니다.', 'red');
    results.push({ passed: false, message: 'Cache key 누락' });
  } else {
    log(`Cache key: ${cacheKey}`, 'blue');

    // lpsn-sync/package-lock.json만 해시하는지 확인
    if (cacheKey.includes('scripts/lpsn-sync/package-lock.json')) {
      log('✅ LPSN 전용 package-lock.json 해시 (최적화됨)', 'green');
      results.push({ passed: true, message: 'Cache key 최적화' });
    } else if (cacheKey.includes('**/package-lock.json')) {
      log('⚠️ 전체 package-lock.json 해시 (불필요한 캐시 무효화)', 'yellow');
      results.push({ passed: false, message: 'Cache key 과도하게 넓음' });
    } else {
      log(`⚠️ Cache key 패턴 확인 필요: ${cacheKey}`, 'yellow');
      results.push({ passed: true, message: 'Cache key 존재 (패턴 다름)' });
    }
  }

  // Restore keys 확인
  const restoreKeys = cacheStep.with?.['restore-keys'];

  if (restoreKeys) {
    log('✅ Restore keys 설정됨 (부분 일치 지원)', 'green');
    results.push({ passed: true, message: 'Restore keys 설정' });
  } else {
    log('⚠️ Restore keys 없음 (캐시 미스 시 완전 재설치)', 'yellow');
    results.push({ passed: true, message: 'Restore keys 없음 (선택사항)' });
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 6. 워크플로우 구조 검증
function validateWorkflowStructure() {
  log('\n[Test 6] 워크플로우 구조 검증', 'blue');

  const workflow = loadWorkflow();
  const results = [];

  // name 필드 확인
  if (workflow.name) {
    log(`✅ 워크플로우 이름: ${workflow.name}`, 'green');
    results.push({ passed: true, message: '워크플로우 이름 존재' });
  } else {
    log('⚠️ 워크플로우 이름 없음', 'yellow');
    results.push({ passed: true, message: '워크플로우 이름 없음 (선택사항)' });
  }

  // on 필드 확인
  if (workflow.on) {
    log('✅ 트리거 설정 존재', 'green');

    // schedule 확인
    if (workflow.on.schedule) {
      log(`  - Schedule: ${workflow.on.schedule.length}개 cron 표현식`, 'green');
    }

    // workflow_dispatch 확인
    if (workflow.on.workflow_dispatch !== undefined) {
      log('  - Manual trigger (workflow_dispatch) 지원', 'green');
    }

    results.push({ passed: true, message: '트리거 설정 존재' });
  } else {
    log('❌ 트리거 설정 없음', 'red');
    results.push({ passed: false, message: '트리거 설정 누락' });
  }

  // jobs 확인
  if (workflow.jobs && Object.keys(workflow.jobs).length > 0) {
    log(`✅ Jobs: ${Object.keys(workflow.jobs).length}개`, 'green');
    results.push({ passed: true, message: 'Jobs 존재' });
  } else {
    log('❌ Jobs 없음', 'red');
    results.push({ passed: false, message: 'Jobs 누락' });
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 메인 테스트 실행
function runAllTests() {
  console.log('\n' + '='.repeat(60));
  log('GitHub Actions 워크플로우 검증 시작', 'blue');
  log('파일: .github/workflows/lpsn-sync.yml', 'blue');
  console.log('='.repeat(60));

  const testResults = [];

  // 1. YAML 구문 검증
  testResults.push({ name: 'YAML 구문', ...validateYamlSyntax() });

  // 2. Permissions 블록 검증
  testResults.push({ name: 'Permissions', ...validatePermissions() });

  // 3. Concurrency 블록 검증
  testResults.push({ name: 'Concurrency', ...validateConcurrency() });

  // 4. Secret 검증 로직 안전성
  testResults.push({ name: 'Secret 처리', ...validateSecretHandling() });

  // 5. Cache 키 최적화 검증
  testResults.push({ name: 'Cache 전략', ...validateCacheStrategy() });

  // 6. 워크플로우 구조 검증
  testResults.push({ name: '워크플로우 구조', ...validateWorkflowStructure() });

  // 결과 요약
  console.log('\n' + '='.repeat(60));
  log('검증 결과 요약', 'blue');
  console.log('='.repeat(60));

  let totalTests = 0;
  let passedTests = 0;
  let criticalIssues = 0;

  testResults.forEach(result => {
    totalTests++;

    if (result.passed) {
      passedTests++;
      log(`✅ ${result.name}: 통과`, 'green');
    } else {
      log(`❌ ${result.name}: 실패`, 'red');

      // Critical 이슈 확인
      if (result.results) {
        const hasCritical = result.results.some(r => r.critical);
        if (hasCritical) {
          criticalIssues++;
          log(`   ⚠️ CRITICAL: 즉시 수정 필요`, 'red');
        }
      }
    }
  });

  console.log('');
  log(`총 테스트: ${totalTests}`, 'blue');
  log(`통과: ${passedTests}`, 'green');
  log(`실패: ${totalTests - passedTests}`, totalTests - passedTests > 0 ? 'red' : 'green');

  if (criticalIssues > 0) {
    log(`\n⚠️ CRITICAL 이슈: ${criticalIssues}건`, 'red');
    log('즉시 수정이 필요합니다!', 'red');
  }

  console.log('='.repeat(60) + '\n');

  // 종료 코드 반환
  if (criticalIssues > 0) {
    process.exit(1);
  } else if (totalTests - passedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

// 실행
if (require.main === module) {
  runAllTests();
}

module.exports = {
  validateYamlSyntax,
  validatePermissions,
  validateConcurrency,
  validateSecretHandling,
  validateCacheStrategy,
  validateWorkflowStructure
};
