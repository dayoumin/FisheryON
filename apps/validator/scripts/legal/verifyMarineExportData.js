/**
 * 국외반출 승인대상 해양수산생명자원 데이터 검증
 */

const fs = require('fs');
const path = require('path');

const dataFile = path.join(__dirname, '../../data/legal/marine_export_restricted_clean.json');
const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));

console.log('============================================================');
console.log('📊 국외반출 승인대상 해양수산생명자원 데이터 검증');
console.log('============================================================\n');

// 기본 통계
console.log('📋 기본 통계:');
console.log('   총 종 수:', data.length);
console.log('   번호 있음:', data.filter(d => d.number).length);
console.log('   국명 있음:', data.filter(d => d.koreanName).length);
console.log('   학명 있음:', data.filter(d => d.scientificName).length);
console.log('   비고 있음:', data.filter(d => d.notes).length);
console.log('');

// 데이터 품질 체크
console.log('🔍 데이터 품질 체크:');
const noKorean = data.filter(d => !d.koreanName);
const noNumber = data.filter(d => !d.number);

console.log('   국명 없음:', noKorean.length);
if (noKorean.length > 0) {
  console.log('   예시:', noKorean.slice(0, 5).map(d => d.scientificName).join(', '));
}

console.log('   번호 없음:', noNumber.length);
if (noNumber.length > 0) {
  console.log('   예시 (처음 5개):', noNumber.slice(0, 5).map(d => d.scientificName).join(', '));
}
console.log('');

// 학명 형식 검증 (기본적인 체크)
console.log('🔬 학명 형식 검증:');
const invalidNames = data.filter(d => {
  const name = d.scientificName;
  // 기본 체크: 최소 2단어 (속명 + 종명)
  return !name || name.split(' ').length < 2;
});
console.log('   형식 이상:', invalidNames.length);
if (invalidNames.length > 0) {
  console.log('   예시:', invalidNames.slice(0, 5).map(d =>
    `${d.koreanName || '(국명없음)'} - ${d.scientificName}`
  ).join('\n          '));
}
console.log('');

// 샘플 데이터
console.log('📋 샘플 데이터 (처음 15개):');
console.log('   ' + '-'.repeat(60));
data.slice(0, 15).forEach((d, i) => {
  const korean = d.koreanName || '(국명없음)';
  const notes = d.notes ? ` [${d.notes}]` : '';
  console.log(`   ${i + 1}. ${korean} - ${d.scientificName}${notes}`);
});
console.log('   ' + '-'.repeat(60));
console.log('');

// 마지막 샘플
console.log('📋 샘플 데이터 (마지막 10개):');
console.log('   ' + '-'.repeat(60));
data.slice(-10).forEach((d, i) => {
  const korean = d.koreanName || '(국명없음)';
  const notes = d.notes ? ` [${d.notes}]` : '';
  console.log(`   ${data.length - 10 + i + 1}. ${korean} - ${d.scientificName}${notes}`);
});
console.log('   ' + '-'.repeat(60));
console.log('');

// 비고 필드 분석
if (data.filter(d => d.notes).length > 0) {
  console.log('📝 비고 필드 샘플:');
  const withNotes = data.filter(d => d.notes);
  console.log('   ' + '-'.repeat(60));
  withNotes.slice(0, 10).forEach((d, i) => {
    console.log(`   ${i + 1}. ${d.koreanName} - ${d.scientificName}`);
    console.log(`      비고: ${d.notes}`);
  });
  console.log('   ' + '-'.repeat(60));
  console.log('');
}

console.log('✅ 검증 완료!');
console.log('');
console.log('다음 단계:');
console.log('   1. 데이터 검토 후 Supabase 업로드');
console.log('   2. upload_docling_results.js 실행');
console.log('');
