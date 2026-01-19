/**
 * 양방향 매핑 JSON 생성 스크립트
 * korean-names.json → korean-names-bidirectional.json
 *
 * 실행: node scripts/generate-bidirectional-mapping.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INPUT_FILE = path.join(__dirname, '..', 'public', 'data', 'korean-names.json');
const BACKUP_FILE = path.join(__dirname, '..', 'public', 'data', 'korean-names.backup.json');
const OUTPUT_FILE = path.join(__dirname, '..', 'public', 'data', 'korean-names.json');

console.log('🚀 양방향 매핑 JSON 생성 시작...\n');

// 백업 생성 (원본 보존)
if (fs.existsSync(INPUT_FILE)) {
  fs.copyFileSync(INPUT_FILE, BACKUP_FILE);
  console.log('📦 백업 생성 완료');
  console.log(`   백업 파일: ${BACKUP_FILE}\n`);
}

// 기존 파일 읽기
const rawData = fs.readFileSync(INPUT_FILE, 'utf-8');
const data = JSON.parse(rawData);

console.log('📖 기존 데이터 로드 완료');
console.log(`   총 매핑: ${data.metadata.totalMappings}개`);
console.log(`   원본 크기: ${(rawData.length / 1024).toFixed(2)} KB\n`);

// 양방향 매핑 생성
const koreanToScientific = data.mappings;
const scientificToKorean = {};

for (const [korean, scientific] of Object.entries(koreanToScientific)) {
  // 학명 → 국명 매핑 추가
  if (!scientificToKorean[scientific]) {
    scientificToKorean[scientific] = korean;
  } else {
    // 중복 학명이 있는 경우 (여러 국명이 같은 학명)
    // 첫 번째 것만 유지 (또는 배열로 저장 가능)
    console.log(`⚠️  중복 학명 발견: ${scientific} (${scientificToKorean[scientific]}, ${korean})`);
  }
}

console.log('✅ 역방향 매핑 생성 완료');
console.log(`   학명 → 국명: ${Object.keys(scientificToKorean).length}개\n`);

// 새로운 구조 생성
const bidirectionalData = {
  metadata: {
    ...data.metadata,
    generatedAt: new Date().toISOString(),
    bidirectional: true,
    koreanToScientificCount: Object.keys(koreanToScientific).length,
    scientificToKoreanCount: Object.keys(scientificToKorean).length
  },
  koreanToScientific,
  scientificToKorean
};

// 파일 저장
const output = JSON.stringify(bidirectionalData, null, 2);
fs.writeFileSync(OUTPUT_FILE, output, 'utf-8');

console.log('💾 파일 저장 완료');
console.log(`   출력 파일: ${OUTPUT_FILE}`);
console.log(`   새 크기: ${(output.length / 1024).toFixed(2)} KB`);
console.log(`   증가율: ${((output.length / rawData.length - 1) * 100).toFixed(1)}%\n`);

// 검증
console.log('🔍 검증...');
const testCases = [
  { korean: '넙치', expectedScientific: 'Paralichthys olivaceus' },
  { korean: '고라니', expectedScientific: 'Hydropotes inermis' },
  { korean: '참새', expectedScientific: 'Passer montanus' }
];

let allPassed = true;

for (const { korean, expectedScientific } of testCases) {
  const scientific = bidirectionalData.koreanToScientific[korean];
  const reversedKorean = bidirectionalData.scientificToKorean[scientific];

  if (scientific === expectedScientific && reversedKorean === korean) {
    console.log(`   ✅ ${korean} ↔ ${scientific}`);
  } else {
    console.log(`   ❌ ${korean}: 예상 ${expectedScientific}, 실제 ${scientific}`);
    allPassed = false;
  }
}

console.log('');

if (allPassed) {
  console.log('✨ 완료! 양방향 매핑 JSON 생성 성공!');
  console.log('');
  console.log('📊 요약:');
  console.log(`   국명 → 학명: ${bidirectionalData.metadata.koreanToScientificCount}개`);
  console.log(`   학명 → 국명: ${bidirectionalData.metadata.scientificToKoreanCount}개`);
  console.log(`   파일 크기: ${(output.length / 1024 / 1024).toFixed(2)} MB`);
} else {
  console.log('❌ 검증 실패! 데이터를 확인하세요.');
  process.exit(1);
}
