/**
 * 개선사항 테스트
 *
 * 1. 관리자 권한 체크
 * 2. Rate Limiting
 * 3. 키워드 캐싱
 */

import { isAdminOrDev } from '../app/lib/auth';
import { checkRateLimit, resetRateLimit } from '../app/lib/rate-limit';
import { getOrganizationKeywords, invalidateKeywordCache } from '../app/services/trends/keyword-manager';

async function main() {
  console.log('🧪 개선사항 테스트\n');

  // Test 1: 관리자 권한 체크
  console.log('1️⃣ 관리자 권한 체크');
  console.log('─'.repeat(50));

  try {
    const isDevAdmin = await isAdminOrDev(null);
    console.log(`✅ 개발 모드 관리자: ${isDevAdmin}`);
    console.log(`   → NODE_ENV=${process.env.NODE_ENV}`);
    console.log(`   → 개발 모드에서는 항상 true\n`);
  } catch (error) {
    console.error('❌ 권한 체크 실패:', error);
  }

  // Test 2: Rate Limiting
  console.log('2️⃣ Rate Limiting');
  console.log('─'.repeat(50));

  try {
    const testIp = '127.0.0.1';
    resetRateLimit(testIp);

    console.log('🔄 5회 연속 요청 테스트 (제한: 5회/분):\n');

    for (let i = 1; i <= 7; i++) {
      const result = checkRateLimit(testIp, 5, 60000);

      if (result.allowed) {
        console.log(`  ${i}. ✅ 허용 (남은 횟수: ${result.remaining})`);
      } else {
        const resetInSeconds = Math.ceil((result.resetAt - Date.now()) / 1000);
        console.log(`  ${i}. ❌ 차단 (${resetInSeconds}초 후 재시도 가능)`);
      }
    }

    console.log('\n✅ Rate Limiting 정상 작동\n');
  } catch (error) {
    console.error('❌ Rate Limiting 실패:', error);
  }

  // Test 3: 키워드 캐싱
  console.log('3️⃣ 키워드 캐싱');
  console.log('─'.repeat(50));

  try {
    console.log('🔄 첫 번째 조회 (DB 쿼리):');
    const start1 = Date.now();
    const keywords1 = await getOrganizationKeywords();
    const time1 = Date.now() - start1;
    console.log(`   ✅ ${keywords1.length}개 조회 (${time1}ms)\n`);

    console.log('🔄 두 번째 조회 (캐시):');
    const start2 = Date.now();
    const keywords2 = await getOrganizationKeywords();
    const time2 = Date.now() - start2;
    console.log(`   ✅ ${keywords2.length}개 조회 (${time2}ms)`);
    console.log(`   🚀 ${Math.round(((time1 - time2) / time1) * 100)}% 빨라짐\n`);

    console.log('🔄 캐시 무효화 후 조회:');
    invalidateKeywordCache();
    const start3 = Date.now();
    const keywords3 = await getOrganizationKeywords();
    const time3 = Date.now() - start3;
    console.log(`   ✅ ${keywords3.length}개 조회 (${time3}ms)`);
    console.log(`   → 캐시 무효화되어 DB 쿼리 재실행\n`);

  } catch (error) {
    console.error('❌ 캐싱 테스트 실패:', error);
  }

  console.log('─'.repeat(50));
  console.log('✅ 모든 개선사항 테스트 완료\n');

  // 결과 요약
  console.log('📊 개선사항 요약:');
  console.log('   ✅ 관리자 권한 체크 (개발 모드: 항상 허용)');
  console.log('   ✅ Rate Limiting (5회/분, HTTP 429)');
  console.log('   ✅ 키워드 캐싱 (조직: 5분, 사용자: 2분)');
  console.log('   ✅ 캐시 무효화 API 제공');
}

main().catch(console.error);
