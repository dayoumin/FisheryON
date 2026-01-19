/**
 * 중복 국명 문제 상세 분석
 * MBRIS와 NIBR에서 동일 국명이 여러 학명에 매핑된 경우 분석
 */

const fs = require('fs');
const path = require('path');

console.log('📊 중복 국명 문제 상세 분석\n');
console.log('='.repeat(70));

// MBRIS 분석
console.log('\n[1] MBRIS 중복 국명 분석');
console.log('-'.repeat(70));

const mbrisOriginal = JSON.parse(fs.readFileSync(
  path.join(__dirname, 'mbris', 'data', 'mbris_species.json'), 'utf8'
));

const mbrisValid = mbrisOriginal.species.filter(s =>
  s.korean_name && s.korean_name.trim() && s.korean_name.trim() !== '-' &&
  s.scientific_name && s.scientific_name.trim() && s.scientific_name.trim() !== '-'
);

// 국명별로 그룹화
const mbrisGroups = {};
mbrisValid.forEach(s => {
  const korean = s.korean_name.trim();
  if (!mbrisGroups[korean]) {
    mbrisGroups[korean] = [];
  }
  mbrisGroups[korean].push({
    scientific: s.scientific_name.trim(),
    class: s.class,
    class_kr: s.class_kr,
    order: s.order,
    family: s.family
  });
});

// 중복 찾기
const mbrisDuplicates = Object.entries(mbrisGroups)
  .filter(([k, v]) => v.length > 1)
  .map(([korean, entries]) => ({ korean, entries }));

console.log(`\n총 ${mbrisDuplicates.length}개 중복 국명 발견\n`);

// 중복 유형 분류
const realDuplicates = [];  // 완전히 다른 생물
const identicalDuplicates = [];  // 동일 학명 중복 입력
const subspeciesDuplicates = [];  // 아종 관계

mbrisDuplicates.forEach(item => {
  const scientificNames = item.entries.map(e => e.scientific);
  const uniqueScientific = [...new Set(scientificNames)];

  if (uniqueScientific.length === 1) {
    // 동일 학명이 중복 입력됨
    identicalDuplicates.push(item);
  } else {
    // 서로 다른 학명
    const classes = [...new Set(item.entries.map(e => e.class).filter(c => c))];
    if (classes.length > 1) {
      // 완전히 다른 분류군
      realDuplicates.push({ ...item, classes });
    } else {
      // 같은 분류군 (아종 가능성)
      subspeciesDuplicates.push(item);
    }
  }
});

console.log('유형별 분류:');
console.log(`  • 완전히 다른 생물 (분류군 간 중복): ${realDuplicates.length}개`);
console.log(`  • 동일 학명 중복 입력: ${identicalDuplicates.length}개`);
console.log(`  • 같은 분류군 내 중복: ${subspeciesDuplicates.length}개`);

console.log('\n[A] 완전히 다른 생물 (반드시 둘 다 표시해야 함):');
realDuplicates.forEach(item => {
  console.log(`\n  "${item.korean}" (분류군: ${item.classes.join(', ')})`);
  item.entries.forEach(e => {
    console.log(`    - ${e.scientific} (${e.class_kr || e.class})`);
  });
});

console.log('\n[B] 동일 학명 중복 입력 (데이터 정제 필요):');
identicalDuplicates.forEach(item => {
  console.log(`\n  "${item.korean}"`);
  console.log(`    - ${item.entries[0].scientific} (${item.entries.length}번 입력됨)`);
});

console.log('\n[C] 같은 분류군 내 중복:');
subspeciesDuplicates.forEach(item => {
  console.log(`\n  "${item.korean}"`);
  item.entries.forEach(e => {
    console.log(`    - ${e.scientific}`);
  });
});

// NIBR 분석
console.log('\n\n[2] NIBR 중복 국명 분석');
console.log('-'.repeat(70));

const nibrOriginal = JSON.parse(fs.readFileSync(
  path.join(__dirname, 'nibr', 'data', 'nibr_species.json'), 'utf8'
));

const nibrValid = nibrOriginal.filter(s =>
  s.korean_name && s.korean_name.trim() && s.korean_name.trim() !== '-' &&
  s.scientific_name && s.scientific_name.trim() && s.scientific_name.trim() !== '-'
);

