/**
 * 연구동향 키워드 시스템 시뮬레이션
 *
 * 1. 조직 키워드 추가 (관리자)
 * 2. 사용자 팔로잉 키워드 추가
 * 3. 키워드 병합 테스트
 * 4. 동향 수집 시뮬레이션
 */

import * as dotenv from 'dotenv';
import path from 'path';

// 루트 .env.local 파일 로드
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

import {
  getOrganizationKeywords,
  getUserTrendKeywords,
  getMergedKeywords,
  getKeywordStrings,
} from '../app/services/trends/keyword-manager';

async function main() {
  console.log('🧪 연구동향 키워드 시스템 시뮬레이션\n');

  // Step 1: 조직 키워드 조회
  console.log('📊 1. 조직 키워드 조회');
  try {
    const orgKeywords = await getOrganizationKeywords();
    console.log(`   찾음: ${orgKeywords.length}개`);
    orgKeywords.forEach((k) => {
      console.log(`   - ${k.keyword} (${k.scope})`);
      if (k.category) console.log(`     카테고리: ${k.category}`);
      if (k.description) console.log(`     설명: ${k.description}`);
    });
  } catch (error) {
    console.error('   ❌ 오류:', error instanceof Error ? error.message : error);
  }
  console.log();

  // Step 2: 사용자 팔로잉 키워드 조회
  console.log('👤 2. 사용자 팔로잉 키워드 조회 (temp_user)');
  const TEST_USER_ID = 'temp_user';
  try {
    const userKeywords = await getUserTrendKeywords(TEST_USER_ID);
    console.log(`   찾음: ${userKeywords.length}개`);
    userKeywords.forEach((k) => {
      console.log(`   - ${k.keyword} (${k.scope})`);
    });
  } catch (error) {
    console.error('   ❌ 오류:', error instanceof Error ? error.message : error);
  }
  console.log();

  // Step 3: 키워드 병합 (조직 + 사용자)
  console.log('🔀 3. 키워드 병합 (조직 + 사용자)');
  try {
    const merged = await getMergedKeywords(TEST_USER_ID);
    console.log(`   총 ${merged.length}개 (중복 제거됨)`);
    merged.forEach((k) => {
      const tag = k.scope === 'organization' ? '🌐' : '⭐';
      console.log(`   ${tag} ${k.keyword}`);
    });
  } catch (error) {
    console.error('   ❌ 오류:', error instanceof Error ? error.message : error);
  }
  console.log();

  // Step 4: 동향 수집용 키워드 문자열
  console.log('📝 4. 동향 수집용 키워드 (문자열 배열)');
  try {
    const keywords = await getKeywordStrings(TEST_USER_ID);
    console.log(`   총 ${keywords.length}개`);
    console.log(`   ${JSON.stringify(keywords, null, 2)}`);
  } catch (error) {
    console.error('   ❌ 오류:', error instanceof Error ? error.message : error);
  }
  console.log();

  // Step 5: 조직 키워드만 (위클리 브리핑용)
  console.log('📰 5. 위클리 브리핑용 키워드 (조직만)');
  try {
    const keywords = await getKeywordStrings(null);
    console.log(`   총 ${keywords.length}개`);
    console.log(`   ${JSON.stringify(keywords, null, 2)}`);
  } catch (error) {
    console.error('   ❌ 오류:', error instanceof Error ? error.message : error);
  }
  console.log();

  console.log('✅ 시뮬레이션 완료');
}

main().catch(console.error);
