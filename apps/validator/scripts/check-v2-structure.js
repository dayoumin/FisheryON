const fs = require('fs');
const path = require('path');

const v2File = path.join(__dirname, '..', 'public', 'data', 'col-typo-index-v2.json');

console.log('📋 V2 인덱스 구조 분석\n');

const data = JSON.parse(fs.readFileSync(v2File, 'utf8'));

console.log('📊 메타데이터:');
console.log(`  버전: ${data.metadata.version}`);
console.log(`  알고리즘: ${data.metadata.algorithm}`);
console.log(`  Flat 키: ${data.metadata.flatKeys?.toLocaleString() || 'N/A'}`);
console.log(`  Nested 키: ${data.metadata.nestedKeys?.toLocaleString() || 'N/A'}`);
console.log(`  최악 Before: ${data.metadata.worstCaseBefore}`);
console.log(`  최악 After: ${data.metadata.worstCaseAfter}`);
console.log(`  개선율: ${data.metadata.improvement}%\n`);

// 샘플 확인
const keys = Object.keys(data.index);
console.log(`📦 샘플 버킷:`);

// Flat 버킷 샘플
const flatSample = keys.find(key => data.index[key].type === 'flat');
if (flatSample) {
  const bucket = data.index[flatSample];
  console.log(`  Flat 키 "${flatSample}":`);
  console.log(`    타입: ${bucket.type}`);
  console.log(`    학명 수: ${bucket.names.length}`);
  console.log(`    예시: ${bucket.names.slice(0, 2).join(', ')}\n`);
}

// Nested 버킷 샘플
const nestedSample = keys.find(key => data.index[key].type === 'nested');
if (nestedSample) {
  const bucket = data.index[nestedSample];
  console.log(`  Nested 키 "${nestedSample}":`);
  console.log(`    타입: ${bucket.type}`);
  console.log(`    전체 학명 수: ${bucket.count}`);
  console.log(`    2차 키 수: ${Object.keys(bucket.index).length}`);
  const firstSubKey = Object.keys(bucket.index)[0];
  console.log(`    예시 2차 키: "${firstSubKey}" (${bucket.index[firstSubKey].length}개)`);
  console.log(`    예시 학명: ${bucket.index[firstSubKey].slice(0, 2).join(', ')}\n`);
}

console.log('✅ 구조 확인 완료');
