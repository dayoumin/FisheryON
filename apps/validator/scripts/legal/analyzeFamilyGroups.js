/**
 * 국외반출 승인대상 데이터 - 과별 그룹 분석
 */

const fs = require('fs');
const path = require('path');

const dataFile = path.join(__dirname, '../../data/legal/marine_export_restricted.json');
const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));

console.log('============================================================');
console.log('📊 국외반출 승인대상 데이터 - 과별 그룹 분석');
console.log('============================================================\n');

// 전체 통계
console.log('📋 전체 통계:');
console.log('   총 항목:', data.length);

// 과명 헤더 찾기 (번호 없음 + "과(" 포함)
const familyHeaders = [];
const speciesData = [];
let currentFamily = null;

for (let i = 0; i < data.length; i++) {
  const item = data[i];

  // 과명 헤더 판별: 번호 없음 + "과(" 포함
  if (!item.number && item.scientificName && item.scientificName.includes('과(')) {
    familyHeaders.push({
      index: i,
      name: item.scientificName,
      koreanName: item.koreanName || item.scientificName,
      species: []
    });
    currentFamily = familyHeaders[familyHeaders.length - 1];
  } else if (item.scientificName && item.number) {
    // 번호 있는 실제 종 데이터
    speciesData.push(item);
    if (currentFamily) {
      currentFamily.species.push(item);
    }
  }
}

console.log('   과명 헤더:', familyHeaders.length);
console.log('   실제 종 데이터 (번호 있음):', speciesData.length);
console.log('');

// 과별 종 수 통계
console.log('📊 과별 종 수 통계 (상위 20개):');
console.log('   ' + '-'.repeat(70));

const familyStats = familyHeaders
  .map(f => ({
    family: f.koreanName,
    count: f.species.length
  }))
  .sort((a, b) => b.count - a.count);

familyStats.slice(0, 20).forEach((stat, i) => {
  console.log(`   ${i + 1}. ${stat.family}: ${stat.count}종`);
});
console.log('   ' + '-'.repeat(70));
console.log('');

// 과명이 없는 종 (맨 앞에 있는 경우)
const noFamilySpecies = [];
for (let i = 0; i < data.length; i++) {
  if (data[i].number) {
    // 첫 번째 과명 헤더 전까지
    if (familyHeaders.length === 0 || i < familyHeaders[0].index) {
      noFamilySpecies.push(data[i]);
    } else {
      break;
    }
  }
}

if (noFamilySpecies.length > 0) {
  console.log('⚠️  과명 헤더 없이 시작하는 종:', noFamilySpecies.length);
  console.log('   예시:', noFamilySpecies.slice(0, 5).map(s =>
    `${s.koreanName} (${s.scientificName})`
  ).join(', '));
  console.log('');
}

// 과별 상세 정보 (처음 5개 과)
console.log('📋 과별 상세 정보 (처음 5개):');
console.log('   ' + '='.repeat(70));

familyHeaders.slice(0, 5).forEach((family, idx) => {
  console.log(`\n   ${idx + 1}. ${family.koreanName} (${family.species.length}종)`);
  console.log('   ' + '-'.repeat(70));
  family.species.slice(0, 10).forEach((sp, i) => {
    console.log(`      ${i + 1}. ${sp.koreanName || '(국명없음)'} - ${sp.scientificName}`);
  });
  if (family.species.length > 10) {
    console.log(`      ... 외 ${family.species.length - 10}종`);
  }
});

console.log('\n   ' + '='.repeat(70));
console.log('');

// 변종/아종 데이터 분석
console.log('🔬 변종/아종 데이터 분석:');
const varieties = speciesData.filter(s => s.scientificName && s.scientificName.includes(' var. '));
const subspecies = speciesData.filter(s => s.scientificName && s.scientificName.includes(' subsp. '));

console.log('   변종 (var.):', varieties.length);
console.log('   아종 (subsp.):', subspecies.length);

if (varieties.length > 0) {
  console.log('\n   변종 예시:');
  varieties.slice(0, 5).forEach(v => {
    console.log(`      - ${v.koreanName || '(국명없음)'} - ${v.scientificName}`);
  });
}
console.log('');

// 최종 정리
console.log('✅ 분석 완료!');
console.log('');
console.log('📊 요약:');
console.log(`   - 총 ${data.length}개 항목`);
console.log(`   - 과명 헤더: ${familyHeaders.length}개`);
console.log(`   - 실제 종 데이터: ${speciesData.length}개`);
console.log(`   - 변종: ${varieties.length}개`);
console.log(`   - 아종: ${subspecies.length}개`);
console.log('');

// clean 데이터 파일과 비교
try {
  const cleanFile = path.join(__dirname, '../../data/legal/marine_export_restricted_clean.json');
  const cleanData = JSON.parse(fs.readFileSync(cleanFile, 'utf8'));

  console.log('📁 기존 clean 파일과 비교:');
  console.log(`   - clean 파일: ${cleanData.length}개`);
  console.log(`   - 실제 종 데이터 (번호 있음): ${speciesData.length}개`);
  console.log(`   - 차이: ${cleanData.length - speciesData.length}개`);

  if (cleanData.length > speciesData.length) {
    console.log('   ⚠️  clean 파일에 과명 헤더가 포함되어 있을 수 있습니다.');
  }
} catch (e) {
  // clean 파일이 없으면 무시
}

console.log('');
