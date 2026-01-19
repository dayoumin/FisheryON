const fs = require('fs');
const path = require('path');
const yaml = require('yaml');

/**
 * COL 워크플로우 검증 스크립트
 *
 * 검증 항목:
 * 1. YAML 구문 유효성
 * 2. Permissions 블록 존재 여부
 * 3. Concurrency 블록 검증
 * 4. 스크립트 파일 존재 확인
 * 5. 워크플로우 구조 검증
 * 6. 의존성 명시 확인
 * 7. Git 설정 확인
 * 8. 에러 핸들링 로직
 */

const WORKFLOW_PATH = path.join(__dirname, '../../.github/workflows/col-sync.yml');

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
    return { content, parsed: yaml.parse(content) };
  } catch (error) {
    throw new Error(`워크플로우 파일 로드 실패: ${error.message}`);
  }
}

// 1. YAML 구문 검증
function validateYamlSyntax() {
  log('\n[Test 1] YAML 구문 검증', 'blue');

  try {
    const { parsed } = loadWorkflow();

    if (!parsed || typeof parsed !== 'object') {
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

  const { parsed } = loadWorkflow();
  const job = parsed.jobs['update-col-index'];

  const results = [];

  // Permissions 존재 확인
  if (!job.permissions) {
    log('❌ Permissions 블록이 없습니다. (P0 이슈)', 'red');
    log('   권장: contents: write, issues: write', 'yellow');
    results.push({ passed: false, message: 'Permissions 블록 누락', critical: true });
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

  const { parsed } = loadWorkflow();
  const results = [];

  // Concurrency 존재 확인
  if (!parsed.concurrency) {
    log('❌ Concurrency 블록이 없습니다. (P1 이슈)', 'red');
    log('   권장: group: col-sync-${{ github.ref }}, cancel-in-progress: false', 'yellow');
    results.push({ passed: false, message: 'Concurrency 블록 누락' });
  } else {
    log('✅ Concurrency 블록 존재', 'green');

    // group 필드 확인
    if (parsed.concurrency.group) {
      log(`✅ Group: ${parsed.concurrency.group}`, 'green');
      results.push({ passed: true, message: 'Group 설정' });
    } else {
      log('❌ Group 필드 누락', 'red');
      results.push({ passed: false, message: 'Group 필드 누락' });
    }

    // cancel-in-progress 확인
    if (parsed.concurrency['cancel-in-progress'] !== undefined) {
      log(`✅ cancel-in-progress: ${parsed.concurrency['cancel-in-progress']}`, 'green');
      results.push({ passed: true, message: 'cancel-in-progress 설정' });
    } else {
      log('❌ cancel-in-progress 설정 없음', 'red');
      results.push({ passed: false, message: 'cancel-in-progress 누락' });
    }
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 4. 스크립트 파일 존재 확인
function validateScriptFiles() {
  log('\n[Test 4] 스크립트 파일 존재 확인', 'blue');

  const requiredScripts = [
    'scripts/check-col-version.js',
    'scripts/download-col-texttree.js',
    'scripts/generate-col-typo-index.js'
  ];

  const results = [];

  requiredScripts.forEach(scriptPath => {
    const fullPath = path.join(__dirname, '../../', scriptPath);

    if (fs.existsSync(fullPath)) {
      log(`✅ ${scriptPath} 존재`, 'green');
      results.push({ passed: true, message: scriptPath });
    } else {
      log(`❌ ${scriptPath} 없음`, 'red');
      results.push({ passed: false, message: `${scriptPath} 누락`, critical: true });
    }
  });

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 5. 의존성 명시 확인
function validateDependencies() {
  log('\n[Test 5] 의존성 명시 확인', 'blue');

  const { content } = loadWorkflow();
  const results = [];

  // jq 설치 확인
  if (content.includes('apt-get install -y jq')) {
    log('✅ jq 명시적 설치', 'green');
    results.push({ passed: true, message: 'jq 설치' });
  } else {
    log('⚠️ jq 설치 누락 (현재는 필요)', 'yellow');
    results.push({ passed: true, message: 'jq 설치 (워크플로우에서 사용)' });
  }

  // unzip 설치 확인
  if (content.includes('apt-get install -y') && content.includes('unzip')) {
    log('✅ unzip 명시적 설치', 'green');
    results.push({ passed: true, message: 'unzip 설치' });
  } else {
    log('❌ unzip 명시적 설치 없음 (P0 이슈)', 'red');
    log('   download-col-texttree.js에서 unzip 명령 사용', 'yellow');
    results.push({ passed: false, message: 'unzip 설치 누락', critical: true });
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 6. Git 설정 확인
function validateGitConfig() {
  log('\n[Test 6] Git 설정 확인', 'blue');

  const { content } = loadWorkflow();
  const results = [];

  // Git 사용자 정보 확인
  const gitConfigMatch = content.match(/git config --local user\.email "([^"]+)"/);
  const gitNameMatch = content.match(/git config --local user\.name "([^"]+)"/);

  if (gitConfigMatch && gitNameMatch) {
    const email = gitConfigMatch[1];
    const name = gitNameMatch[1];

    log(`Git Email: ${email}`, 'blue');
    log(`Git Name: ${name}`, 'blue');

    // LPSN 워크플로우와 일관성 확인
    const recommendedEmail = 'github-actions[bot]@users.noreply.github.com';
    const recommendedName = 'github-actions[bot]';

    if (email === recommendedEmail && name === recommendedName) {
      log('✅ Git 설정이 권장 방식과 일치', 'green');
      results.push({ passed: true, message: 'Git 설정 일치' });
    } else {
      log(`⚠️ Git 설정이 권장과 다름 (P3)`, 'yellow');
      log(`   권장: ${recommendedEmail}`, 'yellow');
      results.push({ passed: true, message: 'Git 설정 (개선 가능)' });
    }
  } else {
    log('❌ Git 설정 없음', 'red');
    results.push({ passed: false, message: 'Git 설정 누락' });
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 7. 에러 핸들링 검증
function validateErrorHandling() {
  log('\n[Test 7] 에러 핸들링 검증', 'blue');

  const { content, parsed } = loadWorkflow();
  const results = [];

  // 실패 이슈 생성 Step 확인
  const job = parsed.jobs['update-col-index'];
  const issueStep = job.steps.find(step =>
    step.if && step.if.includes('failure()')
  );

  if (issueStep) {
    log('✅ 실패 시 이슈 자동 생성 설정', 'green');
    results.push({ passed: true, message: '실패 이슈 생성' });
  } else {
    log('❌ 실패 이슈 생성 로직 없음', 'red');
    results.push({ passed: false, message: '실패 이슈 생성 누락' });
  }

  // 빈 커밋 방지 확인
  if (content.includes('git diff --staged --quiet')) {
    log('✅ 빈 커밋 방지 로직 존재', 'green');
    results.push({ passed: true, message: '빈 커밋 방지' });
  } else {
    log('⚠️ 빈 커밋 방지 로직 없음', 'yellow');
    results.push({ passed: true, message: '빈 커밋 방지 (선택사항)' });
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 8. 조건부 실행 검증
function validateConditionalExecution() {
  log('\n[Test 8] 조건부 실행 검증', 'blue');

  const { parsed } = loadWorkflow();
  const job = parsed.jobs['update-col-index'];
  const results = [];

  // version_updated 조건 확인
  const downloadStep = job.steps.find(step =>
    step.name && step.name.includes('다운로드')
  );

  const generateStep = job.steps.find(step =>
    step.name && step.name.includes('인덱스 생성')
  );

  if (downloadStep && downloadStep.if && downloadStep.if.includes('version_updated')) {
    log('✅ 다운로드 Step 조건부 실행', 'green');
    results.push({ passed: true, message: '다운로드 조건부 실행' });
  } else {
    log('⚠️ 다운로드 Step 무조건 실행', 'yellow');
    results.push({ passed: true, message: '다운로드 무조건 실행 (비효율)' });
  }

  if (generateStep && generateStep.if && generateStep.if.includes('version_updated')) {
    log('✅ 인덱스 생성 Step 조건부 실행', 'green');
    results.push({ passed: true, message: '인덱스 생성 조건부 실행' });
  } else {
    log('⚠️ 인덱스 생성 Step 무조건 실행', 'yellow');
    results.push({ passed: true, message: '인덱스 생성 무조건 실행 (비효율)' });
  }

  const allPassed = results.every(r => r.passed);
  return { passed: allPassed, results };
}

// 메인 테스트 실행
function runAllTests() {
  console.log('\n' + '='.repeat(60));
  log('COL 워크플로우 검증 시작', 'blue');
  log('파일: .github/workflows/col-sync.yml', 'blue');
  console.log('='.repeat(60));

  const testResults = [];

  // 1. YAML 구문 검증
  testResults.push({ name: 'YAML 구문', ...validateYamlSyntax() });

  // 2. Permissions 블록 검증
  testResults.push({ name: 'Permissions', ...validatePermissions() });

  // 3. Concurrency 블록 검증
  testResults.push({ name: 'Concurrency', ...validateConcurrency() });

  // 4. 스크립트 파일 존재 확인
  testResults.push({ name: '스크립트 파일', ...validateScriptFiles() });

  // 5. 의존성 명시 확인
  testResults.push({ name: '의존성 명시', ...validateDependencies() });

  // 6. Git 설정 확인
  testResults.push({ name: 'Git 설정', ...validateGitConfig() });

  // 7. 에러 핸들링 검증
  testResults.push({ name: '에러 핸들링', ...validateErrorHandling() });

  // 8. 조건부 실행 검증
  testResults.push({ name: '조건부 실행', ...validateConditionalExecution() });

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
    log('\n주요 수정 사항:', 'yellow');
    log('1. Permissions 블록 추가 (contents: write, issues: write)', 'yellow');
    log('2. unzip 명시적 설치 (apt-get install -y jq unzip)', 'yellow');
    log('3. Concurrency 제어 추가 (group: col-sync-${{ github.ref }})', 'yellow');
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
  validateScriptFiles,
  validateDependencies,
  validateGitConfig,
  validateErrorHandling,
  validateConditionalExecution
};
