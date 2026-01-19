const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { parse } = require('csv-parse/sync');

// 데이터 정규화 함수
function normalizeScientificName(name) {
  if (!name) return '';
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/["']/g, '')
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u2018|\u2019/g, "'");
}

// 날짜 정규화
function normalizeDate(dateStr) {
  if (!dateStr) return null;
  
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    return date.toISOString();
  } catch {
    return null;
  }
}

// Risk Group 정규화 (0, 1, 2, 3, 3**)
function normalizeRiskGroup(riskStr) {
  if (!riskStr) return null;
  
  const str = riskStr.toString().trim();
  if (str === '0' || str === '1' || str === '2' || str === '3') {
    return parseInt(str);
  }
  if (str === '3**' || str.includes('3**')) {
    return 3; // 3**는 3으로 처리
  }
  
  // 숫자 추출 시도
  const match = str.match(/\d+/);
  if (match) {
    const num = parseInt(match[0]);
    if (num >= 0 && num <= 3) return num;
  }
  
  return null;
}

// 파일명에서 날짜 추출 (검증 포함)
function extractDateFromFilename(filename) {
  const match = filename.match(/(\d{4}-\d{2}-\d{2})/);

  if (!match) {
    console.warn(`⚠️ 파일명에서 날짜를 찾을 수 없음: ${filename}`);
    return null; // 오늘 날짜 대신 null 반환 (더 안전)
  }

  const dateStr = match[1];

  // 날짜 유효성 검증
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    console.warn(`⚠️ 잘못된 날짜 형식: ${dateStr} (${filename})`);
    return null;
  }

  // YYYY-MM-DD 형식으로 정규화 (타임존 문제 방지)
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const normalized = `${year}-${month}-${day}`;

  // 원본과 정규화된 날짜가 다르면 invalid (예: 2025-02-30 -> 2025-03-02)
  if (dateStr !== normalized) {
    console.warn(`⚠️ 잘못된 날짜 (정규화됨): ${dateStr} -> ${normalized} (${filename})`);
    return null;
  }

  return normalized;
}

// 최신 날짜 찾기
function findLatestDate(dates) {
  const validDates = dates.filter(d => d !== null);

  if (validDates.length === 0) {
    console.warn('⚠️ 유효한 날짜가 없음, 오늘 날짜 사용');
    // 독일 시간 기준 (puppeteer-login.js와 일관성)
    const germanyTime = new Date(new Date().toLocaleString("en-US", {timeZone: "Europe/Berlin"}));
    return germanyTime.toISOString().split('T')[0];
  }

  // Date 객체로 변환하여 비교 (더 명확)
  return validDates.reduce((latest, current) => {
    return new Date(current) > new Date(latest) ? current : latest;
  });
}

// CSV 파일 처리
function processCSV(filePath) {
  const filename = path.basename(filePath);
  console.log(`CSV 파일 처리 중: ${filename}`);

  const fileContent = fs.readFileSync(filePath, 'utf8');
  const records = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    delimiter: ',',
    quote: '"',
    escape: '"',
    relax_quotes: true,
    trim: true
  });
  
  return records.map(record => {
    // LPSN CSV 형식에 맞게 학명 조합
    let scientificName = '';
    if (record['genus_name']) {
      scientificName = record['genus_name'];
      if (record['sp_epithet']) {
        scientificName += ' ' + record['sp_epithet'];
        if (record['subsp_epithet']) {
          scientificName += ' subsp. ' + record['subsp_epithet'];
        }
      }
    }
    
    return {
      scientific_name: normalizeScientificName(scientificName),
      accepted_name: normalizeScientificName(scientificName), // LPSN에서는 같은 값
      authority: record['authors'] || '',
      type_strain: record['nomenclatural_type'] || '',
      status: record['status'] || '',
      rank: '', // CSV에 없음
      year: '', // CSV에 없음
      reference: record['reference'] || '',
      risk_group: null, // 위험군 정보 제외
      risk_notes: '',
      last_modified: null, // 메타데이터로 관리
      // 분류 체계 - LPSN CSV에는 없으므로 비워둠
      domain: '',
      phylum: '',
      class: '',
      order: '',
      family: '',
      genus: record['genus_name'] || '',
      // LPSN 특화 필드
      lpsn_url: record['address'] || '',
      record_no: record['record_no'] || '',
      record_link: record['record_lnk'] || ''
    };
  });
}

