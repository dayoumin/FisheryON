const fs = require('fs');
const path = require('path');

console.log('📏 간단한 최적화: 중복 파일 제거 및 정리');

const publicDir = path.join(__dirname, '..', 'public');

// 현재 파일 크기들 확인
const files = [
  'favicon.ico',
  'icon.ico',
  'icon.png',
  'icon-128x128.png',
  'icon-192x192.png'
];

console.log('\n📊 현재 파일 크기:');
files.forEach(file => {
  const filePath = path.join(publicDir, file);
  if (fs.existsSync(filePath)) {
    const size = fs.statSync(filePath).size;
    console.log(`${file}: ${(size / 1024).toFixed(1)}KB`);
  }
});

console.log('\n💡 최적화 제안:');
console.log('1. 중복 파일 제거 (icon.ico ≈ favicon.ico)');
console.log('2. 필요한 사이즈만 유지 (16x16, 32x32, 192x192)');
console.log('3. 온라인 압축 도구 사용 추천:');
console.log('   - https://tinypng.com');
console.log('   - https://compresspng.com');
console.log('   - https://www.icoconverter.com');

// 중복 파일 정리 제안
const duplicates = ['icon.ico', 'icon.png']; // favicon.ico와 중복
console.log('\n🗑️ 삭제 가능한 중복 파일:');
duplicates.forEach(file => {
  const filePath = path.join(publicDir, file);
  if (fs.existsSync(filePath)) {
    const size = fs.statSync(filePath).size;
    console.log(`${file} (${(size / 1024).toFixed(1)}KB) - favicon.ico와 동일`);
  }
});