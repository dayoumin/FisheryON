// 아이콘 생성 스크립트
// 이미 192x192와 512x512가 있으므로 추가 크기만 생성
// 실행: node scripts/generate-icons.js

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const sizes = [72, 96, 128, 144, 152, 384];
const inputFile = path.join(__dirname, '../public/icon-512x512.png');

async function generateIcons() {
  console.log('아이콘 생성 시작...');

  for (const size of sizes) {
    const outputFile = path.join(__dirname, `../public/icon-${size}x${size}.png`);

    try {
      await sharp(inputFile)
        .resize(size, size)
        .toFile(outputFile);
      console.log(`✓ icon-${size}x${size}.png 생성 완료`);
    } catch (error) {
      console.error(`✗ icon-${size}x${size}.png 생성 실패:`, error.message);
    }
  }

  console.log('아이콘 생성 완료!');
}

// sharp 패키지가 없으면 설치 안내
try {
  require.resolve('sharp');
  generateIcons();
} catch (e) {
  console.log('sharp 패키지가 필요합니다.');
  console.log('설치 명령어: npm install --save-dev sharp');
  console.log('설치 후 다시 실행하세요: node scripts/generate-icons.js');
}