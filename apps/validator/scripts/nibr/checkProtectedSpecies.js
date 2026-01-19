const XLSX = require('xlsx');

const workbook = XLSX.readFile('국가보호종목록(2025년수정).xlsx');

console.log('=== 시트 목록 ===');
console.log(workbook.SheetNames);

// 첫 번째 시트 확인
const firstSheetName = workbook.SheetNames[0];
const sheet = workbook.Sheets[firstSheetName];
const data = XLSX.utils.sheet_to_json(sheet);

console.log('\n=== 첫 번째 시트:', firstSheetName, '===');
console.log('총 행 수:', data.length);

if (data.length > 0) {
  console.log('\n=== 컬럼 목록 ===');
  console.log(Object.keys(data[0]));
  
  console.log('\n=== 첫 5개 데이터 샘플 ===');
  data.slice(0, 5).forEach((row, i) => {
    console.log(`\n[${i + 1}]`, JSON.stringify(row, null, 2));
  });
  
  // 보리고래 찾기
  const whale = data.find(row => 
    row['국명']?.includes('보리고래') || 
    row['학명']?.includes('Balaenoptera borealis')
  );
  
  if (whale) {
    console.log('\n=== 보리고래 데이터 ===');
    console.log(JSON.stringify(whale, null, 2));
  }
}
