const sharp = require('sharp');

async function removeBlackBackground(inputPath, outputPath) {
  try {
    // 이미지 로드
    const image = sharp(inputPath);
    const metadata = await image.metadata();
    
    console.log(`처리 중: ${inputPath} (${metadata.width}x${metadata.height})`);
    
    // 검은색을 투명하게 변환 (threshold 사용)
    await image
      .removeAlpha() // 기존 알파 채널 제거
      .negate({ alpha: false }) // 색상 반전 (검은색 -> 흰색)
      .threshold(240) // 흰색에 가까운 부분만 선택
      .negate({ alpha: false }) // 다시 반전 (원래 색상 복원)
      .png({
        compressionLevel: 9,
        palette: true
      })
      .toFile(outputPath + '.temp.png');
    
    // 실제로 검은색 배경을 투명하게 (더 정교한 방법)
    await sharp(inputPath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
      .then(({ data, info }) => {
        // RGBA 픽셀 데이터 처리
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          
          // 검은색 또는 거의 검은색 (임계값 30)
          if (r < 30 && g < 30 && b < 30) {
            data[i + 3] = 0; // 알파값을 0으로 (투명)
          }
        }
        
        return sharp(data, {
          raw: {
            width: info.width,
            height: info.height,
            channels: 4
          }
        })
        .png()
        .toFile(outputPath);
      });
    
    console.log(`✅ 저장 완료: ${outputPath}`);
  } catch (error) {
    console.error(`❌ 오류 (${inputPath}):`, error.message);
  }
}

async function main() {
  console.log('🎨 검은 배경 제거 중...\n');
  
  // PNG 파일들 처리
  await removeBlackBackground('public/icon-192x192.png', 'public/icon-192x192.png.new');
  await removeBlackBackground('public/icon-128x128.png', 'public/icon-128x128.png.new');
  
  // 임시 파일 삭제
  const fs = require('fs');
  try {
    fs.unlinkSync('public/icon-192x192.png.new.temp.png');
    fs.unlinkSync('public/icon-128x128.png.new.temp.png');
  } catch (e) {}
  
  // 원본 백업 및 교체
  fs.renameSync('public/icon-192x192.png', 'public/icon-192x192.png.bak');
  fs.renameSync('public/icon-128x128.png', 'public/icon-128x128.png.bak');
  fs.renameSync('public/icon-192x192.png.new', 'public/icon-192x192.png');
  fs.renameSync('public/icon-128x128.png.new', 'public/icon-128x128.png');
  
  // favicon.ico 생성 (32x32 + 16x16 멀티 아이콘)
  console.log('\n📦 favicon.ico 생성 중...');
  await sharp('public/icon-192x192.png')
    .resize(32, 32)
    .toFile('public/favicon-32x32.png');
  
  await sharp('public/icon-192x192.png')
    .resize(16, 16)
    .toFile('public/favicon-16x16.png');
  
  console.log('✅ favicon PNG 파일 생성 완료');
  console.log('\n⚠️  ICO 변환은 온라인 도구 사용 권장:');
  console.log('   https://convertio.co/png-ico/');
  console.log('   또는 ImageMagick 사용: convert favicon-*.png favicon.ico');
  
  console.log('\n✨ 모든 작업 완료!');
  console.log('   백업: *.png.bak');
}

main().catch(console.error);
