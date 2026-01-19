/**
 * CoL 오타 검증 인덱스 생성기 v2
 * 개선: 고충돌 키 2차 해싱 지원
 */

const fs = require('fs');
const path = require('path');

console.log('🔨 CoL 학명 오타 검증 인덱스 생성 v2 (2차 해싱)\n');

// 설정
const SECONDARY_HASH_THRESHOLD = 100; // 100개 이상이면 2차 해싱
const SECONDARY_KEY_LENGTH = 5;       // 2차 키는 앞 5글자

// CoL 데이터 파일 경로
const colFile = path.join(__dirname, '..', 'col-species-names.txt');
const outputFile = path.join(__dirname, '..', 'public', 'data', 'col-typo-index.json');

if (!fs.existsSync(colFile)) {
  console.error('❌ col-species-names.txt 파일을 찾을 수 없습니다.');
  console.error('💡 먼저 node scripts/download-col-data.js를 실행하세요.');
  process.exit(1);
}

console.log('📁 CoL 데이터 로딩 중...');
const startLoad = Date.now();

const rawData = fs.readFileSync(colFile, 'utf8');
const allLines = rawData.split('\n').filter(line => line.trim());

console.log(`✅ 총 ${allLines.length.toLocaleString()}개 라인 로드 완료 (${Date.now() - startLoad}ms)`);

// 유효한 학명만 필터링 (속명 + 종명 형태)
console.log('🔍 유효한 학명 필터링 중...');
const validSpecies = allLines.filter(line => {
  const parts = line.trim().split(' ');
  return parts.length >= 2 &&
         parts[0].length >= 2 &&
         parts[1].length >= 2 &&
         /^[A-Za-z]/.test(parts[0]) &&
         /^[a-z]/.test(parts[1]); // 종명은 소문자로 시작
}).map(line => line.trim());

console.log(`✅ ${validSpecies.length.toLocaleString()}개 유효한 학명 추출`);

// === 1단계: 기본 인덱스 생성 (앞3+뒤3) ===
console.log('\n🔨 1단계: 기본 인덱스 생성 중...');
const startIndex = Date.now();

const primaryIndex = {};
let indexedCount = 0;

validSpecies.forEach(name => {
  const [genus, species] = name.split(' ');

  // 속명과 종명이 모두 3글자 이상인 경우만 인덱스 생성
  if (genus.length >= 3 && species.length >= 3) {
    const key = genus.substring(0, 3).toLowerCase() +
                species.substring(species.length - 3).toLowerCase();

    if (!primaryIndex[key]) {
      primaryIndex[key] = [];
    }

    primaryIndex[key].push(name);
    indexedCount++;
  }
});

const indexTime = Date.now() - startIndex;
console.log(`✅ 1차 인덱스 생성 완료: ${Object.keys(primaryIndex).length.toLocaleString()}개 키, ${indexedCount.toLocaleString()}개 학명 (${indexTime}ms)`);

// === 2단계: 고충돌 키 2차 해싱 ===
console.log('\n🔨 2단계: 고충돌 키 2차 해싱 중...');
const startSecondary = Date.now();

const finalIndex = {};
let secondaryHashCount = 0;
let totalSecondaryBuckets = 0;

for (const [key, names] of Object.entries(primaryIndex)) {
  if (names.length >= SECONDARY_HASH_THRESHOLD) {
    // 2차 해싱 적용
    const secondaryIndex = {};

    for (const name of names) {
      const subKey = name.substring(0, SECONDARY_KEY_LENGTH).toLowerCase();

      if (!secondaryIndex[subKey]) {
        secondaryIndex[subKey] = [];
      }

      secondaryIndex[subKey].push(name);
    }

    finalIndex[key] = {
      type: 'nested',
      count: names.length,
      index: secondaryIndex
    };

    secondaryHashCount++;
    totalSecondaryBuckets += Object.keys(secondaryIndex).length;

  } else {
    // 그대로 유지
    finalIndex[key] = {
      type: 'flat',
      names: names
    };
  }
}

const secondaryTime = Date.now() - startSecondary;
console.log(`✅ 2차 해싱 완료: ${secondaryHashCount.toLocaleString()}개 키 재분배 (${secondaryTime}ms)`);
console.log(`   평균 2차 버킷: ${(totalSecondaryBuckets / secondaryHashCount).toFixed(1)}개`);

// === 3단계: 통계 분석 ===
console.log('\n📊 인덱스 통계 분석:');

const flatKeys = Object.values(finalIndex).filter(v => v.type === 'flat');
const nestedKeys = Object.values(finalIndex).filter(v => v.type === 'nested');

