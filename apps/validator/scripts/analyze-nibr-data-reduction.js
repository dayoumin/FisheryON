/**
 * NIBR 원본 데이터 → 최종 JSON 파일 변환 과정 분석
 * 왜 61,230개 → 42,722개로 줄어들었는지 확인
 */

const fs = require('fs');
const path = require('path');

const originalFile = path.join(__dirname, 'nibr', 'data', 'nibr_species.json');
const finalFile = path.join(__dirname, '..', 'public', 'data', 'korean-names.json');

console.log('📊 NIBR 데이터 축소 원인 분석\n');
console.log('='.repeat(70));

try {
  // 원본 데이터 로드
  const originalData = JSON.parse(fs.readFileSync(originalFile, 'utf8'));
  const finalData = JSON.parse(fs.readFileSync(finalFile, 'utf8'));

  console.log('\n[1] 기본 통계:');
  console.log(`  • 원본 레코드: ${originalData.length.toLocaleString()}개`);
  console.log(`  • 최종 매핑: ${finalData.metadata.totalMappings.toLocaleString()}개`);
  console.log(`  • 차이: ${(originalData.length - finalData.metadata.totalMappings).toLocaleString()}개 감소`);

  // 필터링 단계별 분석
  console.log('\n[2] 필터링 단계별 분석:');

  // 1단계: 국명이 없거나 '-'인 경우
  const noKoreanName = originalData.filter(s =>
    !s.korean_name || s.korean_name.trim() === '' || s.korean_name.trim() === '-'
  );
  console.log(`  • 국명 없음 또는 '-': ${noKoreanName.length.toLocaleString()}개`);

  // 2단계: 학명이 없거나 '-'인 경우
  const noScientificName = originalData.filter(s =>
    !s.scientific_name || s.scientific_name.trim() === '' || s.scientific_name.trim() === '-'
  );
  console.log(`  • 학명 없음 또는 '-': ${noScientificName.length.toLocaleString()}개`);

  // 3단계: 둘 다 없는 경우
  const noBoth = originalData.filter(s =>
    (!s.korean_name || s.korean_name.trim() === '' || s.korean_name.trim() === '-') ||
    (!s.scientific_name || s.scientific_name.trim() === '' || s.scientific_name.trim() === '-')
  );
  console.log(`  • 국명 또는 학명 없음 (합계): ${noBoth.length.toLocaleString()}개`);

  // 4단계: 유효한 매핑
  const validMappings = originalData.filter(s =>
    s.korean_name && s.korean_name.trim() !== '' && s.korean_name.trim() !== '-' &&
    s.scientific_name && s.scientific_name.trim() !== '' && s.scientific_name.trim() !== '-'
  );
  console.log(`  • 유효한 매핑 (국명 + 학명 모두 존재): ${validMappings.length.toLocaleString()}개`);

  // 5단계: 중복 제거 후
  const uniqueKoreanNames = new Set();
  let duplicateCount = 0;

  for (const record of validMappings) {
    const koreanName = record.korean_name.trim();
    if (uniqueKoreanNames.has(koreanName)) {
      duplicateCount++;
    } else {
      uniqueKoreanNames.add(koreanName);
    }
  }

  console.log(`  • 고유 국명 (중복 제거 후): ${uniqueKoreanNames.size.toLocaleString()}개`);
  console.log(`  • 제거된 중복: ${duplicateCount}개`);

  // 상세 분석
  console.log('\n[3] 제외된 레코드 상세 분석:');

  // 국명이 '-'인 경우 샘플
  const koreanDash = originalData.filter(s => s.korean_name && s.korean_name.trim() === '-');
  console.log(`\n  A. 국명이 '-'인 경우: ${koreanDash.length.toLocaleString()}개`);
  if (koreanDash.length > 0) {
    console.log('     샘플 (최대 5개):');
    koreanDash.slice(0, 5).forEach(s => {
      console.log(`     - 학명: ${s.scientific_name}, Class: ${s.class || 'N/A'}`);
    });
  }

  // 학명이 '-'인 경우 샘플
  const scientificDash = originalData.filter(s => s.scientific_name && s.scientific_name.trim() === '-');
  console.log(`\n  B. 학명이 '-'인 경우: ${scientificDash.length.toLocaleString()}개`);
  if (scientificDash.length > 0) {
    console.log('     샘플 (최대 5개):');
    scientificDash.slice(0, 5).forEach(s => {
      console.log(`     - 국명: ${s.korean_name}, Class: ${s.class || 'N/A'}`);
    });
  }

  // 국명이 null/undefined/empty인 경우
  const koreanNull = originalData.filter(s => !s.korean_name || s.korean_name.trim() === '');
  console.log(`\n  C. 국명이 null/empty인 경우: ${koreanNull.length.toLocaleString()}개`);
  if (koreanNull.length > 0) {
    console.log('     샘플 (최대 5개):');
    koreanNull.slice(0, 5).forEach(s => {
      console.log(`     - 학명: ${s.scientific_name}, Class: ${s.class || 'N/A'}`);
    });
  }

  // 학명이 null/undefined/empty인 경우
  const scientificNull = originalData.filter(s => !s.scientific_name || s.scientific_name.trim() === '');
  console.log(`\n  D. 학명이 null/empty인 경우: ${scientificNull.length.toLocaleString()}개`);
  if (scientificNull.length > 0) {
    console.log('     샘플 (최대 5개):');
    scientificNull.slice(0, 5).forEach(s => {
      console.log(`     - 국명: ${s.korean_name || 'N/A'}, Class: ${s.class || 'N/A'}`);
    });
  }

  // 요약
  console.log('\n' + '='.repeat(70));
  console.log('📋 요약');
  console.log('='.repeat(70));
  console.log(`\n원본 61,230개 → 최종 42,722개로 감소한 이유:`);
  console.log(`  1. 유효하지 않은 데이터 제외: ${noBoth.length.toLocaleString()}개`);
  console.log(`     - 국명/학명이 null, empty, '-'인 경우`);
  console.log(`  2. 중복 제거: ${duplicateCount}개`);
  console.log(`     - 동일 국명이 여러 학명에 매핑된 경우 첫 번째만 유지`);
  console.log(`\n계산:`);
  console.log(`  ${originalData.length.toLocaleString()} (원본)`);
  console.log(`  - ${noBoth.length.toLocaleString()} (유효하지 않은 데이터)`);
  console.log(`  = ${validMappings.length.toLocaleString()} (유효한 매핑)`);
  console.log(`  - ${duplicateCount} (중복)`);
  console.log(`  = ${uniqueKoreanNames.size.toLocaleString()} (최종)`);

  // 검증
  const expectedFinal = validMappings.length - duplicateCount;
  const actualFinal = finalData.metadata.totalMappings;
  const match = expectedFinal === actualFinal;

  console.log(`\n검증: ${match ? '✅' : '❌'} (예상: ${expectedFinal.toLocaleString()}, 실제: ${actualFinal.toLocaleString()})`);

  console.log('\n🎉 분석 완료!');

} catch (error) {
  console.error('❌ 오류:', error.message);
  process.exit(1);
}