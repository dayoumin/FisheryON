/**
 * MBRIS-NIBR 간 중복 및 불일치 상세 분석 스크립트
 * 1. 학명 기준 중복 (두 DB에 모두 존재)
 * 2. 국명 불일치 (같은 학명, 다른 국명)
 * 3. 국명 기준 중복 (같은 국명, 다른 학명)
 */

const fs = require('fs');
const path = require('path');

// 입력 파일 경로
const mbrisFile = path.join(__dirname, '..', 'public', 'data', 'mbris-names.json');
const nibrFile = path.join(__dirname, '..', 'public', 'data', 'korean-names.json');

// 출력 파일 경로
const outputDir = path.join(__dirname, 'data');
const overlapFile = path.join(outputDir, 'cross-db-overlaps.json');
const mismatchFile = path.join(outputDir, 'cross-db-korean-mismatches.json');
const koreanConflictFile = path.join(outputDir, 'cross-db-korean-conflicts.json');

// 출력 디렉토리 생성
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

console.log('📊 MBRIS-NIBR 간 중복 및 불일치 상세 분석 시작...\n');

try {
  // 데이터 로드
  console.log('🔄 데이터 로딩 중...');
  const mbrisData = JSON.parse(fs.readFileSync(mbrisFile, 'utf8'));
  const nibrData = JSON.parse(fs.readFileSync(nibrFile, 'utf8'));

  console.log(`  ✓ MBRIS: ${mbrisData.metadata.totalMappings}종`);
  console.log(`  ✓ NIBR: ${nibrData.metadata.totalMappings}종\n`);

  // ========================================
  // 1. 학명 기준 중복 분석
  // ========================================
  console.log('🔍 [1/3] 학명 기준 중복 검색 중...');

  const mbrisScientificNames = new Set(Object.keys(mbrisData.scientificToKorean || {}));
  const nibrScientificNames = new Set(Object.keys(nibrData.scientificToKorean || {}));

  const overlappingScientificNames = [...mbrisScientificNames].filter(name =>
    nibrScientificNames.has(name)
  );

  console.log(`  ✓ 중복 학명: ${overlappingScientificNames.length}개 발견\n`);

  // 상세 정보 수집
  const overlappingSpecies = overlappingScientificNames.map(scientificName => {
    const mbrisKorean = mbrisData.scientificToKorean[scientificName];
    const nibrKorean = nibrData.scientificToKorean[scientificName];

    return {
      scientificName,
      mbrisKoreanName: mbrisKorean,
      nibrKoreanName: nibrKorean,
      match: mbrisKorean === nibrKorean
    };
  }).sort((a, b) => a.scientificName.localeCompare(b.scientificName));

  const matchCount = overlappingSpecies.filter(s => s.match).length;
  const mismatchCount = overlappingSpecies.filter(s => !s.match).length;

  // 학명 중복 결과 저장
  const overlapResult = {
    metadata: {
      generatedAt: new Date().toISOString(),
      description: 'MBRIS와 NIBR에 모두 존재하는 종 (학명 기준)',
      mbrisSource: mbrisData.metadata.source,
      nibrSource: nibrData.metadata.source
    },
    statistics: {
      totalOverlap: overlappingScientificNames.length,
      mbrisTotal: mbrisData.metadata.totalMappings,
      nibrTotal: nibrData.metadata.totalMappings,
      overlapPercentageOfMbris: ((overlappingScientificNames.length / mbrisData.metadata.totalMappings) * 100).toFixed(2),
      overlapPercentageOfNibr: ((overlappingScientificNames.length / nibrData.metadata.totalMappings) * 100).toFixed(2),
      koreanNameMatches: matchCount,
      koreanNameMismatches: mismatchCount
    },
    overlappingSpecies
  };

  fs.writeFileSync(overlapFile, JSON.stringify(overlapResult, null, 2), 'utf8');
  console.log(`  💾 저장: ${overlapFile}`);
  console.log(`     - 국명 일치: ${matchCount}개`);
  console.log(`     - 국명 불일치: ${mismatchCount}개\n`);

  // ========================================
  // 2. 국명 불일치 상세 분석
  // ========================================
  console.log('🔍 [2/3] 국명 불일치 상세 분석 중...');

  const mismatches = overlappingSpecies.filter(s => !s.match);

  // 불일치 유형 분류
  const mismatchAnalysis = mismatches.map(item => {
    const mbris = item.mbrisKoreanName;
    const nibr = item.nibrKoreanName;

    // 유사도 분석
    const similarity = calculateSimilarity(mbris, nibr);

    // 불일치 유형 분류
    let type = 'different';
    if (similarity > 0.8) {
      type = 'minor_difference'; // 사소한 차이 (오타 가능성)
    } else if (mbris.includes(nibr) || nibr.includes(mbris)) {
      type = 'substring'; // 부분 문자열 관계
    }

    return {
      scientificName: item.scientificName,
      mbrisKoreanName: mbris,
      nibrKoreanName: nibr,
      similarity: similarity.toFixed(3),
      type,
      lengthDiff: Math.abs(mbris.length - nibr.length)
    };
  }).sort((a, b) => b.similarity - a.similarity);

  const mismatchResult = {
    metadata: {
      generatedAt: new Date().toISOString(),
      description: '동일 학명에 대한 MBRIS-NIBR 국명 불일치 상세 분석'
    },
    statistics: {
      totalMismatches: mismatches.length,
      byType: {
        minor_difference: mismatchAnalysis.filter(m => m.type === 'minor_difference').length,
        substring: mismatchAnalysis.filter(m => m.type === 'substring').length,
        different: mismatchAnalysis.filter(m => m.type === 'different').length
      }
    },
    mismatches: mismatchAnalysis
  };

  fs.writeFileSync(mismatchFile, JSON.stringify(mismatchResult, null, 2), 'utf8');
  console.log(`  💾 저장: ${mismatchFile}`);
  console.log(`     - 사소한 차이 (유사도 >0.8): ${mismatchResult.statistics.byType.minor_difference}개`);
  console.log(`     - 부분 문자열 관계: ${mismatchResult.statistics.byType.substring}개`);
  console.log(`     - 완전히 다른 이름: ${mismatchResult.statistics.byType.different}개\n`);

  // ========================================
  // 3. 국명 기준 충돌 분석 (같은 국명, 다른 학명)
  // ========================================
  console.log('🔍 [3/3] 국명 기준 충돌 검색 중...');

  const mbrisKoreanToScientific = mbrisData.koreanToScientific || {};
  const nibrKoreanToScientific = nibrData.koreanToScientific || {};

  const mbrisKoreanNames = new Set(Object.keys(mbrisKoreanToScientific));
  const nibrKoreanNames = new Set(Object.keys(nibrKoreanToScientific));

  const overlappingKoreanNames = [...mbrisKoreanNames].filter(name =>
    nibrKoreanNames.has(name)
  );

  const koreanConflicts = overlappingKoreanNames
    .map(koreanName => {
      const mbrisScientific = mbrisKoreanToScientific[koreanName];
      const nibrScientific = nibrKoreanToScientific[koreanName];

      return {
        koreanName,
        mbrisScientificName: mbrisScientific,
        nibrScientificName: nibrScientific,
        match: mbrisScientific === nibrScientific
      };
    })
    .filter(item => !item.match) // 불일치만 추출
    .sort((a, b) => a.koreanName.localeCompare(b.koreanName));

  const koreanConflictResult = {
    metadata: {
      generatedAt: new Date().toISOString(),
      description: '동일 국명에 대한 MBRIS-NIBR 학명 충돌 분석 (같은 국명이 서로 다른 학명에 매핑)'
    },
    statistics: {
      totalOverlappingKoreanNames: overlappingKoreanNames.length,
      conflicts: koreanConflicts.length,
      matchingKoreanNames: overlappingKoreanNames.length - koreanConflicts.length
    },
    conflicts: koreanConflicts
  };

  fs.writeFileSync(koreanConflictFile, JSON.stringify(koreanConflictResult, null, 2), 'utf8');
  console.log(`  💾 저장: ${koreanConflictFile}`);
  console.log(`     - 중복 국명: ${overlappingKoreanNames.length}개`);
  console.log(`     - 학명 일치: ${koreanConflictResult.statistics.matchingKoreanNames}개`);
  console.log(`     - 학명 충돌: ${koreanConflicts.length}개\n`);

  // ========================================
  // 최종 요약
  // ========================================
  console.log('='.repeat(70));
  console.log('📊 최종 요약');
  console.log('='.repeat(70));

  console.log(`\n[1] 학명 기준 중복:`);
  console.log(`    • 총 중복 학명: ${overlappingScientificNames.length}개`);
  console.log(`    • MBRIS 대비: ${overlapResult.statistics.overlapPercentageOfMbris}%`);
  console.log(`    • NIBR 대비: ${overlapResult.statistics.overlapPercentageOfNibr}%`);
  console.log(`    • 국명 일치: ${matchCount}개`);
  console.log(`    • 국명 불일치: ${mismatchCount}개`);

  console.log(`\n[2] 국명 불일치 유형:`);
  console.log(`    • 사소한 차이: ${mismatchResult.statistics.byType.minor_difference}개`);
  console.log(`    • 부분 문자열: ${mismatchResult.statistics.byType.substring}개`);
  console.log(`    • 완전히 다름: ${mismatchResult.statistics.byType.different}개`);

  console.log(`\n[3] 국명 기준 충돌:`);
  console.log(`    • 중복 국명: ${overlappingKoreanNames.length}개`);
  console.log(`    • 학명 충돌: ${koreanConflicts.length}개`);

  console.log('\n🎉 분석 완료!\n');

  // 샘플 출력
  if (koreanConflicts.length > 0) {
    console.log('⚠️  국명-학명 충돌 샘플 (처음 5개):');
    koreanConflicts.slice(0, 5).forEach(item => {
      console.log(`  "${item.koreanName}"`);
      console.log(`    MBRIS: ${item.mbrisScientificName}`);
      console.log(`    NIBR:  ${item.nibrScientificName}`);
    });
  }

} catch (error) {
  console.error('❌ 오류 발생:', error.message);
  console.error(error.stack);
  process.exit(1);
}

/**
 * 간단한 문자열 유사도 계산 (Levenshtein 거리 기반)
 */
function calculateSimilarity(str1, str2) {
  const len1 = str1.length;
  const len2 = str2.length;
  const maxLen = Math.max(len1, len2);

  if (maxLen === 0) return 1.0;

  const distance = levenshteinDistance(str1, str2);
  return 1 - (distance / maxLen);
}

/**
 * Levenshtein 거리 계산
 */
function levenshteinDistance(str1, str2) {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix = [];

  if (len1 === 0) return len2;
  if (len2 === 0) return len1;

  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // 삭제
        matrix[i][j - 1] + 1,      // 삽입
        matrix[i - 1][j - 1] + cost // 치환
      );
    }
  }

  return matrix[len1][len2];
}