#!/usr/bin/env node

/**
 * Catalogue of Life TextTree에서 학명만 추출하는 스크립트
 */

const fs = require('fs');
const readline = require('readline');
const path = require('path');

async function extractSpeciesNames() {
  const inputFile = path.join(process.cwd(), 'dataset-312220.txtree');
  const outputFile = path.join(process.cwd(), 'col-species-names.txt');

  console.log('🔍 CoL TextTree에서 학명 추출 시작...');
  console.log(`입력 파일: ${inputFile}`);
  console.log(`출력 파일: ${outputFile}`);

  if (!fs.existsSync(inputFile)) {
    console.error('❌ dataset-312220.txtree 파일이 없습니다!');
    process.exit(1);
  }

  const fileStream = fs.createReadStream(inputFile);
  const writeStream = fs.createWriteStream(outputFile);

  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity // Windows 개행 처리
  });

  let totalLines = 0;
  let speciesCount = 0;
  let processedLines = 0;

  console.log('📊 진행 상황:');

  for await (const line of rl) {
    totalLines++;

    // [species] 태그가 있는 라인만 처리
    if (line.includes('[species]')) {
      // 들여쓰기 제거 후 학명 추출
      const trimmed = line.trim();

      // "[species]" 제거
      const withoutTag = trimmed.replace(' [species]', '');

      // 명명자 정보 제거 (보통 첫 번째와 두 번째 단어만 학명)
      const parts = withoutTag.split(' ');
      if (parts.length >= 2) {
        const scientificName = `${parts[0]} ${parts[1]}`;

        // 유효성 검사 (기본적인 학명 형식 확인)
        if (isValidScientificName(scientificName)) {
          writeStream.write(scientificName + '\n');
          speciesCount++;
        }
      }
    }

    // 진행 상황 표시 (10만 라인마다)
    processedLines++;
    if (processedLines % 100000 === 0) {
      console.log(`  처리된 라인: ${processedLines.toLocaleString()}, 추출된 학명: ${speciesCount.toLocaleString()}`);
    }
  }

  writeStream.end();

  console.log('\n✅ 추출 완료!');
  console.log(`📊 결과:`);
  console.log(`  - 총 처리 라인: ${totalLines.toLocaleString()}`);
  console.log(`  - 추출된 학명: ${speciesCount.toLocaleString()}`);
  console.log(`  - 출력 파일: ${outputFile}`);

  // 파일 크기 확인
  const stats = fs.statSync(outputFile);
  console.log(`  - 파일 크기: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

  return { totalLines, speciesCount, outputFile };
}

/**
 * 기본적인 학명 유효성 검사
 */
function isValidScientificName(name) {
  // 기본 검사
  if (!name || name.length < 3) return false;

  // 두 개의 단어로 구성 (속명 + 종명)
  const parts = name.split(' ');
  if (parts.length !== 2) return false;

  // 첫 글자는 대문자, 나머지는 소문자 (기본 규칙)
  const [genus, species] = parts;

  // 속명: 첫 글자 대문자
  if (genus[0] !== genus[0].toUpperCase()) return false;

  // 종명: 모두 소문자 (일반적 규칙)
  if (species !== species.toLowerCase()) return false;

  // 특수문자 제외 (기본 라틴 문자만)
  if (!/^[A-Za-z\s]+$/.test(name)) return false;

  return true;
}

/**
 * 샘플 확인 함수
 */
async function showSample(outputFile, count = 10) {
  console.log(`\n🔍 샘플 확인 (처음 ${count}개):`);

  const fileStream = fs.createReadStream(outputFile);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let lineCount = 0;
  for await (const line of rl) {
    if (lineCount >= count) break;
    console.log(`  ${lineCount + 1}. ${line}`);
    lineCount++;
  }

  rl.close();
}

// 메인 실행
if (require.main === module) {
  extractSpeciesNames()
    .then(async (result) => {
      await showSample(result.outputFile);
      console.log('\n🎯 다음 단계: Supabase에 업로드');
    })
    .catch(error => {
      console.error('❌ 오류 발생:', error);
      process.exit(1);
    });
}

module.exports = { extractSpeciesNames, isValidScientificName };