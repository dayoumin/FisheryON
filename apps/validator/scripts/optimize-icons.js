#!/usr/bin/env node
const imagemin = require('imagemin');
const imageminPngquant = require('imagemin-pngquant');
const imageminOptipng = require('imagemin-optipng');
const fs = require('fs');
const path = require('path');

async function optimizeIcons() {
  console.log('🎨 아이콘 파일 최적화 시작...');

  const publicDir = path.join(__dirname, '..', 'public');

  // PNG 파일들 최적화
  const files = await imagemin([`${publicDir}/icon*.png`], {
    destination: `${publicDir}/optimized`,
    plugins: [
      imageminPngquant({
        quality: [0.6, 0.8], // 품질 60-80%
        speed: 1 // 최고 압축
      }),
      imageminOptipng({
        optimizationLevel: 7 // 최고 최적화 레벨
      })
    ]
  });

  console.log('✅ 최적화 완료:', files.length, '개 파일');

  // 원본과 최적화된 파일 크기 비교
  for (const file of files) {
    const originalPath = file.sourcePath;
    const optimizedPath = file.destinationPath;

    const originalSize = fs.statSync(originalPath).size;
    const optimizedSize = fs.statSync(optimizedPath).size;
    const savings = ((originalSize - optimizedSize) / originalSize * 100).toFixed(1);

    console.log(`📊 ${path.basename(originalPath)}`);
    console.log(`   원본: ${(originalSize / 1024).toFixed(1)}KB`);
    console.log(`   최적화: ${(optimizedSize / 1024).toFixed(1)}KB`);
    console.log(`   절약: ${savings}%`);
    console.log('');
  }

  console.log('💡 최적화된 파일들을 원본으로 교체하려면:');
  console.log('   cp public/optimized/* public/');
}

optimizeIcons().catch(console.error);