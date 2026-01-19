const fs = require('fs');

const data = JSON.parse(fs.readFileSync('d:/Projects/scientific-name-validator/scripts/mbris/data/mbris_species.json', 'utf8'));
const species = data.species;

// 유효한 데이터만 필터링
const valid = species.filter(s =>
  s.korean_name && s.korean_name.trim() && s.korean_name.trim() !== '-' &&
  s.scientific_name && s.scientific_name.trim() && s.scientific_name.trim() !== '-'
);

console.log('MBRIS 중복 국명 분석\n');
console.log('='.repeat(70));

// 국명별로 그룹화
const koreanGroups = {};

valid.forEach(s => {
  const korean = s.korean_name.trim();
  if (!koreanGroups[korean]) {
    koreanGroups[korean] = [];
  }
  koreanGroups[korean].push(s.scientific_name.trim());
});

// 중복 찾기
const duplicates = {};
for (const [korean, scientifics] of Object.entries(koreanGroups)) {
  if (scientifics.length > 1) {
    duplicates[korean] = scientifics;
  }
}

console.log(`\n중복 국명: ${Object.keys(duplicates).length}개`);
console.log(`총 중복 항목: ${Object.values(duplicates).reduce((sum, arr) => sum + arr.length, 0)}개`);
console.log(`제거된 항목: ${Object.values(duplicates).reduce((sum, arr) => sum + arr.length - 1, 0)}개\n`);

console.log('중복 상세 목록:\n');
for (const [korean, scientifics] of Object.entries(duplicates)) {
  console.log(`"${korean}":`);
  scientifics.forEach(sci => console.log(`  - ${sci}`));
  console.log();
}

console.log('='.repeat(70));