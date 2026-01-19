/**
 * CoL 데이터 다운로드 스크립트
 * Catalogue of Life API를 통해 전체 학명 데이터를 다운로드하여
 * col-species-names.txt 파일 생성
 */

const fs = require('fs');
const path = require('path');

// Node.js fetch 폴리필
let fetch;
if (typeof globalThis.fetch === 'undefined') {
  try {
    fetch = require('node-fetch');
  } catch (err) {
    console.error('❌ node-fetch 필요: npm install node-fetch');
    process.exit(1);
  }
} else {
  fetch = globalThis.fetch;
}

console.log('🔄 CoL 전체 학명 데이터 다운로드 시작\n');

const outputFile = path.join(__dirname, '..', 'col-species-names.txt');

// CoL API에서 학명 데이터 페이지별로 다운로드
async function downloadColSpecies() {
  const allSpecies = new Set(); // 중복 제거
  let offset = 0;
  const limit = 10000; // 페이지당 1만개
  let totalFetched = 0;

  try {
    while (true) {
      console.log(`📡 페이지 다운로드 중... (offset: ${offset}, 현재까지: ${totalFetched.toLocaleString()}개)`);

      const response = await fetch(
        `https://api.catalogueoflife.org/dataset/3LR/nameusage/search?limit=${limit}&offset=${offset}&status=accepted&type=SPECIES`,
        {
          headers: {
            'User-Agent': 'Species-Checker-Data-Download/1.0'
          }
        }
      );

      if (!response.ok) {
        throw new Error(`CoL API 오류: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.result || data.result.length === 0) {
        console.log('📋 더 이상 데이터가 없습니다. 다운로드 완료.');
        break;
      }

      // 학명 추출 및 저장
      data.result.forEach(species => {
        if (species.name && species.name.scientificName) {
          const scientificName = species.name.scientificName.trim();
          // 속명 + 종명 형태만 수집
          const parts = scientificName.split(' ');
          if (parts.length >= 2 &&
              /^[A-Z][a-z]+$/.test(parts[0]) &&
              /^[a-z]+$/.test(parts[1])) {
            allSpecies.add(`${parts[0]} ${parts[1]}`);
          }
        }
      });

      totalFetched += data.result.length;

      // 다음 페이지로
      offset += limit;

      // API 부하 방지를 위한 딜레이
      await new Promise(resolve => setTimeout(resolve, 100));

      // 제한적 다운로드 (테스트용 - 실제로는 제거)
      if (totalFetched >= 100000) {
        console.log('⚠️ 테스트 모드: 10만개까지만 다운로드');
        break;
      }
    }

    // 파일로 저장
    console.log(`\n💾 ${allSpecies.size.toLocaleString()}개 고유 학명을 파일로 저장 중...`);

    const speciesArray = Array.from(allSpecies).sort();
    const fileContent = speciesArray.join('\n') + '\n';

    fs.writeFileSync(outputFile, fileContent, 'utf8');

    const fileSizeMB = (fs.statSync(outputFile).size / 1024 / 1024).toFixed(1);

    console.log(`✅ CoL 데이터 다운로드 완료!`);
    console.log(`📁 파일: ${outputFile}`);
    console.log(`📊 학명 수: ${allSpecies.size.toLocaleString()}개`);
    console.log(`💾 파일 크기: ${fileSizeMB}MB`);

    return allSpecies.size;

  } catch (error) {
    console.error('❌ CoL 데이터 다운로드 실패:', error.message);
    throw error;
  }
}

// 기존 파일 확인
if (fs.existsSync(outputFile)) {
  console.log('⚠️ 기존 col-species-names.txt 파일이 존재합니다.');
  console.log('덮어쓰려면 --force 플래그를 사용하세요: node download-col-data.js --force');

  if (!process.argv.includes('--force')) {
    process.exit(0);
  }

  console.log('🔄 기존 파일을 덮어씁니다...');
}

// 다운로드 실행
downloadColSpecies()
  .then((count) => {
    console.log(`\n🎉 다운로드 완료: ${count.toLocaleString()}개 학명`);
    console.log('💡 이제 다음 명령어로 오타 인덱스를 생성할 수 있습니다:');
    console.log('   node scripts/generate-col-typo-index.js');
  })
  .catch((error) => {
    console.error('\n💥 다운로드 실패:', error.message);
    process.exit(1);
  });