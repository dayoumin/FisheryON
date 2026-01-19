const XLSX = require('xlsx');
const fs = require('fs');

// NIBR Excel 파일 찾기
const files = fs.readdirSync(__dirname);
const excelFile = files.find(f => f.includes('국가생물종목록') && f.endsWith('.xlsx'));

if (!excelFile) {
  console.log('Excel file not found in scripts/nibr/');
  process.exit(1);
}

console.log('Reading:', excelFile);
const workbook = XLSX.readFile(`${__dirname}/${excelFile}`);
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const data = XLSX.utils.sheet_to_json(sheet);

// Carex 찾기
const carexSpecies = data.filter(row =>
  row['학명'] && row['학명'].startsWith('Carex ')
);

console.log('\nTotal Carex species:', carexSpecies.length);

// 분류군별 통계
const byKingdom = {};
const byClass = {};
const byFamily = {};

carexSpecies.forEach(row => {
  const kingdom = row['계'] || 'Unknown';
  const className = row['강'] || 'Unknown';
  const family = row['과'] || 'Unknown';

  byKingdom[kingdom] = (byKingdom[kingdom] || 0) + 1;
  byClass[className] = (byClass[className] || 0) + 1;
  byFamily[family] = (byFamily[family] || 0) + 1;
});

console.log('\n=== Kingdom 분류 ===');
Object.entries(byKingdom).forEach(([k, v]) => {
  console.log(`  ${k}: ${v}종`);
});

console.log('\n=== Class 분류 ===');
Object.entries(byClass).forEach(([k, v]) => {
  console.log(`  ${k}: ${v}종`);
});

console.log('\n=== Family 분류 ===');
Object.entries(byFamily).forEach(([k, v]) => {
  console.log(`  ${k}: ${v}종`);
});

// 샘플 데이터
console.log('\n=== 샘플 (첫 3개) ===');
carexSpecies.slice(0, 3).forEach(row => {
  console.log(`${row['학명']}`);
  console.log(`  계: ${row['계']}, 문: ${row['문']}, 강: ${row['강']}`);
  console.log(`  목: ${row['목']}, 과: ${row['과']}`);
});
