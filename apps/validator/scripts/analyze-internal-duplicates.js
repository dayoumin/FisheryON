/**
 * 각 데이터베이스 내부의 중복 분석 스크립트
 * MBRIS와 NIBR 각각의 내부 중복(동일 국명/학명 중복) 추출
 */

const fs = require('fs');
const path = require('path');

// 입력 파일 경로
const mbrisFile = path.join(__dirname, '..', 'public', 'data', 'mbris-names.json');
const nibrFile = path.join(__dirname, '..', 'public', 'data', 'korean-names.json');

// 출력 파일 경로
const mbrisOutputFile = path.join(__dirname, 'data', 'mbris-internal-duplicates.json');
const nibrOutputFile = path.join(__dirname, 'data', 'nibr-internal-duplicates.json');

// 출력 디렉토리 생성
const outputDir = path.join(__dirname, 'data');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

/**
 * 데이터베이스 내부 중복 분석 함수
 */
function analyzeInternalDuplicates(data, dbName) {
  console.log(`\n🔍 ${dbName} 내부 중복 분석 중...`);

  const koreanToScientific = data.koreanToScientific || {};
  const scientificToKorean = data.scientificToKorean || {};

  // 1. 국명 중복 분석 (동일 국명 → 여러 학명)
  const koreanDuplicates = {};
  const scientificByKorean = {};

  for (const [korean, scientific] of Object.entries(koreanToScientific)) {
    if (!scientificByKorean[korean]) {
      scientificByKorean[korean] = [];
    }
    scientificByKorean[korean].push(scientific);
  }

  for (const [korean, scientificList] of Object.entries(scientificByKorean)) {
    if (scientificList.length > 1) {
      koreanDuplicates[korean] = scientificList.sort();
    }
  }

  // 2. 학명 중복 분석 (동일 학명 → 여러 국명)
  const scientificDuplicates = {};
  const koreanByScientific = {};

  for (const [scientific, korean] of Object.entries(scientificToKorean)) {
    if (!koreanByScientific[scientific]) {
      koreanByScientific[scientific] = [];
    }
    koreanByScientific[scientific].push(korean);
  }

  for (const [scientific, koreanList] of Object.entries(koreanByScientific)) {
    if (koreanList.length > 1) {
      scientificDuplicates[scientific] = koreanList.sort();
    }
  }

  const stats = {
    totalKoreanNames: Object.keys(koreanToScientific).length,
    totalScientificNames: Object.keys(scientificToKorean).length,
    koreanDuplicateCount: Object.keys(koreanDuplicates).length,
    scientificDuplicateCount: Object.keys(scientificDuplicates).length
  };

  console.log(`  ✓ 총 국명: ${stats.totalKoreanNames}개`);
  console.log(`  ✓ 총 학명: ${stats.totalScientificNames}개`);
  console.log(`  ✓ 중복 국명 (1개 국명 → 여러 학명): ${stats.koreanDuplicateCount}개`);
  console.log(`  ✓ 중복 학명 (1개 학명 → 여러 국명): ${stats.scientificDuplicateCount}개`);

  return {
    metadata: {
      database: dbName,
      analyzedAt: new Date().toISOString(),
      description: `${dbName} 데이터베이스 내부 중복 분석`
    },
    statistics: stats,
    koreanDuplicates: {
      count: Object.keys(koreanDuplicates).length,
      description: '동일한 국명이 여러 학명에 매핑된 경우',
      duplicates: koreanDuplicates
    },
    scientificDuplicates: {
      count: Object.keys(scientificDuplicates).length,
      description: '동일한 학명이 여러 국명에 매핑된 경우',
      duplicates: scientificDuplicates
    }
  };
}

/**
 * 샘플 출력 함수
 */
function printSamples(duplicates, title, limit = 5) {
  const entries = Object.entries(duplicates).slice(0, limit);
  if (entries.length === 0) {
    console.log(`  (중복 없음)`);
    return;
  }

  console.log(`\n  ${title} 샘플 (최대 ${limit}개):`);
  entries.forEach(([key, values]) => {
    console.log(`    "${key}" →`);
    values.forEach(value => console.log(`      - "${value}"`));
  });
}

// 메인 실행
try {
  console.log('📊 데이터베이스 내부 중복 분석 시작...');

  // MBRIS 분석
  console.log('\n' + '='.repeat(60));
  console.log('MBRIS (해양생명자원종목록)');
  console.log('='.repeat(60));

  const mbrisData = JSON.parse(fs.readFileSync(mbrisFile, 'utf8'));
  const mbrisResult = analyzeInternalDuplicates(mbrisData, 'MBRIS');

  printSamples(mbrisResult.koreanDuplicates.duplicates, '🔸 국명 중복');
  printSamples(mbrisResult.scientificDuplicates.duplicates, '🔸 학명 중복');

  fs.writeFileSync(mbrisOutputFile, JSON.stringify(mbrisResult, null, 2), 'utf8');
  console.log(`\n  💾 저장: ${mbrisOutputFile}`);

  // NIBR 분석
  console.log('\n' + '='.repeat(60));
  console.log('NIBR (국가생물종목록)');
  console.log('='.repeat(60));

  const nibrData = JSON.parse(fs.readFileSync(nibrFile, 'utf8'));
  const nibrResult = analyzeInternalDuplicates(nibrData, 'NIBR');

  printSamples(nibrResult.koreanDuplicates.duplicates, '🔸 국명 중복');
  printSamples(nibrResult.scientificDuplicates.duplicates, '🔸 학명 중복');

  fs.writeFileSync(nibrOutputFile, JSON.stringify(nibrResult, null, 2), 'utf8');
  console.log(`\n  💾 저장: ${nibrOutputFile}`);

  // 최종 요약
  console.log('\n' + '='.repeat(60));
  console.log('📊 최종 요약');
  console.log('='.repeat(60));
  console.log(`\nMBRIS:`);
  console.log(`  • 중복 국명: ${mbrisResult.koreanDuplicates.count}개`);
  console.log(`  • 중복 학명: ${mbrisResult.scientificDuplicates.count}개`);
  console.log(`\nNIBR:`);
  console.log(`  • 중복 국명: ${nibrResult.koreanDuplicates.count}개`);
  console.log(`  • 중복 학명: ${nibrResult.scientificDuplicates.count}개`);

  console.log('\n🎉 분석 완료!');

} catch (error) {
  console.error('❌ 오류 발생:', error.message);
  console.error(error.stack);
  process.exit(1);
}