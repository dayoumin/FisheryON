/**
 * 어류와 무척추동물 경계 확인
 */

const fs = require('fs');
const path = require('path');

const dataFile = path.join(__dirname, '../../data/legal/marine_export_restricted.json');
const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));

console.log('============================================================');
console.log('🔍 어류와 무척추동물 경계 확인');
console.log('============================================================\n');

// 첫 번째 과명 헤더 찾기
let firstFamilyIndex = -1;
for (let i = 0; i < data.length; i++) {
  if (!data[i].number && data[i].scientificName && data[i].scientificName.includes('과(')) {
    firstFamilyIndex = i;
    console.log('🏷️  첫 번째 과명 헤더:');
    console.log('   위치:', i, '번째 항목');
    console.log('   이름:', data[i].scientificName);
    console.log('');
    break;
  }
}

// 과명 헤더 앞의 항목들
const beforeFamily = [];
for (let i = 0; i < firstFamilyIndex; i++) {
  if (data[i].number) {
    beforeFamily.push({
      idx: i,
      number: data[i].number,
      koreanName: data[i].koreanName,
      scientificName: data[i].scientificName
    });
  }
}

console.log('📋 첫 번째 과명 헤더 바로 앞 20개 항목:');
console.log('   ' + '-'.repeat(70));
beforeFamily.slice(-20).forEach(s => {
  const korean = s.koreanName || '(국명없음)';
  console.log(`   [${s.number}] ${korean} - ${s.scientificName}`);
});
console.log('   ' + '-'.repeat(70));
console.log('');

console.log('📊 통계:');
console.log('   - 첫 번째 과명 헤더 전 종 수:', beforeFamily.length);
console.log('   - 첫 번째 과명 헤더 위치:', firstFamilyIndex);
console.log('');

// 어류 판별 (학명으로 추정)
// 어류는 일반적으로 Pisces 강에 속하며, 조개류는 Bivalvia 강
console.log('🐟 마지막 항목 확인:');
const last = beforeFamily[beforeFamily.length - 1];
console.log('   번호:', last.number);
console.log('   국명:', last.koreanName);
console.log('   학명:', last.scientificName);
console.log('');

// 학명으로 분류군 추정
if (last.scientificName.includes('Meretrix') || last.scientificName.includes('Venus') ||
    last.scientificName.includes('Ruditapes')) {
  console.log('   ⚠️  이것은 조개류(이매패류)입니다!');
  console.log('   → PDF 원본에서 어류와 무척추동물이 혼재되어 있을 수 있습니다.');
} else {
  console.log('   ✅ 이것은 어류일 가능성이 높습니다.');
}
console.log('');

// 조개류 찾기
console.log('🔍 조개류 검색 (Meretrix, Venus, Ruditapes, Placamen 등):');
const bivalves = beforeFamily.filter(s =>
  s.scientificName.includes('Meretrix') ||
  s.scientificName.includes('Venus') ||
  s.scientificName.includes('Ruditapes') ||
  s.scientificName.includes('Placamen') ||
  s.scientificName.includes('Petricola') ||
  s.scientificName.includes('Paratapes') ||
  s.scientificName.includes('Pteria')
);

console.log('   조개류 발견:', bivalves.length, '종');
bivalves.forEach(s => {
  console.log(`   [${s.number}] ${s.koreanName} - ${s.scientificName}`);
});
console.log('');

console.log('💡 결론:');
console.log('   - 첫 번째 과명 헤더 전 175개 항목 중');
console.log('   - 조개류가 최소 ' + bivalves.length + '종 포함되어 있습니다.');
console.log('   - 순수 어류는 약 ' + (beforeFamily.length - bivalves.length) + '종으로 추정됩니다.');
console.log('');
