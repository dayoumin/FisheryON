#!/usr/bin/env node

/**
 * CoL TextTree 포맷 다운로드 및 학명 추출 스크립트
 *
 * 목적:
 * - Catalogue of Life TextTree 포맷 다운로드 (50MB, DwC-A 대비 800배 작음)
 * - 들여쓰기 구조에서 학명 추출
 * - 오타 검출용 순수 학명 목록 생성
 *
 * 장점:
 * - 압축 크기: 40GB → 50MB (800배 감소)
 * - 압축 해제: 200GB → 375MB (533배 감소)
 * - GitHub Actions에서 실행 가능 (디스크 공간 충분)
 *
 * 사용법:
 *   node scripts/download-col-texttree.js [--force]
 *
 * 출력:
 * - col-species-names.txt: 순수 학명 목록 (이항명만, 1줄 1학명)
 *
 * 참고:
 * - API: https://api.checklistbank.org/dataset/312220/export.zip?format=TextTree
 * - 포맷: 들여쓰기 기반 계층 구조
 * - 학명 패턴: "  Genus species Author, Year [species]"
 */

const fs = require('fs');
const https = require('https');
const { spawn } = require('child_process');
const readline = require('readline');

// === 설정 ===
const COL_API_URL = 'https://api.checklistbank.org/dataset/312220/export.zip?format=TextTree';
const TEMP_ZIP_FILE = 'col-texttree.zip';
const OUTPUT_FILE = 'col-species-names.txt';

// 명령행 옵션
const FORCE_DOWNLOAD = process.argv.includes('--force');

/**
 * HTTP GET 요청 (리다이렉트 처리)
 */
function downloadFile(url, outputPath) {
  return new Promise((resolve, reject) => {
    console.log(`다운로드 중: ${url}`);

    const file = fs.createWriteStream(outputPath);
    let downloadedBytes = 0;

    const request = https.get(url, (response) => {
      // 리다이렉트 처리
      if (response.statusCode === 302 || response.statusCode === 301) {
        const redirectUrl = response.headers.location;
        console.log(`리다이렉트: ${redirectUrl}`);
        file.close();
        fs.unlinkSync(outputPath);
        return downloadFile(redirectUrl, outputPath).then(resolve).catch(reject);
      }

      if (response.statusCode !== 200) {
        reject(new Error(`HTTP ${response.statusCode}`));
        return;
      }

      const totalBytes = parseInt(response.headers['content-length'], 10);
      console.log(`파일 크기: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);

      response.on('data', (chunk) => {
        downloadedBytes += chunk.length;
        const progress = ((downloadedBytes / totalBytes) * 100).toFixed(1);
        process.stdout.write(`\r진행률: ${progress}% (${(downloadedBytes / 1024 / 1024).toFixed(2)} MB)`);
      });

      response.pipe(file);

      file.on('finish', () => {
        file.close();
        console.log('\n다운로드 완료');
        resolve();
      });
    });

    request.on('error', (err) => {
      fs.unlinkSync(outputPath);
      reject(err);
    });

    file.on('error', (err) => {
      fs.unlinkSync(outputPath);
      reject(err);
    });
  });
}

/**
 * ZIP 파일에서 TextTree 스트리밍 추출
 */
function extractTextTreeStream() {
  return new Promise((resolve, reject) => {
    console.log('ZIP 파일 압축 해제 중...');

    // unzip -p: stdout으로 출력 (디스크 절약)
    const unzip = spawn('unzip', ['-p', TEMP_ZIP_FILE, '*.txtree']);
    const output = fs.createWriteStream(OUTPUT_FILE);

    let lineCount = 0;
    let speciesCount = 0;

    const rl = readline.createInterface({
      input: unzip.stdout,
      crlfDelay: Infinity
    });

    rl.on('line', (line) => {
      lineCount++;

      // 진행 상황 표시 (10만 라인마다)
      if (lineCount % 100000 === 0) {
        process.stdout.write(`\r처리 중: ${(lineCount / 1000000).toFixed(1)}M 라인, ${(speciesCount / 1000).toFixed(0)}K 학명`);
      }

      // 학명 패턴 매칭
      // 예: "              Archaeoglobus fulgidus Stetter, 1988 [species]"
      //     "              Homo sapiens Linnaeus, 1758 [species]"
      const match = line.match(/^\s+([A-Z][a-z]+ [a-z]+(?:-[a-z]+)?)\s+.*\[species\]/);

      if (match) {
        const scientificName = match[1];
        output.write(scientificName + '\n');
        speciesCount++;
      }
    });

    rl.on('close', () => {
      output.end();
      console.log(`\n✅ 완료: ${lineCount.toLocaleString()} 라인 처리, ${speciesCount.toLocaleString()} 학명 추출`);
      resolve({ lineCount, speciesCount });
    });

    unzip.stderr.on('data', (data) => {
      // unzip 경고 무시
    });

    unzip.on('error', reject);
    output.on('error', reject);
  });
}

/**
 * 학명 정규화 및 중복 제거
 */
async function deduplicateSpecies() {
  console.log('\n학명 중복 제거 중...');

  const species = new Set();
  const input = fs.createReadStream(OUTPUT_FILE);

  const rl = readline.createInterface({
    input,
    crlfDelay: Infinity
  });

  for await (const line of rl) {
    const name = line.trim();
    if (name) {
      species.add(name);
    }
  }

  console.log(`중복 제거: ${species.size.toLocaleString()} 고유 학명`);

  // 알파벳 순 정렬 후 저장
  const sortedSpecies = Array.from(species).sort();
  fs.writeFileSync(OUTPUT_FILE, sortedSpecies.join('\n') + '\n');

  return sortedSpecies.length;
}

/**
 * 메인 실행
 */
async function main() {
  console.log('=== CoL TextTree 다운로드 시작 ===\n');

  try {
    // Step 1: 다운로드
    if (FORCE_DOWNLOAD || !fs.existsSync(TEMP_ZIP_FILE)) {
      await downloadFile(COL_API_URL, TEMP_ZIP_FILE);
    } else {
      console.log(`기존 파일 사용: ${TEMP_ZIP_FILE}`);
    }

    // Step 2: 학명 추출 (스트리밍)
    const { lineCount, speciesCount } = await extractTextTreeStream();

    // Step 3: 중복 제거 및 정렬
    const uniqueCount = await deduplicateSpecies();

    // Step 4: 결과 요약
    console.log('\n=== 작업 완료 ===');
    console.log(`입력: ${(fs.statSync(TEMP_ZIP_FILE).size / 1024 / 1024).toFixed(2)} MB (압축)`);
    console.log(`출력: ${(fs.statSync(OUTPUT_FILE).size / 1024 / 1024).toFixed(2)} MB (텍스트)`);
    console.log(`전체 라인: ${lineCount.toLocaleString()}`);
    console.log(`추출 학명: ${speciesCount.toLocaleString()}`);
    console.log(`고유 학명: ${uniqueCount.toLocaleString()}`);
    console.log(`저장 위치: ${OUTPUT_FILE}`);

    // 임시 파일 정리
    console.log('\n임시 파일 정리...');
    fs.unlinkSync(TEMP_ZIP_FILE);

    process.exit(0);

  } catch (error) {
    console.error('\n❌ 오류 발생:', error.message);
    process.exit(1);
  }
}

// 스크립트 실행
if (require.main === module) {
  main();
}

module.exports = { downloadFile, extractTextTreeStream, deduplicateSpecies };