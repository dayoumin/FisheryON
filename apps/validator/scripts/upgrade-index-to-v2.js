/**
 * 기존 CoL 인덱스를 v2 (2차 해싱)로 업그레이드
 *
 * 개선사항:
 * - 에러 처리 추가
 * - 데이터 검증 로직 추가
 * - 2차 키 길이 최적화 (5 → 6)
 * - 성능 측정 상세화
 */

const fs = require('fs');
const path = require('path');

// 상수 정의
const BUCKET_TYPES = {
  FLAT: 'flat',
  NESTED: 'nested'
};

const SECONDARY_HASH_THRESHOLD = 100;
const SECONDARY_KEY_LENGTH = 6;  // 5 → 6 (충돌 감소)
const TARGET_BUCKET_SIZE = 20;    // 목표: 20개 이하

console.log('🔨 CoL 인덱스 v1 → v2 업그레이드\n');

const inputFile = path.join(__dirname, '..', 'public', 'data', 'col-typo-index.json');
const outputFile = path.join(__dirname, '..', 'public', 'data', 'col-typo-index-v2.json');

// 에러 처리: 파일 로드
console.log('📁 기존 인덱스 로딩 중...');
let data;
try {
  if (!fs.existsSync(inputFile)) {
    throw new Error(`인덱스 파일을 찾을 수 없습니다: ${inputFile}`);
  }

  const rawData = fs.readFileSync(inputFile, 'utf8');
  data = JSON.parse(rawData);

  if (!data.index || typeof data.index !== 'object') {
    throw new Error('잘못된 인덱스 형식: index 필드가 없습니다');
  }

} catch (error) {
  console.error('❌ 파일 로드 실패:', error.message);
  process.exit(1);
}

console.log(`✅ 로드 완료: ${Object.keys(data.index).length.toLocaleString()}개 키\n`);

console.log('🔨 2차 해싱 적용 중...');
const startTime = performance.now();

const finalIndex = {};
let secondaryHashCount = 0;
let totalSecondaryBuckets = 0;
let maxReduction = { key: '', before: 0, after: 0 };
let problemBuckets = []; // 여전히 큰 버킷 추적

for (const [key, names] of Object.entries(data.index)) {
  if (names.length >= SECONDARY_HASH_THRESHOLD) {
    // 2차 해싱
    const secondaryIndex = {};

    for (const name of names) {
      const subKey = name.substring(0, SECONDARY_KEY_LENGTH).toLowerCase();
      if (!secondaryIndex[subKey]) {
        secondaryIndex[subKey] = [];
      }
      secondaryIndex[subKey].push(name);
    }

    finalIndex[key] = {
      type: BUCKET_TYPES.NESTED,
      count: names.length,
      index: secondaryIndex
    };

    secondaryHashCount++;
    totalSecondaryBuckets += Object.keys(secondaryIndex).length;

    // 최대 개선 케이스 추적
    const maxSubBucket = Math.max(...Object.values(secondaryIndex).map(arr => arr.length));
    if (names.length > maxReduction.before) {
      maxReduction = {
        key,
        before: names.length,
        after: maxSubBucket,
        example: names[0]
      };
    }

    // 문제 버킷 추적 (목표 크기 초과)
    if (maxSubBucket > TARGET_BUCKET_SIZE) {
      problemBuckets.push({
        key,
        size: maxSubBucket,
        total: names.length
      });
    }

  } else {
    // Flat 유지
    finalIndex[key] = {
      type: BUCKET_TYPES.FLAT,
      names: names
    };
  }
}

const hashTime = performance.now() - startTime;

console.log(`✅ 2차 해싱 완료: ${secondaryHashCount.toLocaleString()}개 키 재분배 (${hashTime.toFixed(0)}ms)\n`);

// 통계
console.log('📊 통계:');
const flatKeys = Object.values(finalIndex).filter(v => v.type === 'flat');
const nestedKeys = Object.values(finalIndex).filter(v => v.type === 'nested');

console.log(`   Flat 키: ${flatKeys.length.toLocaleString()}개`);
console.log(`   Nested 키: ${nestedKeys.length.toLocaleString()}개`);
// Guard against division by zero
const avgSecondaryBuckets = secondaryHashCount > 0
  ? (totalSecondaryBuckets / secondaryHashCount).toFixed(1)
  : '0.0';
console.log(`   평균 2차 버킷: ${avgSecondaryBuckets}개\n`);

console.log('🎯 최대 개선 케이스:');
console.log(`   키: "${maxReduction.key}"`);
console.log(`   예시: ${maxReduction.example}`);
console.log(`   Before: ${maxReduction.before}회 비교`);
console.log(`   After: ${maxReduction.after}회 비교`);
console.log(`   개선율: ${((maxReduction.before - maxReduction.after) / maxReduction.before * 100).toFixed(1)}%\n`);

// 문제 버킷 경고
if (problemBuckets.length > 0) {
  console.log(`⚠️  목표 크기(${TARGET_BUCKET_SIZE})를 초과하는 버킷: ${problemBuckets.length}개`);
  problemBuckets.sort((a, b) => b.size - a.size);
  console.log('   상위 3개:');
  problemBuckets.slice(0, 3).forEach(b => {
    console.log(`     "${b.key}": ${b.size}개 (전체 ${b.total}개 중)`);
  });
  console.log('   💡 권장: SECONDARY_KEY_LENGTH를 7로 증가 고려\n');
} else {
  console.log(`✅ 모든 2차 버킷이 목표 크기(${TARGET_BUCKET_SIZE}) 이하\n`);
}

