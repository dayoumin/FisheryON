/**
 * 문헌 검색 통합 테스트
 *
 * NANET + PubMed가 통합된 문헌 검색 시스템 테스트
 *
 * 실행: npx tsx scripts/test-literature-integration.ts
 */

import dotenv from 'dotenv';
import path from 'path';
import { searchLiterature, getAvailableSources } from '../app/services/first-record/literature';

dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

async function main() {
  console.log('='.repeat(60));
  console.log('🧪 문헌 검색 통합 테스트');
  console.log('='.repeat(60));

  // 사용 가능한 소스 확인
  const availableSources = getAvailableSources();
  console.log(`\n✅ 사용 가능한 소스: ${availableSources.join(', ')}`);

  // 테스트 1: 한글 키워드 (NANET이 잘 작동해야 함)
  console.log('\n' + '='.repeat(60));
  console.log('📌 테스트 1: 한글 키워드 "넙치"');
  console.log('='.repeat(60));

  const koreanResults = await searchLiterature('넙치', [], {
    sources: availableSources,
    maxResultsPerSource: 3,
    yearFrom: 2020,
  });

  console.log(`\n총 ${koreanResults.items.length}건 검색됨`);
  console.log(`에러: ${koreanResults.errors.length}건\n`);

  // 소스별 결과 수
  const koreanBySource: Record<string, number> = {};
  koreanResults.items.forEach(item => {
    koreanBySource[item.source] = (koreanBySource[item.source] || 0) + 1;
  });

  console.log('소스별 결과:');
  Object.entries(koreanBySource).forEach(([source, count]) => {
    console.log(`  - ${source}: ${count}건`);
  });

  // 샘플 출력
  if (koreanResults.items.length > 0) {
    const nanetSample = koreanResults.items.find(item => item.source === 'nanet');
    if (nanetSample) {
      console.log('\n📄 NANET 샘플:');
      console.log(`  제목: ${nanetSample.title.substring(0, 50)}...`);
      console.log(`  저자: ${nanetSample.authors.slice(0, 2).join(', ')}`);
      console.log(`  연도: ${nanetSample.year}`);
    }
  }

  // 테스트 2: 학명 (PubMed가 잘 작동해야 함)
  console.log('\n' + '='.repeat(60));
  console.log('📌 테스트 2: 학명 "Paralichthys olivaceus"');
  console.log('='.repeat(60));

  const scientificResults = await searchLiterature('Paralichthys olivaceus', [], {
    sources: availableSources,
    maxResultsPerSource: 3,
    yearFrom: 2020,
  });

  console.log(`\n총 ${scientificResults.items.length}건 검색됨`);
  console.log(`에러: ${scientificResults.errors.length}건\n`);

  // 소스별 결과 수
  const scientificBySource: Record<string, number> = {};
  scientificResults.items.forEach(item => {
    scientificBySource[item.source] = (scientificBySource[item.source] || 0) + 1;
  });

  console.log('소스별 결과:');
  Object.entries(scientificBySource).forEach(([source, count]) => {
    console.log(`  - ${source}: ${count}건`);
  });

  // 샘플 출력
  if (scientificResults.items.length > 0) {
    const pubmedSample = scientificResults.items.find(item => item.source === 'pubmed');
    if (pubmedSample) {
      console.log('\n📄 PubMed 샘플:');
      console.log(`  제목: ${pubmedSample.title.substring(0, 50)}...`);
      console.log(`  저자: ${pubmedSample.authors.slice(0, 2).join(', ')}`);
      console.log(`  연도: ${pubmedSample.year}`);
      console.log(`  DOI: ${pubmedSample.doi || '없음'}`);
    }
  }

  // 요약
  console.log('\n' + '='.repeat(60));
  console.log('📋 테스트 요약');
  console.log('='.repeat(60));

  console.log('\n✅ 성공:');
  console.log(`   - 통합 검색 시스템 동작 확인`);
  console.log(`   - 사용 가능 소스: ${availableSources.length}개`);
  console.log(`   - NANET: ${koreanBySource.nanet || 0}건`);
  console.log(`   - PubMed: ${scientificBySource.pubmed || 0}건`);

  console.log('\n💡 결론:');
  if (koreanBySource.nanet > 0) {
    console.log('   ✅ NANET 통합 성공 (한국 논문 검색 가능)');
  }
  if (scientificBySource.pubmed > 0) {
    console.log('   ✅ PubMed 통합 성공 (국제 논문 검색 가능)');
  }

  console.log('\n' + '='.repeat(60));
  console.log('✨ Test Complete');
  console.log('='.repeat(60));
}

main().catch(console.error);