// Excel 파일 처리
function processExcel(filePath) {
  console.log(`Excel 파일 처리 중: ${path.basename(filePath)}`);
  
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
  
  return jsonData.map(record => ({
    scientific_name: normalizeScientificName(record['Scientific name'] || record['Name'] || record['scientific_name']),
    accepted_name: normalizeScientificName(record['Accepted name'] || record['Valid name'] || record['accepted_name']),
    authority: record['Authority'] || record['Author'] || record['authority'] || '',
    type_strain: record['Type strain'] || record['type_strain'] || '',
    status: record['Status'] || record['Nomenclatural status'] || record['status'] || '',
    rank: record['Rank'] || record['rank'] || '',
    year: record['Year'] || record['year'] || '',
    reference: record['Reference'] || record['reference'] || '',
    risk_group: normalizeRiskGroup(record['Risk group'] || record['risk_group']),
    risk_notes: record['Risk notes'] || record['risk_notes'] || '',
    last_modified: normalizeDate(record['Last modified'] || record['Modified'] || record['last_modified']),
    // 분류 체계
    domain: record['Domain'] || record['domain'] || '',
    phylum: record['Phylum'] || record['phylum'] || '',
    class: record['Class'] || record['class'] || '',
    order: record['Order'] || record['order'] || '',
    family: record['Family'] || record['family'] || '',
    genus: record['Genus'] || record['genus'] || ''
  }));
}

// 이명(synonyms) 처리
function extractSynonyms(records) {
  const synonymMap = new Map();
  
  records.forEach(record => {
    if (record.status && record.status.toLowerCase().includes('synonym')) {
      const acceptedName = record.accepted_name;
      if (acceptedName) {
        if (!synonymMap.has(acceptedName)) {
          synonymMap.set(acceptedName, []);
        }
        synonymMap.get(acceptedName).push({
          name: record.scientific_name,
          authority: record.authority,
          year: record.year
        });
      }
    }
  });
  
  return synonymMap;
}

