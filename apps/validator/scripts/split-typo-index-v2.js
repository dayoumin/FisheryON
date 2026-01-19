/**
 * v2 인덱스를 알파벳별로 분할 (Lazy Loading용)
 *
 * 목표:
 * - 초기 로딩: 46MB → 1KB (manifest.json)
 * - 첫 검색 시: 해당 알파벳 파일만 로드 (~2MB)
 * - 이후 검색: 캐싱된 데이터 사용
 */

const fs = require('fs');
const path = require('path');

console.log('📦 v2 인덱스 알파벳별 분할 시작\n');

const inputFile = path.join(__dirname, '..', 'public', 'data', 'col-typo-index-v2.json');
const outputDir = path.join(__dirname, '..', 'public', 'data', 'typo-index');

// 출력 디렉토리 생성
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
  console.log(`✅ 디렉토리 생성: ${outputDir}\n`);
}

// 1단계: v2 인덱스 로드
console.log('📁 v2 인덱스 로딩 중...');
const startLoad = performance.now();

let v2Data;
try {
  if (!fs.existsSync(inputFile)) {
    throw new Error(`v2 인덱스 파일 없음: ${inputFile}`);
  }

  const rawData = fs.readFileSync(inputFile, 'utf8');
  v2Data = JSON.parse(rawData);

  if (!v2Data.index || typeof v2Data.index !== 'object') {
    throw new Error('잘못된 v2 인덱스 형식');
  }
} catch (error) {
  console.error('❌ v2 인덱스 로드 실패:', error.message);
  process.exit(1);
}

const loadTime = performance.now() - startLoad;
console.log(`✅ v2 인덱스 로드 완료 (${loadTime.toFixed(0)}ms)`);
console.log(`   총 키: ${Object.keys(v2Data.index).length.toLocaleString()}개`);
console.log(`   총 학명: ${v2Data.metadata.totalSpecies.toLocaleString()}개\n`);

// 2단계: 알파벳별 분류
console.log('🔨 알파벳별 분류 중...');
const startSplit = performance.now();

const alphabetBuckets = {};
const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('');

// 알파벳 버킷 초기화
alphabet.forEach(letter => {
  alphabetBuckets[letter] = {};
});

// 키를 알파벳별로 분류 (첫 글자 기준)
for (const [key, bucket] of Object.entries(v2Data.index)) {
  const firstLetter = key[0].toLowerCase();

  if (alphabetBuckets[firstLetter]) {
    alphabetBuckets[firstLetter][key] = bucket;
  } else {
    // 숫자나 특수문자는 'z'에 포함
    if (!alphabetBuckets['z']['_other']) {
      alphabetBuckets['z']['_other'] = {};
    }
    alphabetBuckets['z']['_other'][key] = bucket;
  }
}

const splitTime = performance.now() - startSplit;
console.log(`✅ 분류 완료 (${splitTime.toFixed(0)}ms)\n`);

// 3단계: 통계 수집
console.log('📊 알파벳별 통계:');
const stats = {};

alphabet.forEach(letter => {
  const keyCount = Object.keys(alphabetBuckets[letter]).length;
  let speciesCount = 0;

  for (const bucket of Object.values(alphabetBuckets[letter])) {
    if (bucket.type === 'flat') {
      speciesCount += bucket.names.length;
    } else if (bucket.type === 'nested') {
      speciesCount += bucket.count;
    }
  }

  stats[letter] = {
    keys: keyCount,
    species: speciesCount
  };

  if (keyCount > 0) {
    console.log(`   ${letter.toUpperCase()}: ${keyCount.toLocaleString()}개 키, ${speciesCount.toLocaleString()}개 학명`);
  }
});

console.log();

// 4단계: 파일 저장
console.log('💾 알파벳별 파일 저장 중...');
const startSave = performance.now();

const fileSizes = {};
let totalSavedSize = 0;

alphabet.forEach(letter => {
  const keys = Object.keys(alphabetBuckets[letter]);

  if (keys.length === 0) {
    console.log(`   ${letter.toUpperCase()}: 스킵 (데이터 없음)`);
    return;
  }

  const data = {
    letter,
    keys: keys.length,
    species: stats[letter].species,
    index: alphabetBuckets[letter]
  };

  const outputFile = path.join(outputDir, `${letter}.json`);
  fs.writeFileSync(outputFile, JSON.stringify(data, null, 0));

  const fileSize = fs.statSync(outputFile).size;
  fileSizes[letter] = fileSize;
  totalSavedSize += fileSize;

  const sizeMB = (fileSize / 1024 / 1024).toFixed(2);
  console.log(`   ${letter.toUpperCase()}: ${sizeMB}MB`);
});

const saveTime = performance.now() - startSave;
console.log(`✅ 저장 완료 (${saveTime.toFixed(0)}ms)\n`);

// 5단계: Manifest 생성
console.log('📋 Manifest 생성 중...');
const manifest = {
  version: v2Data.metadata.version || '2.0',
  algorithm: v2Data.metadata.algorithm,
  createdAt: new Date().toISOString(),
  source: v2Data.metadata.source,
  totalSpecies: v2Data.metadata.totalSpecies,
  totalKeys: Object.keys(v2Data.index).length,
  flatKeys: v2Data.metadata.flatKeys,
  nestedKeys: v2Data.metadata.nestedKeys,
  alphabet: {}
};

// 알파벳별 메타데이터 추가
alphabet.forEach(letter => {
  if (stats[letter].keys > 0) {
    manifest.alphabet[letter] = {
      keys: stats[letter].keys,
      species: stats[letter].species,
      fileSize: fileSizes[letter],
      url: `/data/typo-index/${letter}.json`
    };
  }
});

const manifestFile = path.join(outputDir, 'manifest.json');
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));

const manifestSize = fs.statSync(manifestFile).size;
console.log(`✅ Manifest 생성 완료: ${(manifestSize / 1024).toFixed(1)}KB\n`);

// 6단계: 최종 요약
console.log('📦 최종 요약:');
console.log(`   원본 파일: ${(fs.statSync(inputFile).size / 1024 / 1024).toFixed(1)}MB`);
console.log(`   분할 파일 총합: ${(totalSavedSize / 1024 / 1024).toFixed(1)}MB`);
console.log(`   Manifest: ${(manifestSize / 1024).toFixed(1)}KB`);
console.log(`   알파벳 파일 수: ${Object.keys(fileSizes).length}개\n`);

console.log('⏱️  성능:');
console.log(`   로드: ${loadTime.toFixed(0)}ms`);
console.log(`   분류: ${splitTime.toFixed(0)}ms`);
console.log(`   저장: ${saveTime.toFixed(0)}ms`);
console.log(`   총 시간: ${(performance.now() - startLoad).toFixed(0)}ms\n`);

console.log('💡 사용법:');
console.log('   1. 초기 로드: manifest.json (1KB)');
console.log('   2. 검색 시: 해당 알파벳 파일만 로드 (예: a.json ~2MB)');
console.log('   3. 이후 검색: 캐싱된 데이터 사용\n');

console.log('🎉 분할 완료!');
console.log(`📁 출력 디렉토리: ${outputDir}`);