const nibrGroups = {};
nibrValid.forEach(s => {
  const korean = s.korean_name.trim();
  if (!nibrGroups[korean]) {
    nibrGroups[korean] = [];
  }
  nibrGroups[korean].push({
    scientific: s.scientific_name.trim(),
    class: s.class,
    order: s.order,
    family: s.family
  });
});

const nibrDuplicates = Object.entries(nibrGroups)
  .filter(([k, v]) => v.length > 1)
  .map(([korean, entries]) => ({ korean, entries }));

console.log(`\n총 ${nibrDuplicates.length}개 중복 국명 발견`);

// NIBR 분류
const nibrRealDuplicates = [];
const nibrIdenticalDuplicates = [];
const nibrSubspeciesDuplicates = [];

nibrDuplicates.forEach(item => {
  const scientificNames = item.entries.map(e => e.scientific);
  const uniqueScientific = [...new Set(scientificNames)];

  if (uniqueScientific.length === 1) {
    nibrIdenticalDuplicates.push(item);
  } else {
    const classes = [...new Set(item.entries.map(e => e.class).filter(c => c))];
    if (classes.length > 1) {
      nibrRealDuplicates.push({ ...item, classes });
    } else {
      nibrSubspeciesDuplicates.push(item);
    }
  }
});

console.log(`\n유형별 분류:`);
console.log(`  • 완전히 다른 생물: ${nibrRealDuplicates.length}개`);
console.log(`  • 동일 학명 중복: ${nibrIdenticalDuplicates.length}개`);
console.log(`  • 같은 분류군 내: ${nibrSubspeciesDuplicates.length}개`);

// 요약 및 권장사항
console.log('\n\n' + '='.repeat(70));
console.log('📋 요약 및 권장사항');
console.log('='.repeat(70));

console.log(`\n[문제 요약]`);
console.log(`  MBRIS: 완전히 다른 생물 ${realDuplicates.length}개`);
console.log(`  NIBR:  완전히 다른 생물 ${nibrRealDuplicates.length}개`);
console.log(`\n  현재: 첫 번째 학명만 저장 (나머지 버림) ❌`);
console.log(`  올바른 처리: 모두 저장하고 사용자에게 선택지 제공 ✅`);

console.log(`\n[해결 방안]`);
console.log(`  1. 데이터 구조 변경:`);
console.log(`     koreanToScientific: {`);
console.log(`       "뜸부기": [`);
console.log(`         { scientific: "Gallicrex cinerea", class: "Aves", class_kr: "조강" },`);
console.log(`         { scientific: "Silvetia siliquosa", class: "Phaeophyceae", class_kr: "갈조강" }`);
console.log(`       ]`);
console.log(`     }`);

console.log(`\n  2. 프론트엔드 UI:`);
console.log(`     - 자동완성 시 "뜸부기 (조강)", "뜸부기 (갈조강)" 으로 표시`);
console.log(`     - 검색 결과에서 여러 매칭 표시`);

console.log(`\n  3. 후속 작업:`);
console.log(`     - 데이터 생성 스크립트 수정`);
console.log(`     - 타입 정의 수정 (string → array)`);
console.log(`     - 검색 로직 수정`);
console.log(`     - UI 컴포넌트 수정`);

console.log('\n🎉 분석 완료!');

// 결과 파일 저장
const result = {
  mbris: {
    total: mbrisDuplicates.length,
    realDuplicates: realDuplicates.map(d => ({
      korean: d.korean,
      entries: d.entries.map(e => ({ scientific: e.scientific, class: e.class }))
    })),
    identicalDuplicates: identicalDuplicates.map(d => ({
      korean: d.korean,
      scientific: d.entries[0].scientific,
      count: d.entries.length
    }))
  },
  nibr: {
    total: nibrDuplicates.length,
    realDuplicates: nibrRealDuplicates.map(d => ({
      korean: d.korean,
      entries: d.entries.map(e => ({ scientific: e.scientific, class: e.class }))
    })),
    identicalDuplicates: nibrIdenticalDuplicates.map(d => ({
      korean: d.korean,
      scientific: d.entries[0].scientific,
      count: d.entries.length
    }))
  }
};

const outputFile = path.join(__dirname, 'data', 'duplicate-korean-names-analysis.json');
fs.writeFileSync(outputFile, JSON.stringify(result, null, 2), 'utf8');
console.log(`\n💾 상세 분석 결과 저장: ${outputFile}`);