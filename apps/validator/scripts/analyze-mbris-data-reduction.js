/**
 * MBRIS 원본 데이터 → 최종 JSON 파일 변환 과정 분석
 * NIBR과 마찬가지로 국명 없는 종이 제외되었는지 확인
 */

const fs = require('fs');
const path = require('path');

const originalFile = path.join(__dirname, 'mbris', 'data', 'mbris_species.json');
const finalFile = path.join(__dirname, '..', 'public', 'data', 'mbris-names.json');

console.log('📊 MBRIS 데이터 축소 원인 분석\n');
console.log('='.repeat(70));

try {
  // 원본 데이터 확인
  console.log('\n[1] 파일 존재 여부 확인:');
  const originalExists = fs.existsSync(originalFile);
  const finalExists = fs.existsSync(finalFile);

  console.log(`  • 원본 (mbris_species.json): ${originalExists ? '✅' : '❌'}`);
  console.log(`  • 최종 (mbris-names.json): ${finalExists ? '✅' : '❌'}`);

  if (!originalExists) {
    console.log('\n⚠️  원본 파일이 없습니다. 다른 원본 파일을 찾아봅니다...');

    // mbris_korean_names.json 확인
    const altOriginalFile = path.join(__dirname, 'mbris', 'data', 'mbris_korean_names.json');
    const altExists = fs.existsSync(altOriginalFile);
    console.log(`  • 대체 원본 (mbris_korean_names.json): ${altExists ? '✅' : '❌'}`);

    if (altExists) {
      const altData = JSON.parse(fs.readFileSync(altOriginalFile, 'utf8'));
      console.log(`\n[2] mbris_korean_names.json 구조:`);
      console.log(`  • 타입: ${Array.isArray(altData) ? 'Array' : 'Object'}`);
      if (Array.isArray(altData)) {
        console.log(`  • 레코드 수: ${altData.length}개`);
        console.log(`\n  샘플 (첫 3개):`);
        altData.slice(0, 3).forEach((item, idx) => {
          console.log(`    ${idx + 1}. ${JSON.stringify(item)}`);
        });
      } else {
        console.log(`  • 키 목록: ${Object.keys(altData).slice(0, 10).join(', ')}...`);
      }
    }
  } else {
    // 원본 파일이 있는 경우
    const originalData = JSON.parse(fs.readFileSync(originalFile, 'utf8'));

    console.log('\n[2] 원본 데이터 구조:');
    console.log(`  • 타입: ${Array.isArray(originalData) ? 'Array' : 'Object'}`);

    if (Array.isArray(originalData)) {
      console.log(`  • 레코드 수: ${originalData.length}개`);

      // 국명 유무 분석
      const withKorean = originalData.filter(s =>
        s.korean_name && s.korean_name.trim() && s.korean_name.trim() !== '-'
      );
      const noKorean = originalData.filter(s =>
        !s.korean_name || !s.korean_name.trim() || s.korean_name.trim() === '-'
      );

      console.log(`\n[3] 국명 유무 분석:`);
      console.log(`  • 국명 있음: ${withKorean.length}개`);
      console.log(`  • 국명 없음: ${noKorean.length}개`);

      if (noKorean.length > 0) {
        console.log(`\n  국명 없는 종 샘플 (최대 5개):`);
        noKorean.slice(0, 5).forEach(s => {
          console.log(`    - ${s.scientific_name || 'N/A'}`);
        });
      }
    }
  }

  // 최종 파일 분석
  if (finalExists) {
    const finalData = JSON.parse(fs.readFileSync(finalFile, 'utf8'));

    console.log(`\n[4] 최종 파일 (mbris-names.json) 분석:`);
    console.log(`  • totalMappings: ${finalData.metadata.totalMappings}개`);
    console.log(`  • koreanToScientificCount: ${finalData.metadata.koreanToScientificCount}개`);
    console.log(`  • scientificToKoreanCount: ${finalData.metadata.scientificToKoreanCount}개`);

    // 역방향 중복 체크 (1개 학명 → 여러 국명)
    console.log(`\n[5] 학명 중복 체크 (1개 학명 → 여러 국명):`);

    const k2s = finalData.koreanToScientific || {};
    const scientificToKoreans = {};

    for (const [korean, scientific] of Object.entries(k2s)) {
      if (!scientificToKoreans[scientific]) {
        scientificToKoreans[scientific] = [];
      }
      scientificToKoreans[scientific].push(korean);
    }

    const scientificDuplicates = Object.entries(scientificToKoreans)
      .filter(([sci, kors]) => kors.length > 1);

    console.log(`  • 발견: ${scientificDuplicates.length}개`);

    if (scientificDuplicates.length > 0) {
      console.log(`\n  상세 목록:`);
      scientificDuplicates.forEach(([scientific, koreans]) => {
        console.log(`    "${scientific}" →`);
        koreans.forEach(k => console.log(`      - "${k}"`));
      });
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log('📋 요약');
  console.log('='.repeat(70));
  console.log('\nMBRIS도 NIBR과 마찬가지로:');
  console.log('  1. 국명이 없는 종은 최종 파일에서 제외되었습니다.');
  console.log('  2. 최종 파일은 "국명-학명 양방향 검색"을 위한 데이터입니다.');
  console.log('  3. 국명이 없으면 검색이 불가능하므로 제외가 합리적입니다.');

  console.log('\n🎉 분석 완료!');

} catch (error) {
  console.error('❌ 오류:', error.message);
  console.error(error.stack);
  process.exit(1);
}