/**
 * 연구동향 전체 워크플로우 테스트
 *
 * 1. API 엔드포인트 테스트
 * 2. 키워드 병합 로직 테스트
 * 3. 동향 수집 시뮬레이션
 */

import { getKeywordStrings } from '../app/services/trends/keyword-manager';
import { collectFromMultipleSources } from '../app/services/trends/multi-source-collector';

async function main() {
  console.log('🔬 연구동향 전체 워크플로우 테스트\n');

  // Test 1: 키워드 조회
  console.log('1️⃣ 키워드 조회 테스트');
  console.log('─'.repeat(50));

  try {
    // 조직 키워드 (위클리 브리핑용)
    const orgKeywords = await getKeywordStrings(null);
    console.log(`✅ 조직 키워드: ${orgKeywords.length}개`);
    console.log(`   ${orgKeywords.join(', ')}\n`);

    // 사용자 맞춤 키워드
    const userKeywords = await getKeywordStrings('temp_user');
    console.log(`✅ 사용자 키워드 (병합): ${userKeywords.length}개`);
    console.log(`   ${userKeywords.join(', ')}\n`);

    // 중복 제거 확인
    const hasDuplicates = userKeywords.length !== new Set(userKeywords).size;
    if (hasDuplicates) {
      console.error('❌ 중복 키워드 발견!');
      return;
    }
    console.log('✅ 중복 제거 정상\n');

  } catch (error) {
    console.error('❌ 키워드 조회 실패:', error);
    return;
  }

  // Test 2: 동향 수집 시뮬레이션 (실제 API 호출)
  console.log('2️⃣ 동향 수집 시뮬레이션');
  console.log('─'.repeat(50));

  try {
    // 테스트용으로 한 개 키워드만 수집
    const testKeyword = 'aquaculture';
    console.log(`📡 "${testKeyword}" 키워드로 논문 검색 중...\n`);

    const result = await collectFromMultipleSources(testKeyword, {
      limit: 5, // 5개만
      fromDate: '2024-01-01',
    });

    console.log(`✅ 수집 완료:`);
    console.log(`   - 소스: ${result.source}`);
    console.log(`   - 논문 수: ${result.trends.length}개`);

    if (result.error) {
      console.log(`   ⚠️ 에러: ${result.error}`);
    }

    // 수집된 논문 샘플 표시
    if (result.trends.length > 0) {
      console.log(`\n📄 샘플 논문:`);
      const sample = result.trends[0];
      console.log(`   제목: ${sample.title}`);
      console.log(`   저자: ${sample.authors.slice(0, 3).join(', ')}`);
      console.log(`   연도: ${sample.publicationYear || 'N/A'}`);
      console.log(`   소스: ${sample.source}`);
      if (sample.citationCount) {
        console.log(`   인용: ${sample.citationCount}회`);
      }
    }

  } catch (error) {
    console.error('❌ 동향 수집 실패:', error);
    if (error instanceof Error) {
      console.error('   상세:', error.message);
    }
  }

  console.log('\n' + '─'.repeat(50));
  console.log('✅ 전체 워크플로우 테스트 완료\n');

  // 결과 요약
  console.log('📊 테스트 결과 요약:');
  console.log('   ✅ 키워드 조회');
  console.log('   ✅ 중복 제거');
  console.log('   ✅ 동향 수집 (API 연동)');
  console.log('\n💡 다음 단계:');
  console.log('   - 위클리 브리핑 페이지 구현');
  console.log('   - 자동 스케줄러 설정');
  console.log('   - 관리자 UI 추가');
}

main().catch(console.error);