// 메인 처리 함수
async function main() {
  const downloadDir = path.join(__dirname, 'downloads');
  const outputDir = path.join(__dirname, 'processed');
  
  if (!fs.existsSync(downloadDir)) {
    console.error('다운로드 디렉토리가 없습니다.');
    return;
  }
  
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  const files = fs.readdirSync(downloadDir);
  let allRecords = [];
  const fileDates = [];

  // 각 파일 처리
  for (const file of files) {
    const filePath = path.join(downloadDir, file);
    const ext = path.extname(file).toLowerCase();

    try {
      let records = [];

      if (ext === '.csv' || ext === '.tsv') {
        records = processCSV(filePath);
        // 모든 파일에서 날짜 추출
        const fileDate = extractDateFromFilename(file);
        if (fileDate) fileDates.push(fileDate);
      } else if (ext === '.xlsx' || ext === '.xls') {
        records = processExcel(filePath);
        // Excel 파일에서도 날짜 추출
        const fileDate = extractDateFromFilename(file);
        if (fileDate) fileDates.push(fileDate);
      } else {
        console.log(`⚠️ 지원하지 않는 파일 형식: ${file}`);
        continue;
      }

      console.log(`✓ ${file}: ${records.length}개 레코드 처리됨`);
      allRecords = allRecords.concat(records);

    } catch (error) {
      console.error(`✗ ${file} 처리 실패:`, error.message);
    }
  }

  // 모든 파일 처리 후 최신 날짜 선택
  const dataDate = findLatestDate(fileDates);
  console.log(`최신 데이터 날짜: ${dataDate}`);
  
  // 중복 제거
  const uniqueRecords = Array.from(
    new Map(allRecords.map(record => [record.scientific_name, record])).values()
  );
  
  console.log(`\n총 ${uniqueRecords.length}개의 고유 레코드`);
  
  // 이명 맵 생성
  const synonymMap = extractSynonyms(uniqueRecords);
  console.log(`${synonymMap.size}개의 유효 학명에 대한 이명 정보 추출됨`);
  
  // 최종 데이터 준비
  const finalData = uniqueRecords.map(record => {
    const synonyms = synonymMap.get(record.scientific_name) || [];
    return {
      ...record,
      synonyms: synonyms,
      processed_at: new Date().toISOString()
    };
  });
  
  // JSON으로 저장
  const outputPath = path.join(outputDir, 'lpsn_data.json');
  fs.writeFileSync(outputPath, JSON.stringify(finalData, null, 2));
  console.log(`\n✓ 처리된 데이터 저장됨: ${outputPath}`);
  
  // 통계 정보 저장
  const stats = {
    total_records: finalData.length,
    correct_names: finalData.filter(r => r.status && r.status.toLowerCase().includes('correct name')).length,
    synonyms: finalData.filter(r => r.status && r.status.toLowerCase().includes('synonym')).length,
    misspellings: finalData.filter(r => r.status && r.status.toLowerCase().includes('misspelling')).length,
    orphaned: finalData.filter(r => r.status && r.status.toLowerCase().includes('orphaned')).length,
    valid_names_with_synonyms: synonymMap.size,
    with_type_strain: finalData.filter(r => r.type_strain).length,
    risk_group_0: finalData.filter(r => r.risk_group === 0).length,
    risk_group_1: finalData.filter(r => r.risk_group === 1).length,
    risk_group_2: finalData.filter(r => r.risk_group === 2).length,
    risk_group_3: finalData.filter(r => r.risk_group === 3).length,
    processed_at: new Date().toISOString()
  };
  
  fs.writeFileSync(
    path.join(outputDir, 'stats.json'),
    JSON.stringify(stats, null, 2)
  );
  
  // 메타데이터 저장
  const metadata = {
    data_version: dataDate || new Date().toISOString().split('T')[0],
    processed_at: new Date().toISOString(),
    total_records: stats.total_records
  };
  
  fs.writeFileSync(
    path.join(outputDir, 'metadata.json'),
    JSON.stringify(metadata, null, 2)
  );
  
  console.log('\n=== 처리 통계 ===');
  console.log(`전체 레코드: ${stats.total_records}`);
  console.log(`\n📊 Status 분류:`);
  console.log(`  - 유효 학명 (correct name): ${stats.correct_names}`);
  console.log(`  - 이명 (synonym): ${stats.synonyms}`);
  console.log(`  - 오타 (misspelling): ${stats.misspellings}`);
  console.log(`  - 기타 (orphaned 등): ${stats.orphaned}`);
  console.log(`\n🔗 이명 관계:`);
  console.log(`  - 이명을 가진 유효 학명: ${stats.valid_names_with_synonyms}`);
  console.log(`  - 이명이 없는 유효 학명: ${stats.correct_names - stats.valid_names_with_synonyms}`);
  console.log(`\n⚠️ 참고: 모든 레코드는 DB에 저장되며 검색 가능합니다.`);
  console.log(`  - 이명 검색 시 → accepted_name (유효 학명) 반환`);
  console.log(`  - 오타/orphaned 레코드도 검색 가능`);
  console.log(`\n기타 정보:`);
  console.log(`  - 기준 균주 포함: ${stats.with_type_strain}`);
  console.log(`  - 데이터 기준일: ${metadata.data_version}`);
}

if (require.main === module) {
  main();
}

module.exports = { processCSV, processExcel, extractSynonyms };