/**
 * CoL 데이터 기반 학명 오타 검증용 인덱스 생성기
 * 앞3글자 + 뒤3글자 키로 빠른 검색을 위한 인덱스 생성
 */

const fs = require('fs');
const path = require('path');

console.log('🔨 CoL 학명 오타 검증 인덱스 생성 시작\n');

// CoL 데이터 파일 경로
const colFile = path.join(__dirname, '..', 'col-species-names.txt');
const outputFile = path.join(__dirname, '..', 'public', 'data', 'col-typo-index.json');

if (!fs.existsSync(colFile)) {
  console.error('❌ col-species-names.txt 파일을 찾을 수 없습니다.');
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

// 앞3글자 + 뒤3글자 인덱스 생성
console.log('🔨 앞3+뒤3 인덱스 생성 중...');
const startIndex = Date.now();

const typoIndex = {};
let indexedCount = 0;

validSpecies.forEach(name => {
  const [genus, species] = name.split(' ');

  // 속명과 종명이 모두 3글자 이상인 경우만 인덱스 생성
  if (genus.length >= 3 && species.length >= 3) {
    const key = genus.substring(0, 3).toLowerCase() +
                species.substring(species.length - 3).toLowerCase();

    if (!typoIndex[key]) {
      typoIndex[key] = [];
    }

    typoIndex[key].push(name);
    indexedCount++;
  }
});

const indexTime = Date.now() - startIndex;
console.log(`✅ 인덱스 생성 완료: ${Object.keys(typoIndex).length.toLocaleString()}개 키, ${indexedCount.toLocaleString()}개 학명 (${indexTime}ms)`);

// 인덱스 통계 분석
console.log('\n📊 인덱스 통계 분석:');
const bucketSizes = Object.values(typoIndex).map(bucket => bucket.length);
const avgBucketSize = bucketSizes.reduce((a, b) => a + b, 0) / bucketSizes.length;

// 큰 배열에서 안전한 min/max 계산
let maxBucketSize = 0;
let minBucketSize = Infinity;
bucketSizes.forEach(size => {
  if (size > maxBucketSize) maxBucketSize = size;
  if (size < minBucketSize) minBucketSize = size;
});

console.log(`   평균 버킷 크기: ${avgBucketSize.toFixed(1)}개`);
console.log(`   최대 버킷 크기: ${maxBucketSize}개`);
console.log(`   최소 버킷 크기: ${minBucketSize}개`);

// 분포 분석
const distribution = {
  '1개': bucketSizes.filter(size => size === 1).length,
  '2-5개': bucketSizes.filter(size => size >= 2 && size <= 5).length,
  '6-10개': bucketSizes.filter(size => size >= 6 && size <= 10).length,
  '11-20개': bucketSizes.filter(size => size >= 11 && size <= 20).length,
  '21개 이상': bucketSizes.filter(size => size > 20).length
};

console.log('   분포:');
Object.entries(distribution).forEach(([range, count]) => {
  const percent = (count / Object.keys(typoIndex).length * 100).toFixed(1);
  console.log(`     ${range}: ${count.toLocaleString()}개 키 (${percent}%)`);
});

// 압축된 JSON 생성
console.log('\n💾 압축된 인덱스 파일 생성 중...');
const startSave = Date.now();

const indexData = {
  metadata: {
    source: 'CoL (Catalogue of Life)',
    createdAt: new Date().toISOString(),
    totalSpecies: validSpecies.length,
    indexedSpecies: indexedCount,
    totalKeys: Object.keys(typoIndex).length,
    avgBucketSize: parseFloat(avgBucketSize.toFixed(1)),
    maxBucketSize,
    distribution
  },
  index: typoIndex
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

// 검색 성능 테스트
console.log('\n🔍 검색 성능 테스트:');

const testQueries = [
  "Escherichia col",
  "Staphylococcus aureu",
  "Pseudomonas aeruginos",
  "Homo sapien",
  "Mus musculu"
];

testQueries.forEach(query => {
  const [genus, species] = query.toLowerCase().split(' ');

  if (genus.length >= 3 && species.length >= 3) {
    const searchKey = genus.substring(0, 3) + species.substring(species.length - 3);
    const candidates = typoIndex[searchKey] || [];
    const reduction = ((validSpecies.length - candidates.length) / validSpecies.length * 100).toFixed(2);

    console.log(`   "${query}" → 키: "${searchKey}" → ${candidates.length}개 후보 (${reduction}% 축소)`);
  }
});

console.log('\n🎉 CoL 오타 검증 인덱스 생성 완료!');
console.log(`📁 출력 파일: ${outputFile}`);
console.log(`📊 총 처리 시간: ${Date.now() - startLoad}ms`);

// Discord 알림 전송
async function sendDiscordNotification() {
  try {
    console.log('\n📢 Discord 알림 전송 중...');

    const notificationData = {
      type: 'col_index_update',
      title: 'CoL 학명 인덱스 업데이트 완료',
      message: `CoL 오타 검증용 인덱스가 성공적으로 업데이트되었습니다.`,
      fileUrl: 'https://github.com/dayoumin/species_checker/blob/master/public/data/col-typo-index.json',
      metadata: {
        totalSpecies: validSpecies.length,
        indexedSpecies: indexedCount,
        totalKeys: Object.keys(typoIndex).length,
        fileSizeMB: fileSizeMB,
        processingTimeMs: Date.now() - startLoad,
        avgBucketSize: parseFloat(avgBucketSize.toFixed(1)),
        maxBucketSize
      }
    };

    const response = await fetch('http://localhost:3000/api/admin/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(notificationData)
    });

    if (response.ok) {
      console.log('✅ Discord 알림 전송 완료');
    } else {
      console.log('⚠️ Discord 알림 전송 실패 (서버 응답 오류)');
    }
  } catch (error) {
    console.log('⚠️ Discord 알림 전송 실패 (네트워크 오류):', error.message);
  }
}

// 로컬 서버가 실행 중인 경우에만 알림 전송
sendDiscordNotification();