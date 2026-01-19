/**
 * MBRIS와 NIBR 데이터베이스 간 중복 종 추출 스크립트
 * 두 데이터베이스에 모두 존재하는 종을 찾아 분석 파일 생성
 */

const fs = require('fs');
const path = require('path');

// 입력 파일 경로
const mbrisFile = path.join(__dirname, '..', 'public', 'data', 'mbris-names.json');
const nibrFile = path.join(__dirname, '..', 'public', 'data', 'korean-names.json');
const outputFile = path.join(__dirname, 'data', 'mbris-nibr-overlap.json');

// 출력 디렉토리 생성
const outputDir = path.dirname(outputFile);
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

console.log('📊 MBRIS와 NIBR 중복 종 분석 시작...\n');

try {
  // 1. 데이터 로드
  console.log('🔄 데이터 로딩 중...');
  const mbrisData = JSON.parse(fs.readFileSync(mbrisFile, 'utf8'));
  const nibrData = JSON.parse(fs.readFileSync(nibrFile, 'utf8'));

  console.log(`  ✓ MBRIS: ${mbrisData.metadata.totalMappings}종`);
  console.log(`  ✓ NIBR: ${nibrData.metadata.totalMappings}종\n`);

  // 2. 학명 기준으로 중복 찾기
  console.log('🔍 학명 기준 중복 검색 중...');

  // MBRIS의 모든 학명 추출 (scientificToKorean 사용)
  const mbrisScientificNames = new Set(Object.keys(mbrisData.scientificToKorean || {}));

  // NIBR의 모든 학명 추출 (scientificToKorean 사용)
  const nibrScientificNames = new Set(Object.keys(nibrData.scientificToKorean || {}));

  // 교집합 찾기
  const overlappingScientificNames = [...mbrisScientificNames].filter(name =>
    nibrScientificNames.has(name)
  );

  console.log(`  ✓ 중복 학명 ${overlappingScientificNames.length}개 발견\n`);

  // 3. 상세 정보 수집
  console.log('📋 상세 정보 수집 중...');

  const overlappingSpecies = overlappingScientificNames.map(scientificName => {
    const mbrisKorean = mbrisData.scientificToKorean[scientificName];
    const nibrKorean = nibrData.scientificToKorean[scientificName];

    return {
      scientificName,
      mbrisKoreanName: mbrisKorean,
      nibrKoreanName: nibrKorean,
      koreanNameMatch: mbrisKorean === nibrKorean
    };
  }).sort((a, b) => a.scientificName.localeCompare(b.scientificName));

  // 4. 통계 분석
  const stats = {
    totalOverlap: overlappingScientificNames.length,
    mbrisTotal: mbrisData.metadata.totalMappings,
    nibrTotal: nibrData.metadata.totalMappings,
    overlapPercentageOfMbris: ((overlappingScientificNames.length / mbrisData.metadata.totalMappings) * 100).toFixed(2),
    overlapPercentageOfNibr: ((overlappingScientificNames.length / nibrData.metadata.totalMappings) * 100).toFixed(2),
    koreanNameMatches: overlappingSpecies.filter(s => s.koreanNameMatch).length,
    koreanNameMismatches: overlappingSpecies.filter(s => !s.koreanNameMatch).length
  };

  console.log(`  ✓ 국명 일치: ${stats.koreanNameMatches}개`);
  console.log(`  ✓ 국명 불일치: ${stats.koreanNameMismatches}개\n`);

  // 5. 결과 파일 생성
  const output = {
    metadata: {
      generatedAt: new Date().toISOString(),
      description: 'MBRIS와 NIBR 데이터베이스 간 중복 종 분석',
      mbrisSource: mbrisData.metadata.source,
      nibrSource: nibrData.metadata.source
    },
    statistics: stats,
    overlappingSpecies
  };

  fs.writeFileSync(outputFile, JSON.stringify(output, null, 2), 'utf8');

  // 6. 국명 불일치 샘플 출력
  console.log('⚠️  국명 불일치 샘플 (처음 10개):');
  const mismatches = overlappingSpecies.filter(s => !s.koreanNameMatch).slice(0, 10);

  if (mismatches.length > 0) {
    mismatches.forEach(species => {
      console.log(`  ${species.scientificName}`);
      console.log(`    MBRIS: "${species.mbrisKoreanName}"`);
      console.log(`    NIBR:  "${species.nibrKoreanName}"`);
    });
  } else {
    console.log('  (없음 - 모든 국명이 일치합니다!)');
  }

  console.log('\n📊 통계 요약:');
  console.log(`  • 전체 중복 종: ${stats.totalOverlap}개`);
  console.log(`  • MBRIS 대비 중복률: ${stats.overlapPercentageOfMbris}%`);
  console.log(`  • NIBR 대비 중복률: ${stats.overlapPercentageOfNibr}%`);
  console.log(`  • 국명 일치: ${stats.koreanNameMatches}개`);
  console.log(`  • 국명 불일치: ${stats.koreanNameMismatches}개`);

  console.log(`\n💾 저장 완료: ${outputFile}`);
  console.log(`📏 파일 크기: ${Math.round(fs.statSync(outputFile).size / 1024)}KB`);

  console.log('\n🎉 분석 완료!');

} catch (error) {
  console.error('❌ 오류 발생:', error.message);
  console.error(error.stack);
  process.exit(1);
}