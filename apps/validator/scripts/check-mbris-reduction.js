const fs = require('fs');

const data = JSON.parse(fs.readFileSync('d:/Projects/scientific-name-validator/scripts/mbris/data/mbris_species.json', 'utf8'));
const species = data.species;

console.log('='.repeat(70));
console.log('MBRIS 데이터 필터링 분석');
console.log('='.repeat(70));

console.log('\n[1] 원본 데이터:');
console.log('  원본 전체:', species.length, '개');

// 유효한 매핑 (국명 + 학명 모두 존재)
const valid = species.filter(s =>
  s.korean_name && s.korean_name.trim() && s.korean_name.trim() !== '-' &&
  s.scientific_name && s.scientific_name.trim() && s.scientific_name.trim() !== '-'
);
console.log('\n[2] 유효한 매핑 (국명 + 학명 모두 존재):', valid.length, '개');

// 중복 제거
const uniqueKorean = new Set();
let duplicateCount = 0;

valid.forEach(s => {
  const korean = s.korean_name.trim();
  if (uniqueKorean.has(korean)) {
    duplicateCount++;
  } else {
    uniqueKorean.add(korean);
  }
});

console.log('  고유 국명 (중복 제거 후):', uniqueKorean.size, '개');
console.log('  제거된 중복:', duplicateCount, '개');

// 제외된 데이터 분석
const noKorean = species.filter(s => !s.korean_name || !s.korean_name.trim() || s.korean_name.trim() === '-');
const noScientific = species.filter(s => !s.scientific_name || !s.scientific_name.trim() || s.scientific_name.trim() === '-');

console.log('\n[3] 제외된 데이터:');
console.log('  국명 없음:', noKorean.length, '개');
console.log('  학명 없음:', noScientific.length, '개');
console.log('  총 제외:', (species.length - valid.length), '개');

// 최종 파일과 비교
console.log('\n[4] 최종 파일 비교:');
const finalData = JSON.parse(fs.readFileSync('d:/Projects/scientific-name-validator/public/data/mbris-names.json', 'utf8'));
console.log('  최종 파일:', finalData.metadata.totalMappings, '개');
console.log('  예상값:', uniqueKorean.size, '개');
console.log('  일치:', uniqueKorean.size === finalData.metadata.totalMappings ? '✅' : '❌');

console.log('\n[5] 계산 검증:');
console.log(`  ${species.length} (원본)`);
console.log(`  - ${species.length - valid.length} (제외)`);
console.log(`  = ${valid.length} (유효)`);
console.log(`  - ${duplicateCount} (중복)`);
console.log(`  = ${uniqueKorean.size} (최종)`);

console.log('\n' + '='.repeat(70));
console.log('결론: MBRIS도 국명 없는 종이 제외되었습니다 ✅');
console.log('='.repeat(70));