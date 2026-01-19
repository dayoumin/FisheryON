/**
 * 국외반출 승인대상 데이터 - 어류 종 수 계산
 */

const fs = require('fs');
const path = require('path');

const dataFile = path.join(__dirname, '../../data/legal/marine_export_restricted.json');
const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));

console.log('============================================================');
console.log('🐟 국외반출 승인대상 데이터 - 어류 종 수 분석');
console.log('============================================================\n');

// 전체 승인대상종 (번호 있음)
const allSpecies = data.filter(d => d.number);
console.log('📊 전체 승인대상종 (번호 있음):', allSpecies.length, '종\n');

// 첫 번째 과명 헤더 찾기
let firstFamilyIndex = -1;
for (let i = 0; i < data.length; i++) {
  if (!data[i].number && data[i].scientificName && data[i].scientificName.includes('과(')) {
    firstFamilyIndex = i;
    console.log('🔍 첫 번째 과명 헤더:', data[i].scientificName);
    console.log('   위치:', i, '번째 항목\n');
    break;
  }
}

// 과명 헤더 없이 시작하는 종 (어류)
const fishSpecies = [];
if (firstFamilyIndex > 0) {
  for (let i = 0; i < firstFamilyIndex; i++) {
    if (data[i].number) {
      fishSpecies.push(data[i]);
    }
  }
}

console.log('🐟 어류 (과명 헤더 없이 시작):', fishSpecies.length, '종\n');

// 어류 샘플 (처음 30종)
console.log('📋 어류 목록 (처음 30종):');
console.log('   ' + '-'.repeat(70));
fishSpecies.slice(0, 30).forEach((s, i) => {
  const korean = s.koreanName || '(국명없음)';
  console.log(`   ${i + 1}. ${korean} - ${s.scientificName}`);
});
if (fishSpecies.length > 30) {
  console.log(`   ... 외 ${fishSpecies.length - 30}종`);
}
console.log('   ' + '-'.repeat(70));
console.log('');

// 어류 마지막 10종
console.log('📋 어류 목록 (마지막 10종):');
console.log('   ' + '-'.repeat(70));
fishSpecies.slice(-10).forEach((s, i) => {
  const korean = s.koreanName || '(국명없음)';
  const idx = fishSpecies.length - 10 + i + 1;
  console.log(`   ${idx}. ${korean} - ${s.scientificName}`);
});
console.log('   ' + '-'.repeat(70));
console.log('');

// 무척추동물 종 수
const invertebrateSpecies = allSpecies.length - fishSpecies.length;
console.log('📊 요약:');
console.log('   - 전체 승인대상종:', allSpecies.length, '종');
console.log('   - 어류:', fishSpecies.length, '종 (' + (fishSpecies.length / allSpecies.length * 100).toFixed(1) + '%)');
console.log('   - 무척추동물:', invertebrateSpecies, '종 (' + (invertebrateSpecies / allSpecies.length * 100).toFixed(1) + '%)');
console.log('');

// 올바른 clean 파일 생성
const cleanFile = path.join(__dirname, '../../data/legal/marine_export_restricted_clean.json');
console.log('📁 올바른 clean 파일 생성...');
fs.writeFileSync(cleanFile, JSON.stringify(allSpecies, null, 2), 'utf8');
console.log('   ✅ 저장:', cleanFile);
console.log('   - 총 항목:', allSpecies.length, '종');
console.log('   - 과명 헤더 제거됨 (번호 없는 항목 제외)');
console.log('');