console.log(`   1차 키 (flat): ${flatKeys.length.toLocaleString()}개`);
console.log(`   2차 키 (nested): ${nestedKeys.length.toLocaleString()}개`);

// Flat 통계
const flatSizes = flatKeys.map(v => v.names.length);
const avgFlat = flatSizes.length > 0 ? flatSizes.reduce((a,b) => a+b, 0) / flatSizes.length : 0;
const maxFlat = flatSizes.length > 0 ? Math.max(...flatSizes) : 0;

console.log(`   Flat 평균 버킷: ${avgFlat.toFixed(1)}개`);
console.log(`   Flat 최대 버킷: ${maxFlat}개`);

// Nested 통계
const nestedSizes = nestedKeys.map(v => v.count);
const avgNested = nestedSizes.length > 0 ? nestedSizes.reduce((a,b) => a+b, 0) / nestedSizes.length : 0;
const maxNested = nestedSizes.length > 0 ? Math.max(...nestedSizes) : 0;

console.log(`   Nested 평균 학명: ${avgNested.toFixed(1)}개`);
console.log(`   Nested 최대 학명: ${maxNested}개`);

// 최악의 케이스 개선 분석
const worstCaseBefore = Math.max(...Object.values(primaryIndex).map(arr => arr.length));
const worstCaseAfter = Math.max(
  maxFlat,
  ...nestedKeys.map(v => Math.max(...Object.values(v.index).map(arr => arr.length)))
);

console.log(`\n🎯 성능 개선:`);
console.log(`   최악의 경우 (Before): ${worstCaseBefore}회 비교`);
console.log(`   최악의 경우 (After): ${worstCaseAfter}회 비교`);
console.log(`   개선율: ${((worstCaseBefore - worstCaseAfter) / worstCaseBefore * 100).toFixed(1)}%`);

// === 4단계: 메타데이터 생성 ===
const metadata = {
  version: '2.0',
  algorithm: 'primary(3+3) + secondary(5) for buckets >= 100',
  source: 'CoL (Catalogue of Life)',
  createdAt: new Date().toISOString(),
  totalSpecies: validSpecies.length,
  indexedSpecies: indexedCount,
  primaryKeys: Object.keys(finalIndex).length,
  flatKeys: flatKeys.length,
  nestedKeys: nestedKeys.length,
  secondaryHashThreshold: SECONDARY_HASH_THRESHOLD,
  secondaryKeyLength: SECONDARY_KEY_LENGTH,
  avgFlatBucket: parseFloat(avgFlat.toFixed(1)),
  avgNestedBucket: parseFloat(avgNested.toFixed(1)),
  worstCaseBefore: worstCaseBefore,
  worstCaseAfter: worstCaseAfter,
  improvement: parseFloat(((worstCaseBefore - worstCaseAfter) / worstCaseBefore * 100).toFixed(1))
};

// === 5단계: JSON 파일 생성 ===
console.log('\n💾 압축된 인덱스 파일 생성 중...');
const startSave = Date.now();

const indexData = {
  metadata,
  index: finalIndex
};

// public/data 디렉토리 생성
const outputDir = path.dirname(outputFile);
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

fs.writeFileSync(outputFile, JSON.stringify(indexData, null, 0));
const saveTime = Date.now() - startSave;

const fileSizeMB = (fs.statSync(outputFile).size / 1024 / 1024).toFixed(1);
console.log(`✅ 인덱스 파일 저장 완료: ${fileSizeMB}MB (${saveTime}ms)`);

// === 6단계: 검색 성능 테스트 ===
console.log('\n🔍 검색 성능 테스트:');

const testQueries = [
  "Homo sapiens",
  "Escherichia coli",
  "Pseudomonas aeruginosa",
  "Staphylococcus aureus"
];

testQueries.forEach(query => {
  const [genus, species] = query.toLowerCase().split(' ');

  if (genus.length >= 3 && species.length >= 3) {
    const searchKey = genus.substring(0, 3) + species.substring(species.length - 3);
    const bucket = finalIndex[searchKey];

    if (bucket) {
      if (bucket.type === 'flat') {
        console.log(`   "${query}" → flat, ${bucket.names.length}개 후보`);
      } else {
        const subKey = query.substring(0, SECONDARY_KEY_LENGTH).toLowerCase();
        const subBucket = bucket.index[subKey] || [];
        console.log(`   "${query}" → nested, ${bucket.count}개 중 ${subBucket.length}개 후보`);
      }
    } else {
      console.log(`   "${query}" → 키 없음`);
    }
  }
});

console.log('\n🎉 CoL 오타 검증 인덱스 v2 생성 완료!');
console.log(`📁 출력 파일: ${outputFile}`);
console.log(`📊 총 처리 시간: ${Date.now() - startLoad}ms`);
