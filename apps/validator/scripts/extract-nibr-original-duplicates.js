/**
 * NIBR 원본 데이터에서 제거된 중복 58개 추출 스크립트
 * scripts/nibr/data/nibr_species.json에서 동일 국명이 여러 학명에 매핑된 경우 찾기
 */

const fs = require('fs');
const path = require('path');

// 입력/출력 파일 경로
const originalFile = path.join(__dirname, 'nibr', 'data', 'nibr_species.json');
const outputFile = path.join(__dirname, 'data', 'nibr-original-duplicates.json');

// 출력 디렉토리 생성
const outputDir = path.dirname(outputFile);
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

console.log('📊 NIBR 원본 데이터 중복 분석 시작...\n');

try {
  console.log('🔄 NIBR 원본 데이터 로딩 중...');
  const rawData = fs.readFileSync(originalFile, 'utf8');
  const speciesData = JSON.parse(rawData);

  console.log(`  ✓ 총 ${speciesData.length}개 레코드 발견\n`);

  // 국명별로 그룹화
  console.log('🔍 국명별 그룹화 중...');
  const koreanGroups = {};

  for (const species of speciesData) {
    const koreanName = species.korean_name?.trim();
    const scientificName = species.scientific_name?.trim();

    // 유효한 데이터만 처리
    if (koreanName && scientificName && koreanName !== '-' && scientificName !== '-') {
      if (!koreanGroups[koreanName]) {
        koreanGroups[koreanName] = [];
      }

      koreanGroups[koreanName].push({
        scientificName: scientificName,
        class: species.class || null,
        order: species.order || null,
        family: species.family || null,
        genus: species.genus || null,
        species: species.species || null
      });
    }
  }

  // 중복 국명 찾기 (2개 이상의 학명에 매핑)
  console.log('🔍 중복 국명 검색 중...');
  const duplicates = {};

  for (const [koreanName, scientificNames] of Object.entries(koreanGroups)) {
    if (scientificNames.length > 1) {
      duplicates[koreanName] = scientificNames.sort((a, b) =>
        a.scientificName.localeCompare(b.scientificName)
      );
    }
  }

  const duplicateCount = Object.keys(duplicates).length;
  const totalDuplicateEntries = Object.values(duplicates).reduce((sum, arr) => sum + arr.length, 0);
  const removedCount = totalDuplicateEntries - duplicateCount; // 유지된 1개를 제외한 나머지

  console.log(`  ✓ 중복 국명: ${duplicateCount}개`);
  console.log(`  ✓ 총 중복 항목: ${totalDuplicateEntries}개`);
  console.log(`  ✓ 제거된 항목: ${removedCount}개\n`);

  // 중복 유형 분류
  console.log('📋 중복 유형 분류 중...');

  const duplicatesByType = {
    subspecies: [],        // 아종 관계
    crossTaxonomy: [],     // 분류군 간 중복
    placeholder: [],       // "[국명없음]", "국명미정" 등
    sameGenus: [],        // 같은 속, 다른 종
    other: []             // 기타
  };

  for (const [koreanName, entries] of Object.entries(duplicates)) {
    // 플레이스홀더 체크
    if (koreanName === '[국명없음]' || koreanName === '국명미정') {
      duplicatesByType.placeholder.push({ koreanName, entries });
      continue;
    }

    // 분류군 간 중복 체크 (서로 다른 class)
    const classes = [...new Set(entries.map(e => e.class).filter(c => c))];
    if (classes.length > 1) {
      duplicatesByType.crossTaxonomy.push({ koreanName, entries, classes });
      continue;
    }

    // 아종 관계 체크 (한 학명이 다른 학명의 prefix)
    const scientificNames = entries.map(e => e.scientificName);
    let isSubspecies = false;

    for (let i = 0; i < scientificNames.length; i++) {
      for (let j = 0; j < scientificNames.length; j++) {
        if (i !== j && scientificNames[j].startsWith(scientificNames[i] + ' ')) {
          isSubspecies = true;
          break;
        }
      }
      if (isSubspecies) break;
    }

    if (isSubspecies) {
      duplicatesByType.subspecies.push({ koreanName, entries });
      continue;
    }

    // 같은 속 체크
    const genera = [...new Set(entries.map(e => e.genus).filter(g => g))];
    if (genera.length === 1 && genera[0]) {
      duplicatesByType.sameGenus.push({ koreanName, entries, genus: genera[0] });
      continue;
    }

    // 기타
    duplicatesByType.other.push({ koreanName, entries });
  }

  console.log(`  ✓ 아종 관계: ${duplicatesByType.subspecies.length}개`);
  console.log(`  ✓ 분류군 간 중복: ${duplicatesByType.crossTaxonomy.length}개`);
  console.log(`  ✓ 플레이스홀더: ${duplicatesByType.placeholder.length}개`);
  console.log(`  ✓ 같은 속: ${duplicatesByType.sameGenus.length}개`);
  console.log(`  ✓ 기타: ${duplicatesByType.other.length}개\n`);

  // 결과 저장
  const result = {
    metadata: {
      generatedAt: new Date().toISOString(),
      description: 'NIBR 원본 데이터에서 발견된 중복 국명 분석',
      sourceFile: 'scripts/nibr/data/nibr_species.json',
      totalRecords: speciesData.length,
      uniqueKoreanNames: Object.keys(koreanGroups).length
    },
    statistics: {
      duplicateKoreanNames: duplicateCount,
      totalDuplicateEntries: totalDuplicateEntries,
      removedEntries: removedCount,
      byType: {
        subspecies: duplicatesByType.subspecies.length,
        crossTaxonomy: duplicatesByType.crossTaxonomy.length,
        placeholder: duplicatesByType.placeholder.length,
        sameGenus: duplicatesByType.sameGenus.length,
        other: duplicatesByType.other.length
      }
    },
    duplicatesByType,
    allDuplicates: duplicates
  };

  fs.writeFileSync(outputFile, JSON.stringify(result, null, 2), 'utf8');

  console.log(`💾 저장 완료: ${outputFile}`);
  console.log(`📏 파일 크기: ${Math.round(fs.statSync(outputFile).size / 1024)}KB\n`);

  // 샘플 출력
  console.log('='.repeat(70));
  console.log('📋 샘플 출력');
  console.log('='.repeat(70));

  // 아종 관계 샘플
  if (duplicatesByType.subspecies.length > 0) {
    console.log('\n[아종 관계] 샘플 (최대 3개):');
    duplicatesByType.subspecies.slice(0, 3).forEach(item => {
      console.log(`  "${item.koreanName}":`);
      item.entries.forEach(e => console.log(`    - ${e.scientificName}`));
    });
  }

  // 분류군 간 중복 샘플
  if (duplicatesByType.crossTaxonomy.length > 0) {
    console.log('\n[분류군 간 중복] 샘플 (최대 3개):');
    duplicatesByType.crossTaxonomy.slice(0, 3).forEach(item => {
      console.log(`  "${item.koreanName}" (분류군: ${item.classes.join(', ')}):`);
      item.entries.forEach(e => console.log(`    - ${e.scientificName} (${e.class})`));
    });
  }

  // 플레이스홀더 샘플
  if (duplicatesByType.placeholder.length > 0) {
    console.log('\n[플레이스홀더] 샘플:');
    duplicatesByType.placeholder.forEach(item => {
      console.log(`  "${item.koreanName}": ${item.entries.length}개 학명`);
      item.entries.slice(0, 3).forEach(e => console.log(`    - ${e.scientificName}`));
      if (item.entries.length > 3) {
        console.log(`    ... 외 ${item.entries.length - 3}개`);
      }
    });
  }

  console.log('\n🎉 분석 완료!');

} catch (error) {
  console.error('❌ 오류 발생:', error.message);
  console.error(error.stack);
  process.exit(1);
}