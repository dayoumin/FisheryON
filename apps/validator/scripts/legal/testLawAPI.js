/**
 * 법제처 Open API 테스트 스크립트
 *
 * 목적: 별표 데이터가 실제로 어떻게 제공되는지 확인
 */

const axios = require('axios');
const fs = require('fs');

// ===== 설정 =====
const API_CONFIG = {
  baseURL: 'http://www.law.go.kr/DRF/lawService.do',
  // TODO: 실제 발급받은 OC (API 키) 입력
  OC: 'YOUR_API_KEY_HERE',  // ← 이메일 ID 또는 발급받은 키
  type: 'JSON'  // XML, JSON, HTML 중 선택
};

// 테스트할 행정규칙 ID 목록
const TEST_CASES = [
  {
    name: '생물다양성보전법 시행규칙',
    id: 'TO_BE_FOUND',  // ← 행정규칙 ID 찾기 필요
    description: '별표1: 국외반출승인대상 생물자원'
  },
  {
    name: '야생생물보호법 시행규칙',
    id: 'TO_BE_FOUND',  // ← 행정규칙 ID 찾기 필요
    description: '별표1: 멸종위기 야생생물 I급'
  }
];

/**
 * 행정규칙 본문 조회
 */
async function getAdministrativeRule(ruleId) {
  try {
    console.log(`\n📋 행정규칙 조회 중... (ID: ${ruleId})`);

    const response = await axios.get(API_CONFIG.baseURL, {
      params: {
        OC: API_CONFIG.OC,
        target: 'admrul',  // 행정규칙
        ID: ruleId,
        type: API_CONFIG.type
      },
      timeout: 30000  // 30초 타임아웃
    });

    return response.data;
  } catch (error) {
    if (error.response) {
      console.error('❌ API 응답 에러:', error.response.status, error.response.statusText);
      console.error('   응답 데이터:', error.response.data);
    } else if (error.request) {
      console.error('❌ 네트워크 에러: 응답 없음');
    } else {
      console.error('❌ 요청 설정 에러:', error.message);
    }
    throw error;
  }
}

/**
 * 별표 데이터 분석
 */
