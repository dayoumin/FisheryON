/**
 * 3개 이상 중복 국명 분석
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 3개 이상 중복 국명 분석\n');
console.log('='.repeat(70));

const files = [
  {
    name: 'MBRIS v2',
    path: path.join(__dirname, '..', 'public', 'data', 'mbris-names-v2.json')
  },
  {
    name: 'NIBR v2',
    path: path.join(__dirname, '..', 'public', 'data', 'korean-names-v2.json')
  }
];

let totalTriples = 0;
let maxCount = 0;
let maxKorean = '';

files.forEach(({ name, path: filePath }) => {
  console.log(`\n[${name}]`);
  console.log('-'.repeat(70));

  if (!fs.existsSync(filePath)) {
    console.log('  ❌ 파일 없음');
    return;
  }

  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const mapping = data.koreanToScientific;

  // 중복 개수별 분류
  const duplicateCounts = {};
  const tripleOrMore = [];

  for (const [korean, value] of Object.entries(mapping)) {
    if (Array.isArray(value)) {
      const count = value.length;
      duplicateCounts[count] = (duplicateCounts[count] || 0) + 1;

      if (count >= 3) {
        tripleOrMore.push({ korean, count, entries: value });
        totalTriples++;

        if (count > maxCount) {
          maxCount = count;
          maxKorean = korean;
        }
      }
    }
  }

  console.log(`  총 중복 국명: ${data.metadata.multipleMatches}개`);
  console.log(`\n  중복 개수별 분포:`);
  Object.entries(duplicateCounts)
    .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
    .forEach(([count, num]) => {
      console.log(`    ${count}개 매핑: ${num}개`);
    });

  if (tripleOrMore.length > 0) {
    console.log(`\n  ⚠️  3개 이상 중복: ${tripleOrMore.length}개`);
    tripleOrMore.forEach(({ korean, count, entries }) => {
      console.log(`\n    "${korean}" (${count}개):`);
      entries.forEach(entry => {
        console.log(`      - ${entry.scientific} (${entry.class_kr || entry.class})`);
      });
    });
  } else {
    console.log(`\n  ✅ 3개 이상 중복 없음`);
  }
});

console.log('\n\n' + '='.repeat(70));
console.log('📊 요약');
console.log('='.repeat(70));
console.log(`\n3개 이상 중복 국명: ${totalTriples}개`);

if (maxCount > 0) {
  console.log(`최대 중복: "${maxKorean}" (${maxCount}개)`);
} else {
  console.log(`✅ 모든 중복은 2개 이하입니다.`);
}

console.log('\n' + '='.repeat(70));
