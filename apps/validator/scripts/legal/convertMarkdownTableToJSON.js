/**
 * Markdown 테이블을 JSON으로 변환
 *
 * 사용법:
 *   node scripts/legal/convertMarkdownTableToJSON.js <markdown_file> <output_json>
 *
 * 예시:
 *   node scripts/legal/convertMarkdownTableToJSON.js data/legal/current/marine_export.md data/legal/marine_export.json
 */

const fs = require('fs');
const path = require('path');

/**
 * Markdown 테이블 파싱
 */
function parseMarkdownTable(content) {
  const lines = content.split('\n');
  const results = [];
  let currentTable = null;
  let headers = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // 테이블 행 감지 (|로 시작하고 끝남)
    if (line.startsWith('|') && line.endsWith('|')) {
      const cells = line
        .split('|')
        .slice(1, -1) // 첫/마지막 빈 요소 제거
        .map(cell => cell.trim());

      // 구분선 스킵 (|---|---|)
      if (cells.every(cell => /^-+$/.test(cell))) {
        continue;
      }

      // 헤더 감지 (일련번호, 국명, 학명 등)
      if (cells.some(cell =>
        cell.includes('일련') ||
        cell.includes('번호') ||
        cell.includes('국') && cell.includes('명') ||
        cell.includes('학') && cell.includes('명') ||
        cell.includes('품명')
      )) {
        headers = cells.map(h => {
          // 헤더 정규화
          if (h.includes('일련') || h.includes('번호')) return 'number';
          if (h.includes('국') && h.includes('명')) return 'koreanName';
          if (h.includes('학') && h.includes('명')) return 'scientificName';
          if (h.includes('비') && h.includes('고')) return 'notes';
          if (h.includes('품명')) return 'koreanName';
          if (h.includes('금지구역') || h.includes('구역')) return 'restrictedArea';
          if (h.includes('금지기간') || h.includes('기간')) return 'restrictedPeriod';
          if (h.includes('체장')) return 'sizeLimit';
          return h;
        });
        continue;
      }

      // 데이터 행
      if (headers.length > 0 && cells.length === headers.length) {
        const row = {};
        headers.forEach((header, index) => {
          const value = cells[index].trim();
          if (value && value !== '-') {
            row[header] = value;
          }
        });

        // 유효한 데이터가 있는 경우만 추가
        if (row.scientificName || row.koreanName) {
          results.push(row);
        }
      }
    }
  }

  return results;
}

/**
 * 데이터 정규화
 */
function normalizeData(data) {
  return data.map(item => {
    const normalized = {};

    // 일련번호 (선택적)
    if (item.number) {
      normalized.number = parseInt(item.number) || item.number;
    }

    // 국명 (필수)
    if (item.koreanName) {
      normalized.koreanName = item.koreanName.trim();
    }

    // 학명 (필수)
    if (item.scientificName) {
      normalized.scientificName = item.scientificName.trim();
    }

    // 비고 (선택적)
    if (item.notes) {
      normalized.notes = item.notes.trim();
    }

    // 제한 구역 (선택적)
    if (item.restrictedArea) {
      normalized.restrictedArea = item.restrictedArea.trim();
    }

    // 제한 기간 (선택적)
    if (item.restrictedPeriod) {
      normalized.restrictedPeriod = item.restrictedPeriod.trim();
    }

    // 크기 제한 (선택적)
    if (item.sizeLimit) {
      normalized.sizeLimit = item.sizeLimit.trim();
    }

    return normalized;
  });
}

/**
 * 메인 함수
 */
async function main() {
  console.log('='.repeat(60));
  console.log('Markdown 테이블 → JSON 변환');
  console.log('='.repeat(60));
  console.log('');

  // 인자 확인
  if (process.argv.length < 3) {
    console.error('사용법: node convertMarkdownTableToJSON.js <markdown_file> [output_json]');
    console.error('예시: node scripts/legal/convertMarkdownTableToJSON.js data/legal/current/marine.md');
    process.exit(1);
  }

  const markdownFile = process.argv[2];
  const outputFile = process.argv[3] || markdownFile.replace('.md', '.json');

  // 파일 존재 확인
  if (!fs.existsSync(markdownFile)) {
    console.error(`❌ 파일을 찾을 수 없습니다: ${markdownFile}`);
    process.exit(1);
  }

  try {
    console.log(`📄 입력 파일: ${markdownFile}\n`);

    // Markdown 읽기
    console.log('1️⃣  Markdown 파일 읽기...');
    const content = fs.readFileSync(markdownFile, 'utf8');
    console.log(`   ✅ 파일 크기: ${(content.length / 1024).toFixed(2)} KB\n`);

    // 테이블 파싱
    console.log('2️⃣  테이블 파싱 중...');
    const rawData = parseMarkdownTable(content);
    console.log(`   ✅ ${rawData.length}개 행 파싱 완료\n`);

    // 데이터 정규화
    console.log('3️⃣  데이터 정규화...');
    const normalizedData = normalizeData(rawData);
    console.log(`   ✅ ${normalizedData.length}개 항목 정규화 완료\n`);

    // 미리보기
    console.log('4️⃣  데이터 미리보기 (첫 5개):');
    console.log('   ' + '-'.repeat(60));
    normalizedData.slice(0, 5).forEach((item, i) => {
      console.log(`   ${i + 1}. ${item.koreanName || '(국명없음)'} - ${item.scientificName || '(학명없음)'}`);
      if (item.number) console.log(`      번호: ${item.number}`);
      if (item.notes) console.log(`      비고: ${item.notes}`);
      if (item.restrictedArea) console.log(`      제한구역: ${item.restrictedArea}`);
      if (item.restrictedPeriod) console.log(`      제한기간: ${item.restrictedPeriod}`);
    });
    console.log('   ' + '-'.repeat(60));
    console.log('');

    // JSON 저장
    console.log('5️⃣  JSON 파일 저장...');
    const outputDir = path.dirname(outputFile);
    fs.mkdirSync(outputDir, { recursive: true });

    fs.writeFileSync(outputFile, JSON.stringify(normalizedData, null, 2), 'utf8');
    console.log(`   ✅ JSON 저장: ${outputFile}`);
    console.log(`      파일 크기: ${(fs.statSync(outputFile).size / 1024).toFixed(2)} KB\n`);

    // 통계
    console.log('📊 통계:');
    console.log(`   - 총 항목 수: ${normalizedData.length}`);
    console.log(`   - 학명 있음: ${normalizedData.filter(d => d.scientificName).length}`);
    console.log(`   - 국명 있음: ${normalizedData.filter(d => d.koreanName).length}`);
    console.log(`   - 비고 있음: ${normalizedData.filter(d => d.notes).length}`);

    console.log('');
    console.log('='.repeat(60));
    console.log('변환 완료!');
    console.log('='.repeat(60));
    console.log('');
    console.log('📋 다음 단계:');
    console.log('   1. JSON 파일 확인:');
    console.log(`      code ${outputFile}`);
    console.log('');
    console.log('   2. 데이터 검증 (선택):');
    console.log(`      node scripts/legal/validateLegalData.js ${outputFile}`);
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

module.exports = { parseMarkdownTable, normalizeData };