// 메타데이터
const metadata = {
  ...data.metadata,
  version: '2.0',
  upgradedAt: new Date().toISOString(),
  algorithm: 'primary(3+3) + secondary(5) for buckets >= 100',
  flatKeys: flatKeys.length,
  nestedKeys: nestedKeys.length,
  secondaryHashThreshold: SECONDARY_HASH_THRESHOLD,
  secondaryKeyLength: SECONDARY_KEY_LENGTH,
  worstCaseBefore: maxReduction.before,
  worstCaseAfter: maxReduction.after,
  // Guard against division by zero
  improvement: maxReduction.before > 0
    ? parseFloat(((maxReduction.before - maxReduction.after) / maxReduction.before * 100).toFixed(1))
    : 0
};

// 검증 로직 추가
console.log('🔍 데이터 검증 중...');
const validateStart = performance.now();

function validateIndex(index) {
  let totalNames = 0;
  const errors = [];

  for (const [key, bucket] of Object.entries(index)) {
    // 타입 검증
    if (!bucket.type || !Object.values(BUCKET_TYPES).includes(bucket.type)) {
      errors.push(`Invalid bucket type: ${bucket.type} for key "${key}"`);
      continue;
    }

    // Flat 검증
    if (bucket.type === BUCKET_TYPES.FLAT) {
      if (!Array.isArray(bucket.names)) {
        errors.push(`Flat bucket must have names array: "${key}"`);
      } else {
        totalNames += bucket.names.length;
      }
    }

    // Nested 검증
    if (bucket.type === BUCKET_TYPES.NESTED) {
      if (typeof bucket.index !== 'object' || !bucket.index) {
        errors.push(`Nested bucket must have index object: "${key}"`);
      } else if (typeof bucket.count !== 'number') {
        errors.push(`Nested bucket must have count: "${key}"`);
      } else {
        // 2차 인덱스 검증
        for (const [subKey, names] of Object.entries(bucket.index)) {
          if (!Array.isArray(names)) {
            errors.push(`Nested sub-bucket must be array: "${key}" > "${subKey}"`);
          } else {
            totalNames += names.length;
          }
        }
      }
    }
  }

  return { valid: errors.length === 0, errors, totalNames };
}

const validation = validateIndex(finalIndex);
const validateTime = performance.now() - validateStart;

if (!validation.valid) {
  console.error('❌ 검증 실패:');
  validation.errors.forEach(err => console.error(`   - ${err}`));
  process.exit(1);
}

console.log(`✅ 검증 완료 (${validateTime.toFixed(0)}ms)`);
console.log(`   총 학명: ${validation.totalNames.toLocaleString()}`);
console.log(`   예상: ${data.metadata.indexedSpecies.toLocaleString()}`);

if (validation.totalNames !== data.metadata.indexedSpecies) {
  console.error(`❌ 학명 수 불일치!`);
  process.exit(1);
}
console.log(`   일치: ✅\n`);

// 저장
console.log('💾 파일 저장 중...');
const serializeStart = performance.now();

const indexData = {
  metadata,
  index: finalIndex
};

try {
  fs.writeFileSync(outputFile, JSON.stringify(indexData, null, 0));
} catch (error) {
  console.error('❌ 파일 저장 실패:', error.message);
  process.exit(1);
}

const serializeTime = performance.now() - serializeStart;
const fileSizeMB = (fs.statSync(outputFile).size / 1024 / 1024).toFixed(1);

console.log(`✅ 저장 완료: ${fileSizeMB}MB (${serializeTime.toFixed(0)}ms)`);
console.log(`📁 파일: ${outputFile}\n`);

// 성능 요약
console.log('⏱️  성능 요약:');
console.log(`   2차 해싱: ${hashTime.toFixed(0)}ms`);
console.log(`   검증: ${validateTime.toFixed(0)}ms`);
console.log(`   직렬화: ${serializeTime.toFixed(0)}ms`);
console.log(`   총 시간: ${(hashTime + validateTime + serializeTime).toFixed(0)}ms\n`);

// 샘플 테스트 (다양한 케이스)
console.log('🔍 샘플 검색 테스트:');
const testCases = [
  // Flat 케이스
  flatKeys.length > 0 ? flatKeys[0].names[0] : null,
  flatKeys.length > 1 ? flatKeys[1].names[0] : null,
  // Nested 케이스
  nestedKeys.length > 0 ? Object.values(nestedKeys[0].index)[0][0] : null,
  // 최대 충돌 케이스
  data.index[maxReduction.key][0]
].filter(Boolean);

testCases.forEach(name => {
  const [genus, species] = name.toLowerCase().split(' ');
  const key = genus.substring(0, 3) + species.substring(species.length - 3);
  const bucket = finalIndex[key];

  if (bucket) {
    if (bucket.type === BUCKET_TYPES.FLAT) {
      console.log(`   "${name}" → Flat (${bucket.names.length}개)`);
    } else {
      const subKey = name.substring(0, SECONDARY_KEY_LENGTH).toLowerCase();
      const subBucket = bucket.index[subKey] || [];
      console.log(`   "${name}" → Nested (${bucket.count}개 중 ${subBucket.length}개)`);
    }
  }
});

console.log('\n🎉 업그레이드 완료!');
