/**
 * CSV를 upload_docling_results.js 기대 형식의 JSON으로 변환
 *
 * 사용법:
 *   node scripts/legal/convertCSVtoJSON.js <csv_file>
 *
 * 예시:
 *   node scripts/legal/convertCSVtoJSON.js data/legal/current/bylpyo1_table1.csv
 */

const fs = require('fs');
const path = require('path');

/**
 * CSV 파싱 (간단한 구현)
 */
function parseCSV(content) {
  const lines = content.trim().split('\n');
  if (lines.length < 2) {
    throw new Error('CSV 파일이 비어있거나 헤더만 있습니다.');
  }

  // 헤더 파싱
  const headers = lines[0].split(',').map(h => h.trim());

  console.log(`\n📋 CSV 헤더: ${headers.join(', ')}`);

  // 데이터 행 파싱
  const data = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const values = line.split(',').map(v => v.trim());
    const row = {};

    headers.forEach((header, index) => {
      row[header] = values[index] || '';
    });

    data.push(row);
  }

  return { headers, data };
}

/**
 * CSV를 JSON으로 변환
 */
function convertToJSON(csvData) {
  const { headers, data } = csvData;

  // 헤더 매핑 (다양한 헤더 형식 지원)
  const headerMapping = {
    '분류군': 'category',
    '학명': 'scientificName',
    '국명': 'koreanName',
    '비고': 'notes',
    'category': 'category',
    'scientific_name': 'scientificName',
    'scientificName': 'scientificName',
    'korean_name': 'koreanName',
    'koreanName': 'koreanName',
    'notes': 'notes',
    'remark': 'notes'
  };

  const jsonData = data.map(row => {
    const jsonRow = {};

    // 각 헤더를 표준 필드명으로 매핑
    headers.forEach(header => {
      const mappedKey = headerMapping[header];
      if (mappedKey) {
        jsonRow[mappedKey] = row[header];
      }
    });

    return jsonRow;
  });

  return jsonData;
}

/**
 * 메타데이터 생성
 */
function generateMetadata(csvFile, jsonData) {
  const crypto = require('crypto');

  // 파일 해시 계산
  const fileContent = fs.readFileSync(csvFile, 'utf8');
  const hash = crypto.createHash('sha256').update(fileContent).digest('hex');

  return {
    lawName: '생물다양성 보전 및 이용에 관한 법률 시행규칙',
    bylpyoNumber: 1,
    title: '국외반출승인대상 생물자원',
    revisionDate: new Date().toISOString().split('T')[0],
    fileHash: `sha256-${hash}`,
    sourceUrl: 'https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000011761',
    collectionDate: new Date().toISOString().split('T')[0],
    totalCount: jsonData.length,
    sourceFile: path.basename(csvFile)
  };
}

/**
 * 메인 함수
 */
async function main() {
  console.log('='.repeat(60));
  console.log('CSV → JSON 변환 (upload_docling_results.js 형식)');
  console.log('='.repeat(60));
  console.log('');

  // 인자 확인
  if (process.argv.length < 3) {
    console.error('사용법: node convertCSVtoJSON.js <csv_file>');
    console.error('예시: node scripts/legal/convertCSVtoJSON.js data/legal/current/bylpyo1_table1.csv');
    process.exit(1);
  }

  const csvFile = process.argv[2];

  // 파일 존재 확인
  if (!fs.existsSync(csvFile)) {
    console.error(`❌ 파일을 찾을 수 없습니다: ${csvFile}`);
    process.exit(1);
  }

  try {
    console.log(`📄 입력 파일: ${csvFile}\n`);

    // CSV 읽기
    console.log('1️⃣  CSV 파일 읽기...');
    const content = fs.readFileSync(csvFile, 'utf8');
    console.log(`   ✅ 파일 크기: ${(content.length / 1024).toFixed(2)} KB\n`);

    // CSV 파싱
    console.log('2️⃣  CSV 파싱...');
    const csvData = parseCSV(content);
    console.log(`   ✅ 총 ${csvData.data.length}개 행 파싱 완료\n`);

    // JSON 변환
    console.log('3️⃣  JSON 변환...');
    const jsonData = convertToJSON(csvData);
    console.log(`   ✅ 총 ${jsonData.length}개 항목 변환 완료\n`);

    // 미리보기
    console.log('4️⃣  데이터 미리보기 (첫 3개):');
    console.log('   ' + '-'.repeat(60));
    jsonData.slice(0, 3).forEach((item, i) => {
      console.log(`   ${i + 1}. ${item.koreanName || '(국명없음)'} - ${item.scientificName || '(학명없음)'}`);
      if (item.category) console.log(`      분류군: ${item.category}`);
      if (item.notes) console.log(`      비고: ${item.notes}`);
    });
    console.log('   ' + '-'.repeat(60));
    console.log('');

    // 메타데이터 생성
    console.log('5️⃣  메타데이터 생성...');
    const metadata = generateMetadata(csvFile, jsonData);
    console.log(`   ✅ 메타데이터 생성 완료\n`);

    // 출력 파일 경로
    const outputDir = path.join(__dirname, '..', '..', 'data', 'legal');
    fs.mkdirSync(outputDir, { recursive: true });

    const outputJsonFile = path.join(outputDir, '생물다양성보전법_별표1_환경부-clean.json');
    const outputMetaFile = path.join(outputDir, '생물다양성보전법_별표1_환경부-meta.json');

    // JSON 파일 저장
    console.log('6️⃣  파일 저장...');
    fs.writeFileSync(outputJsonFile, JSON.stringify(jsonData, null, 2), 'utf8');
    console.log(`   ✅ JSON 저장: ${outputJsonFile}`);
    console.log(`      파일 크기: ${(fs.statSync(outputJsonFile).size / 1024).toFixed(2)} KB`);

    fs.writeFileSync(outputMetaFile, JSON.stringify(metadata, null, 2), 'utf8');
    console.log(`   ✅ 메타데이터 저장: ${outputMetaFile}`);
    console.log(`      파일 크기: ${(fs.statSync(outputMetaFile).size / 1024).toFixed(2)} KB`);

    console.log('');
    console.log('='.repeat(60));
    console.log('변환 완료!');
    console.log('='.repeat(60));
    console.log('');
    console.log('📋 다음 단계:');
    console.log('   1. JSON 파일 확인:');
    console.log(`      code ${outputJsonFile}`);
    console.log('');
    console.log('   2. DRY-RUN 테스트:');
    console.log('      node scripts/legal/upload_docling_results.js --dry-run');
    console.log('');
    console.log('   3. 실제 업로드:');
    console.log('      node scripts/legal/upload_docling_results.js');
    console.log('');

  } catch (error) {
    console.error('');
    console.error('❌ 에러 발생:', error.message);
    console.error('');
    console.error('스택 트레이스:');
    console.error(error.stack);
    process.exit(1);
  }
}

// 실행
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { parseCSV, convertToJSON, generateMetadata };
