/**
 * 연구동향 키워드 테스트 데이터 시딩
 */

import { db } from '../app/db/client';
import { organizationKeywords, trendKeywords, users } from '../app/db/schema';
import { randomUUID } from 'crypto';

async function main() {
  console.log('🌱 키워드 테스트 데이터 시딩 시작\n');

  // 1. 테스트 사용자 생성
  console.log('👤 테스트 사용자 생성...');
  const testUser = {
    id: 'temp_user',
    email: 'test@fishery.on',
    displayName: '테스트 사용자',
    avatarUrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    await db.insert(users).values(testUser).onConflictDoNothing();
    console.log('   ✅ 테스트 사용자 생성 완료\n');
  } catch (error) {
    console.log('   ℹ️ 사용자 이미 존재 (스킵)\n');
  }

  // 2. 조직 키워드 추가
  console.log('🌐 조직 키워드 추가...');
  const orgKeywordsData = [
    {
      id: randomUUID(),
      keyword: 'AI',
      category: 'technology',
      description: '인공지능 기술 적용 수산 연구',
      enabled: true,
      createdBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: randomUUID(),
      keyword: 'aquaculture',
      category: 'industry',
      description: '양식업 관련 최신 연구',
      enabled: true,
      createdBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: randomUUID(),
      keyword: 'climate change',
      category: 'environment',
      description: '기후변화가 수산자원에 미치는 영향',
      enabled: true,
      createdBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: randomUUID(),
      keyword: 'ocean acidification',
      category: 'environment',
      description: '해양 산성화 연구',
      enabled: true,
      createdBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  for (const kw of orgKeywordsData) {
    try {
      await db.insert(organizationKeywords).values(kw);
      console.log(`   ✅ ${kw.keyword} (${kw.category})`);
    } catch (error) {
      console.log(`   ⚠️ ${kw.keyword} - 이미 존재 (스킵)`);
    }
  }
  console.log();

  // 3. 사용자 팔로잉 키워드 추가
  console.log('⭐ 사용자 팔로잉 키워드 추가...');
  const userKeywordsData = [
    {
      id: randomUUID(),
      userId: 'temp_user',
      keyword: 'Sebastes schlegelii',
      enabled: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: randomUUID(),
      userId: 'temp_user',
      keyword: 'microplastics',
      enabled: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: randomUUID(),
      userId: 'temp_user',
      keyword: 'aquaculture', // 중복 - 병합 테스트용
      enabled: true,
      createdAt: new Date().toISOString(),
    },
  ];

  for (const kw of userKeywordsData) {
    try {
      await db.insert(trendKeywords).values(kw);
      console.log(`   ✅ ${kw.keyword}`);
    } catch (error) {
      console.log(`   ⚠️ ${kw.keyword} - 이미 존재 (스킵)`);
    }
  }
  console.log();

  console.log('✅ 시딩 완료!');
  console.log('\n다음 명령어로 확인:');
  console.log('  pnpm tsx scripts/test-trends-keywords.ts');
}

main().catch(console.error);
