const xlsx = require('xlsx');
const path = require('path');

const EXCEL_FILE = path.join(__dirname, 'data', '2024년 국가생물종목록_v1.2.xlsx');

console.log('Excel 파일 빠른 확인 중...\n');

try {
    const workbook = xlsx.readFile(EXCEL_FILE);

    console.log('시트 목록:');
    workbook.SheetNames.forEach((name, i) => {
        console.log(`  ${i + 1}. ${name}`);
    });

    // 첫 번째 시트 헤더만 확인
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = xlsx.utils.sheet_to_json(firstSheet, { header: 1, defval: null });

    console.log('\n헤더 (첫 번째 행):');
    if (data[0]) {
        data[0].forEach((header, i) => {
            if (header) {
                console.log(`  열 ${i}: ${header}`);
            }
        });
    }

    // 보리고래 검색
    console.log('\n보리고래 검색 중...');
    for (let i = 0; i < Math.min(1000, data.length); i++) {
        const row = data[i];
        if (row && row.some(cell => cell && cell.toString().includes('보리고래'))) {
            console.log(`\n발견! 행 ${i + 1}:`);
            row.forEach((cell, j) => {
                if (cell) {
                    console.log(`  열 ${j}: ${cell}`);
                }
            });
            break;
        }
    }

} catch (error) {
    console.error('오류:', error.message);
}
