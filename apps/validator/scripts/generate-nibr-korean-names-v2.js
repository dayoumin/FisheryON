/**
 * NIBR 국명-학명 매핑 데이터 생성 스크립트 v2
 * 중복 국명 지원: 동일 국명이 여러 학명에 매핑된 경우 모두 저장
 */

const fs = require('fs');
const path = require('path');

const inputFile = path.join(__dirname, 'nibr', 'data', 'nibr_species.json');
const outputFile = path.join(__dirname, '..', 'public', 'data', 'korean-names-v2.json');

console.log('📊 NIBR 국명-학명 매핑 생성 (v2 - 중복 국명 지원)\n');
console.log('='.repeat(70));

try {
  // 1. 원본 데이터 로드
  console.log('\n[1] 원본 데이터 로딩...');
  const rawData = JSON.parse(fs.readFileSync(inputFile, 'utf8'));

  console.log(`  ✓ 총 ${rawData.length}개 레코드 로드`);

  // 2. 유효한 데이터 필터링
  console.log('\n[2] 유효한 데이터 필터링...');
  const valid = rawData.filter(s =>
    s.korean_name && s.korean_name.trim() && s.korean_name.trim() !== '-' &&
    s.scientific_name && s.scientific_name.trim() && s.scientific_name.trim() !== '-'
  );

  console.log(`  ✓ 유효한 매핑: ${valid.length}개`);
  console.log(`  ✓ 제외된 데이터: ${rawData.length - valid.length}개`);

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

  // 중복 유형 분류
  const realDuplicates = [];
  const subspeciesDuplicates = [];

  multipleMatches.forEach(([korean, entries]) => {
    const classes = [...new Set(entries.map(e => e.class).filter(c => c))];
    if (classes.length > 1) {
      realDuplicates.push([korean, entries]);
    } else {
      subspeciesDuplicates.push([korean, entries]);
    }
  });

  console.log(`    • 완전히 다른 생물: ${realDuplicates.length}개`);
  console.log(`    • 같은 분류군 내: ${subspeciesDuplicates.length}개`);

  if (realDuplicates.length > 0) {
    console.log(`\n  완전히 다른 생물 (샘플 5개):`);
    realDuplicates.slice(0, 5).forEach(([korean, entries]) => {
      const classes = [...new Set(entries.map(e => e.class))];
      console.log(`    "${korean}" (${classes.join(', ')})`);
      entries.forEach(e => {
        console.log(`      - ${e.scientific} (${e.class})`);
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

  // 7. Taxonomy 정보 추가
  console.log('\n[7] Taxonomy 정보 추가...');
  const taxonomy = {};

  for (const s of valid) {
    if (s.scientific_name && s.class) {
      taxonomy[s.scientific_name.trim()] = {
        class: s.class
      };
    }
  }

  console.log(`  ✓ Taxonomy 항목: ${Object.keys(taxonomy).length}개`);

  // 8. 결과 저장
  const output = {
    metadata: {
      source: 'NIBR 국가생물종목록',
      createdAt: new Date().toISOString(),
      version: 2, // v2 = 중복 국명 지원
      totalMappings: Object.keys(koreanGroups).length,
      singleMatches: singleMatches.length,
      multipleMatches: multipleMatches.length,
      bidirectional: true,
      koreanToScientificCount: Object.keys(koreanToScientific).length,
      scientificToKoreanCount: Object.keys(scientificToKorean).length,
      taxonomyAdded: new Date().toISOString(),
      taxonomyFields: ['class']
    },
    koreanToScientific,
    scientificToKorean,
    taxonomy
  };

  fs.writeFileSync(outputFile, JSON.stringify(output, null, 2), 'utf8');

  console.log('\n[8] 저장 완료!');
  console.log(`  💾 파일: ${outputFile}`);
  console.log(`  📏 크기: ${Math.round(fs.statSync(outputFile).size / 1024)}KB`);

  // 9. 검증
  console.log('\n[9] 검증:');
  const generatedData = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
  console.log(`  ✓ 메타데이터 버전: ${generatedData.metadata.version}`);
  console.log(`  ✓ 총 국명: ${generatedData.metadata.totalMappings}개`);
  console.log(`  ✓ 중복 국명: ${generatedData.metadata.multipleMatches}개`);

  // 중복 국명 샘플 확인
  if (realDuplicates.length > 0) {
    const sampleKorean = realDuplicates[0][0];
    const sampleValue = generatedData.koreanToScientific[sampleKorean];
    console.log(`\n  샘플 확인: "${sampleKorean}"`);
    console.log(`    타입: ${Array.isArray(sampleValue) ? 'Array' : 'String'}`);
    if (Array.isArray(sampleValue)) {
      console.log(`    항목 수: ${sampleValue.length}개`);
      sampleValue.forEach(entry => {
        console.log(`      - ${entry.scientific} (${entry.class})`);
      });
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log('✅ NIBR 국명-학명 매핑 생성 완료!');
  console.log('='.repeat(70));

} catch (error) {
  console.error('❌ 오류 발생:', error.message);
  console.error(error.stack);
  process.exit(1);
}