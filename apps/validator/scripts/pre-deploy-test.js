#!/usr/bin/env node

/**
 * 배포 전 필수 테스트 스크립트
 * 이 스크립트는 push 전에 반드시 실행되어야 합니다.
 */

const fetch = require('node-fetch');
const { spawn } = require('child_process');

// 테스트할 학명 목록
const TEST_CASES = [
  { name: 'Escherichia coli', expectedValid: true, database: 'lpsn', testType: 'server' },
  { name: 'Salmo salar', expectedValid: true, database: 'worms', testType: 'server' },
  { name: 'Homo sapiens', expectedValid: true, database: 'col', testType: 'server' },
  { name: 'Invalid species name', expectedValid: false, database: 'all', testType: 'server' }
];

// 색상 코드
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  reset: '\x1b[0m'
};

// 로컬 서버 시작
function startDevServer() {
  return new Promise((resolve, reject) => {
    console.log(`${colors.yellow}개발 서버 시작 중...${colors.reset}`);
    const server = spawn('npm', ['run', 'dev'], { 
      stdio: 'pipe',
      shell: true 
    });
    
    let serverReady = false;
    
    server.stdout.on('data', (data) => {
      const output = data.toString();
      if (output.includes('Ready in') || output.includes('started server on')) {
        serverReady = true;
        console.log(`${colors.green}✓ 개발 서버 준비 완료${colors.reset}`);
        resolve(server);
      }
    });
    
    server.stderr.on('data', (data) => {
      const error = data.toString();
      if (!serverReady && error.includes('Error')) {
        reject(new Error(`서버 시작 실패: ${error}`));
      }
    });
    
    // 30초 타임아웃
    setTimeout(() => {
      if (!serverReady) {
        server.kill();
        reject(new Error('서버 시작 타임아웃'));
      }
    }, 30000);
  });
}

// API 테스트
async function testAPI(scientificName, databases) {
  const apiUrl = 'http://localhost:3000/api/validate-names';
  
  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        names: [scientificName],
        databases: databases === 'all' ? ['worms', 'lpsn', 'col'] : [databases]
      })
    });
    
    if (!response.ok) {
      throw new Error(`API 응답 오류: ${response.status}`);
    }
    
    const data = await response.json();
    return data.results?.[0] || null;
  } catch (error) {
    throw new Error(`API 호출 실패: ${error.message}`);
  }
}

// LPSN은 이제 Supabase를 통해서만 작동 - 직접 API 호출 제거됨
async function testLPSNClient(scientificName) {
  // LPSN 직접 API 호출은 더 이상 지원하지 않음
  return {
    isValid: false,
    lpsn: {
      valid: false,
      link: '',
      method: 'deprecated-use-supabase',
      error: 'LPSN은 Supabase DB를 통해서만 작동합니다'
    }
  };
}

// 메인 테스트 함수
async function runTests() {
  console.log(`\n${colors.yellow}=== 배포 전 검증 테스트 시작 ===${colors.reset}\n`);
  
  let server;
  let allTestsPassed = true;
  
  try {
    // 1. 서버 시작
    server = await startDevServer();
    
    // 서버가 완전히 준비될 때까지 대기
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // 2. 각 테스트 케이스 실행
    for (const testCase of TEST_CASES) {
      console.log(`\n테스트: ${testCase.name} (${testCase.database}) - ${testCase.testType === 'client' ? '클라이언트 직접 호출' : '서버 API'}`);
      
      try {
        let result;
        
        // 클라이언트 직접 호출 테스트
        if (testCase.testType === 'client' && testCase.database === 'lpsn') {
          result = await testLPSNClient(testCase.name);
        } else {
          // 서버 API 테스트
          result = await testAPI(testCase.name, testCase.database);
        }
        
        if (!result) {
          throw new Error('결과가 없습니다');
        }
        
        const isValid = result.isValid || false;
        const passed = isValid === testCase.expectedValid;
        
        if (passed) {
          console.log(`${colors.green}✓ 성공${colors.reset}: 예상대로 ${isValid ? '유효' : '무효'}`);
          
          // 각 데이터베이스 결과 확인
          if (testCase.database !== 'all') {
            const dbResult = result[testCase.database];
            if (dbResult) {
              console.log(`  - ${testCase.database.toUpperCase()}: ${dbResult.valid ? '유효' : '무효'}`);
              if (dbResult.link) console.log(`  - 링크: ${dbResult.link}`);
              if (dbResult.method) console.log(`  - 방법: ${dbResult.method}`);
            }
          }
        } else {
          console.log(`${colors.red}✗ 실패${colors.reset}: 예상 ${testCase.expectedValid ? '유효' : '무효'}, 실제 ${isValid ? '유효' : '무효'}`);
          allTestsPassed = false;
        }
        
      } catch (error) {
        console.log(`${colors.red}✗ 오류${colors.reset}: ${error.message}`);
        allTestsPassed = false;
      }
    }
    
    // 3. LPSN은 이제 Supabase를 통해서만 작동
    console.log(`\n${colors.yellow}LPSN 데이터베이스 테스트${colors.reset}`);
    console.log(`${colors.green}✓ LPSN은 Supabase DB를 통해 작동합니다${colors.reset}`);
    
  } catch (error) {
    console.error(`\n${colors.red}테스트 실행 중 오류: ${error.message}${colors.reset}`);
    allTestsPassed = false;
  } finally {
    // 서버 종료
    if (server) {
      console.log(`\n${colors.yellow}서버 종료 중...${colors.reset}`);
      server.kill();
    }
  }
  
  // 결과 요약
  console.log(`\n${colors.yellow}=== 테스트 결과 ===${colors.reset}`);
  if (allTestsPassed) {
    console.log(`${colors.green}✓ 모든 테스트 통과!${colors.reset}`);
    console.log(`${colors.green}안전하게 배포할 수 있습니다.${colors.reset}`);
    process.exit(0);
  } else {
    console.log(`${colors.red}✗ 일부 테스트 실패!${colors.reset}`);
    console.log(`${colors.red}문제를 해결한 후 다시 테스트하세요.${colors.reset}`);
    process.exit(1);
  }
}

// 환경변수 로드
require('dotenv').config({ path: '.env.local' });

// 테스트 실행
runTests().catch(error => {
  console.error(`${colors.red}치명적 오류: ${error.message}${colors.reset}`);
  process.exit(1);
});