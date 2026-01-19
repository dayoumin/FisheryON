/**
 * MBRIS 국명-학명 매핑 데이터 생성 스크립트 v2
 * 중복 국명 지원: 동일 국명이 여러 학명에 매핑된 경우 모두 저장
 */

const fs = require('fs');
const path = require('path');

const inputFile = path.join(__dirname, 'mbris', 'data', 'mbris_species.json');
const outputFile = path.join(__dirname, '..', 'public', 'data', 'mbris-names-v2.json');

console.log('📊 MBRIS 국명-학명 매핑 생성 (v2 - 중복 국명 지원)\n');
console.log('='.repeat(70));

try {
  // 1. 원본 데이터 로드
  console.log('\n[1] 원본 데이터 로딩...');
  const rawData = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
  const species = rawData.species;

  console.log(`  ✓ 총 ${species.length}개 레코드 로드`);

  // 2. 유효한 데이터 필터링
  console.log('\n[2] 유효한 데이터 필터링...');
  const valid = species.filter(s =>
    s.korean_name && s.korean_name.trim() && s.korean_name.trim() !== '-' &&
    s.scientific_name && s.scientific_name.trim() && s.scientific_name.trim() !== '-'
  );

  console.log(`  ✓ 유효한 매핑: ${valid.length}개`);
  console.log(`  ✓ 제외된 데이터: ${species.length - valid.length}개`);

  // 3. 국명별로 그룹화 (중복 지원)
  console.log('\n[3] 국명별 그룹화...');
  const koreanGroups = {};

  valid.forEach(s => {
    const korean = s.korean_name.trim();
    const scientific = s.scientific_name.trim();

    if (!koreanGroups[korean]) {
      koreanGroups[korean] = [];
    }

    // 중복 학명 체크 (동일 학명이 여러 번 입력된 경우)
    const exists = koreanGroups[korean].find(entry => entry.scientific === scientific);
    if (!exists) {
      koreanGroups[korean].push({
        scientific,
        class: s.class || null,
        class_kr: s.class_kr || null,
        order: s.order || null,
        family: s.family || null
      });
    }
  });

  // 4. 중복 분석
  console.log('\n[4] 중복 분석...');
  const singleMatches = Object.entries(koreanGroups).filter(([k, v]) => v.length === 1);
  const multipleMatches = Object.entries(koreanGroups).filter(([k, v]) => v.length > 1);

  console.log(`  ✓ 단일 매핑: ${singleMatches.length}개`);
  console.log(`  ✓ 중복 매핑: ${multipleMatches.length}개`);

  if (multipleMatches.length > 0) {
    console.log(`\n  중복 국명 목록:`);
    multipleMatches.forEach(([korean, entries]) => {
      console.log(`    "${korean}": ${entries.length}개 학명`);
      entries.forEach(e => {
        console.log(`      - ${e.scientific} (${e.class_kr || e.class})`);
      });
    });
  }

  // 5. 최종 매핑 생성 (string | array)
  console.log('\n[5] 최종 매핑 생성...');
  const koreanToScientific = {};

  for (const [korean, entries] of Object.entries(koreanGroups)) {
    if (entries.length === 1) {
      // 단일 매핑: 문자열로 저장 (기존 호환성 유지)
      koreanToScientific[korean] = entries[0].scientific;
    } else {
      // 중복 매핑: 배열로 저장
      koreanToScientific[korean] = entries;
    }
  }

  // 6. 역방향 매핑 생성 (학명 → 국명)
  console.log('\n[6] 역방향 매핑 생성...');
  const scientificToKorean = {};

  for (const [korean, value] of Object.entries(koreanToScientific)) {
    if (typeof value === 'string') {
      scientificToKorean[value] = korean;
    } else {
      // 배열인 경우: 각 학명마다 매핑 추가
      value.forEach(entry => {
        scientificToKorean[entry.scientific] = korean;
      });
    }
  }

  console.log(`  ✓ 역방향 매핑: ${Object.keys(scientificToKorean).length}개`);

  // 7. 결과 저장
  const output = {
    metadata: {
      source: 'MBRIS',
      createdAt: new Date().toISOString(),
      version: 2, // v2 = 중복 국명 지원
      totalMappings: Object.keys(koreanGroups).length,
      singleMatches: singleMatches.length,
      multipleMatches: multipleMatches.length,
      bidirectional: true,
      koreanToScientificCount: Object.keys(koreanToScientific).length,
      scientificToKoreanCount: Object.keys(scientificToKorean).length
    },
    koreanToScientific,
    scientificToKorean
  };

  fs.writeFileSync(outputFile, JSON.stringify(output, null, 2), 'utf8');

  console.log('\n[7] 저장 완료!');
  console.log(`  💾 파일: ${outputFile}`);
  console.log(`  📏 크기: ${Math.round(fs.statSync(outputFile).size / 1024)}KB`);

  // 8. 검증
  console.log('\n[8] 검증:');
  const generatedData = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
  console.log(`  ✓ 메타데이터 버전: ${generatedData.metadata.version}`);
  console.log(`  ✓ 총 국명: ${generatedData.metadata.totalMappings}개`);
  console.log(`  ✓ 중복 국명: ${generatedData.metadata.multipleMatches}개`);

  // 중복 국명 샘플 확인
  const sampleKorean = multipleMatches.length > 0 ? multipleMatches[0][0] : null;
  if (sampleKorean) {
    const sampleValue = generatedData.koreanToScientific[sampleKorean];
    console.log(`\n  샘플 확인: "${sampleKorean}"`);
    console.log(`    타입: ${Array.isArray(sampleValue) ? 'Array' : 'String'}`);
    if (Array.isArray(sampleValue)) {
      console.log(`    항목 수: ${sampleValue.length}개`);
      sampleValue.forEach(entry => {
        console.log(`      - ${entry.scientific} (${entry.class_kr || entry.class})`);
      });
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log('✅ MBRIS 국명-학명 매핑 생성 완료!');
  console.log('='.repeat(70));

} catch (error) {
  console.error('❌ 오류 발생:', error.message);
  console.error(error.stack);
  process.exit(1);
}