/**
 * 국명 → 학명 매핑 데이터 추출 스크립트
 * NIBR 데이터에서 korean_name과 scientific_name만 추출하여 경량화된 JSON 생성
 */

const fs = require('fs');
const path = require('path');

// 입력 파일 경로
const inputFile = path.join(__dirname, 'nibr', 'data', 'nibr_species.json');
const outputFile = path.join(__dirname, '..', 'app', 'data', 'korean-names.json');

// 출력 디렉토리 생성
const outputDir = path.dirname(outputFile);
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

try {
  console.log('🔄 NIBR 데이터 읽는 중...');
  const rawData = fs.readFileSync(inputFile, 'utf8');
  const speciesData = JSON.parse(rawData);

  console.log(`📊 전체 ${speciesData.length}개 종 데이터 발견`);

  // 국명 → 학명 매핑 생성
  const koreanMapping = {};
  let validCount = 0;
  let duplicateCount = 0;

  for (const species of speciesData) {
    const koreanName = species.korean_name?.trim();
    const scientificName = species.scientific_name?.trim();

    // 유효한 데이터만 처리
    if (koreanName && scientificName && koreanName !== '-' && scientificName !== '-') {
      if (koreanMapping[koreanName]) {
        // 중복 국명 처리 (첫 번째 것 유지)
        duplicateCount++;
        console.log(`⚠️  중복 국명: "${koreanName}" → "${koreanMapping[koreanName]}" vs "${scientificName}"`);
      } else {
        koreanMapping[koreanName] = scientificName;
        validCount++;
      }
    }
  }

  console.log(`✅ 유효한 매핑 ${validCount}개 생성`);
  console.log(`⚠️  중복 제거 ${duplicateCount}개`);

  // JSON 파일로 저장
  const output = {
    metadata: {
      source: 'NIBR 국가생물종목록',
      createdAt: new Date().toISOString(),
      totalMappings: validCount,
      duplicatesRemoved: duplicateCount
    },
    mappings: koreanMapping
  };

  fs.writeFileSync(outputFile, JSON.stringify(output, null, 2), 'utf8');

  console.log(`💾 저장 완료: ${outputFile}`);
  console.log(`📏 파일 크기: ${Math.round(fs.statSync(outputFile).size / 1024)}KB`);

  // 샘플 출력
  console.log('\n📋 매핑 샘플:');
  const sampleKeys = Object.keys(koreanMapping).slice(0, 5);
  sampleKeys.forEach(korean => {
    console.log(`  "${korean}" → "${koreanMapping[korean]}"`);
  });

  console.log('\n🎉 국명-학명 매핑 데이터 추출 완료!');

} catch (error) {
  console.error('❌ 오류 발생:', error.message);
  process.exit(1);
}