function analyzeScheduleData(data) {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 별표 데이터 분석');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // JSON 구조에 따라 조정 필요
  const schedules = data.별표 || data.schedules || [];

  if (Array.isArray(schedules)) {
    console.log(`✅ 별표 개수: ${schedules.length}개\n`);

    schedules.forEach((schedule, index) => {
      console.log(`[별표 ${index + 1}]`);
      console.log(`  번호: ${schedule.별표번호 || schedule.number || 'N/A'}`);
      console.log(`  제목: ${schedule.별표제목 || schedule.title || 'N/A'}`);
      console.log(`  내용: ${schedule.별표내용 ? '있음 (' + schedule.별표내용.length + '자)' : '없음'}`);
      console.log(`  파일 링크: ${schedule.별표서식PDF파일링크 || schedule.pdfLink || 'N/A'}`);
      console.log('');
    });
  } else {
    console.log('⚠️  별표 데이터가 배열 형식이 아닙니다.');
    console.log('   실제 구조:', typeof schedules);
  }

  // 핵심 확인: 별표 내용이 텍스트로 제공되는지?
  const hasTextContent = schedules.some(s =>
    s.별표내용 && s.별표내용.length > 0
  );

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`🔍 핵심 발견: 별표 텍스트 내용 제공 여부`);
  console.log(`   → ${hasTextContent ? '✅ 제공됨!' : '❌ 파일 링크만 제공'}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  return hasTextContent;
}

/**
 * 전체 응답 구조 출력
 */
function printFullResponse(data, filename) {
  console.log('\n📄 전체 응답 구조 저장 중...');

  const outputPath = `law-api-response-${filename}.json`;
  fs.writeFileSync(
    outputPath,
    JSON.stringify(data, null, 2),
    'utf8'
  );

  console.log(`✅ 저장 완료: ${outputPath}\n`);
}

/**
 * 행정규칙 검색 (ID 찾기용)
 */
async function searchAdministrativeRules(keyword) {
  try {
    console.log(`\n🔍 행정규칙 검색 중... (키워드: "${keyword}")`);

    const response = await axios.get('http://www.law.go.kr/DRF/lawSearch.do', {
      params: {
        OC: API_CONFIG.OC,
        target: 'admrul',  // 행정규칙 검색
        type: API_CONFIG.type,
        query: keyword
      }
    });

    const results = response.data;

    if (Array.isArray(results)) {
      console.log(`\n✅ 검색 결과: ${results.length}건\n`);

      results.slice(0, 5).forEach((rule, index) => {
        console.log(`[${index + 1}]`);
        console.log(`  ID: ${rule.행정규칙ID || rule.id || 'N/A'}`);
        console.log(`  제목: ${rule.행정규칙명 || rule.title || 'N/A'}`);
        console.log(`  소관부처: ${rule.소관부처명 || rule.ministry || 'N/A'}`);
        console.log('');
      });

      // 검색 결과 저장
      fs.writeFileSync(
        `law-search-${keyword}.json`,
        JSON.stringify(results, null, 2),
        'utf8'
      );

      return results;
    } else {
      console.log('⚠️  검색 결과가 예상과 다릅니다.');
      console.log('   실제 응답:', results);
      return [];
    }
  } catch (error) {
    console.error('❌ 검색 실패:', error.message);
    throw error;
  }
}

/**
 * 메인 테스트 함수
 */
async function main() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🧪 법제처 Open API 테스트');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // API 키 확인
  if (API_CONFIG.OC === 'YOUR_API_KEY_HERE') {
    console.error('❌ API 키(OC)를 먼저 설정해주세요!');
    console.error('   스크립트 상단의 API_CONFIG.OC를 수정하세요.\n');
    process.exit(1);
  }

  try {
    // ===== Step 1: 행정규칙 검색 (ID 찾기) =====
    console.log('📌 Step 1: 행정규칙 ID 찾기\n');

    await searchAdministrativeRules('생물다양성');
    await searchAdministrativeRules('야생생물보호');

    console.log('\n💡 위 검색 결과에서 행정규칙 ID를 확인하세요!');
    console.log('   찾은 ID를 TEST_CASES 배열에 입력 후 다시 실행하세요.\n');

    // ===== Step 2: 별표 데이터 조회 (ID를 찾은 경우만) =====
    const validTestCases = TEST_CASES.filter(tc => tc.id !== 'TO_BE_FOUND');

    if (validTestCases.length === 0) {
      console.log('⚠️  아직 행정규칙 ID가 설정되지 않았습니다.');
      console.log('   Step 1의 검색 결과를 참고하여 ID를 입력하세요.\n');
      return;
    }

    console.log('\n📌 Step 2: 별표 데이터 조회\n');

    for (const testCase of validTestCases) {
      console.log(`\n테스트: ${testCase.name}`);
      console.log(`설명: ${testCase.description}`);

      const data = await getAdministrativeRule(testCase.id);

      // 전체 응답 저장
      printFullResponse(data, testCase.name.replace(/\s+/g, '-'));

      // 별표 데이터 분석
      const hasText = analyzeScheduleData(data);

      if (hasText) {
        console.log('✅ 성공! 별표 내용이 텍스트로 제공됩니다.');
        console.log('   → PDF 파싱 불필요, 바로 사용 가능!\n');
      } else {
        console.log('⚠️  별표 내용이 텍스트로 제공되지 않습니다.');
        console.log('   → PDF 파일 다운로드 및 파싱 필요\n');
      }
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ 테스트 완료!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  } catch (error) {
    console.error('\n❌ 테스트 실패:', error.message);
    process.exit(1);
  }
}

// 실행
if (require.main === module) {
  main().catch(error => {
    console.error('예외 발생:', error);
    process.exit(1);
  });
}

module.exports = {
  getAdministrativeRule,
  searchAdministrativeRules,
  analyzeScheduleData
};
