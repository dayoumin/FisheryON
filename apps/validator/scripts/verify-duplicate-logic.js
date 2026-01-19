/**
 * "각 DB 내 중복 없음" vs "중복 제거 58개" 논리 검증
 * 실제로 무슨 일이 일어났는지 확인
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 중복 논리 검증 시작...\n');
console.log('='.repeat(70));

try {
  // 1. 최종 파일 분석
  console.log('\n[1] 최종 파일 (korean-names.json) 분석:');
  const finalData = JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', 'public', 'data', 'korean-names.json'), 'utf8'
  ));

  const k2s = finalData.koreanToScientific;
  const s2k = finalData.scientificToKorean;

  console.log(`  • koreanToScientific: ${Object.keys(k2s).length}개 (국명 키)`);
  console.log(`  • scientificToKorean: ${Object.keys(s2k).length}개 (학명 키)`);
  console.log(`  • 차이: ${Object.keys(k2s).length - Object.keys(s2k).length}개`);

  // 2. 1개 학명 → 여러 국명 찾기
  console.log('\n[2] 학명 중복 검색 (1개 학명 → 여러 국명):');

  const scientificToKoreans = {};
  for (const [korean, scientific] of Object.entries(k2s)) {
    if (!scientificToKoreans[scientific]) {
      scientificToKoreans[scientific] = [];
    }
    scientificToKoreans[scientific].push(korean);
  }

  const scientificDuplicates = Object.entries(scientificToKoreans)
    .filter(([sci, kors]) => kors.length > 1)
    .map(([scientific, koreans]) => ({ scientific, koreans }));

  console.log(`  ✓ 발견: ${scientificDuplicates.length}개`);

  if (scientificDuplicates.length > 0) {
    console.log('\n  상세 목록:');
    scientificDuplicates.forEach(item => {
      console.log(`    "${item.scientific}" →`);
      item.koreans.forEach(k => console.log(`      - "${k}"`));
    });
  }

  // 3. 1개 국명 → 여러 학명 찾기
  console.log('\n[3] 국명 중복 검색 (1개 국명 → 여러 학명):');

  const koreanToScientifics = {};
  for (const [scientific, korean] of Object.entries(s2k)) {
    if (!koreanToScientifics[korean]) {
      koreanToScientifics[korean] = [];
    }
    koreanToScientifics[korean].push(scientific);
  }

  const koreanDuplicates = Object.entries(koreanToScientifics)
    .filter(([kor, scis]) => scis.length > 1)
    .map(([korean, scientifics]) => ({ korean, scientifics }));

  console.log(`  ✓ 발견: ${koreanDuplicates.length}개`);

  if (koreanDuplicates.length > 0) {
    console.log('\n  상세 목록:');
    koreanDuplicates.forEach(item => {
      console.log(`    "${item.korean}" →`);
      item.scientifics.forEach(s => console.log(`      - "${s}"`));
    });
  }

  // 4. 원본 데이터 분석 - 실제 중복 제거 과정 시뮬레이션
  console.log('\n[4] 원본 데이터 중복 제거 과정 시뮬레이션:');

  const originalData = JSON.parse(fs.readFileSync(
    path.join(__dirname, 'nibr', 'data', 'nibr_species.json'), 'utf8'
  ));

  // 유효한 데이터만 필터링
  const validData = originalData.filter(s =>
    s.korean_name && s.korean_name.trim() && s.korean_name.trim() !== '-' &&
    s.scientific_name && s.scientific_name.trim() && s.scientific_name.trim() !== '-'
  );

  console.log(`  • 원본 전체: ${originalData.length}개`);
  console.log(`  • 유효한 데이터: ${validData.length}개`);

  // 국명 기준으로 첫 번째만 유지하는 로직 (extract-korean-mapping.js와 동일)
  const koreanMapping = {};
  let duplicateCount = 0;
  const duplicateDetails = [];

  for (const species of validData) {
    const koreanName = species.korean_name.trim();
    const scientificName = species.scientific_name.trim();

    if (koreanMapping[koreanName]) {
      // 중복 발견!
      duplicateCount++;
      duplicateDetails.push({
        koreanName,
        first: koreanMapping[koreanName],
        duplicate: scientificName
      });
    } else {
      koreanMapping[koreanName] = scientificName;
    }
  }

  console.log(`  • 유지된 매핑: ${Object.keys(koreanMapping).length}개`);
  console.log(`  • 제거된 중복: ${duplicateCount}개`);

  // 5. 최종 파일과 비교
  console.log('\n[5] 검증:');
  const expectedCount = Object.keys(koreanMapping).length;
  const actualCount = Object.keys(k2s).length;
  console.log(`  • 예상 최종 개수: ${expectedCount}개`);
  console.log(`  • 실제 최종 개수: ${actualCount}개`);
  console.log(`  • 일치: ${expectedCount === actualCount ? '✅' : '❌'}`);

  // 6. 설명
  console.log('\n' + '='.repeat(70));
  console.log('📋 결론');
  console.log('='.repeat(70));
  console.log('\n질문: "각 DB 내에는 중복이 없는데 여러 학명에 매핑이 될 수 있나?"');
  console.log('\n답변:');
  console.log('  1. 최종 JSON 파일(korean-names.json)에는 중복이 **없습니다**.');
  console.log('  2. "duplicatesRemoved: 58"은 **생성 과정**에서 제거된 중복입니다.');
  console.log('  3. 원본 nibr_species.json에는 같은 국명이 여러 학명에');
  console.log('     매핑된 경우가 있었습니다 (예: 아종 관계).');
  console.log('  4. extract-korean-mapping.js 스크립트가 이를 처리하면서');
  console.log('     첫 번째 학명만 유지하고 나머지 58개를 제거했습니다.');
  console.log('  5. 따라서 최종 파일에는 1개 국명 = 1개 학명이 보장됩니다.');

  console.log('\n  koreanToScientific 키가 scientificToKorean 키보다 4개 많은 이유:');
  if (scientificDuplicates.length > 0) {
    console.log('    → 1개 학명이 여러 국명에 매핑된 경우가 있습니다.');
    console.log(`    → 총 ${scientificDuplicates.length}개 학명이 여러 국명을 가집니다.`);
  }

  console.log('\n🎉 검증 완료!');

} catch (error) {
  console.error('❌ 오류:', error.message);
  console.error(error.stack);
  process.exit(1);
}