const xlsx = require('xlsx');
const path = require('path');

const EXCEL_FILE = path.join(__dirname, 'data', '2024년 국가생물종목록_v1.2.xlsx');

console.log('포유류 시트 확인 중...\n');

try {
    const workbook = xlsx.readFile(EXCEL_FILE);
    const mammalSheet = workbook.Sheets['포유류'];

    if (!mammalSheet) {
        console.log('포유류 시트를 찾을 수 없습니다.');
        return;
    }

    const data = xlsx.utils.sheet_to_json(mammalSheet, { header: 1, defval: null });

    // 헤더 찾기
    let headerRow = null;
    for (let i = 0; i < 10; i++) {
        if (data[i] && data[i].length > 5) {
            headerRow = i;
            console.log(`헤더 행: ${i + 1}`);
            console.log('헤더 목록:');
            data[i].forEach((header, j) => {
                if (header) {
                    console.log(`  열 ${j}: ${header}`);
                }
            });
            break;
        }
    }

    // 보리고래 찾기
    console.log('\n보리고래 찾는 중...');
    for (let i = headerRow + 1; i < data.length; i++) {
        const row = data[i];
        if (row && row.some(cell => cell && cell.toString().includes('보리고래'))) {
            console.log(`\n✅ 발견! 행 ${i + 1}:`);
            data[headerRow].forEach((header, j) => {
                if (row[j]) {
                    console.log(`  ${header || `열${j}`}: ${row[j]}`);
                }
            });
            break;
        }
    }

    // 대왕고래도 확인
    console.log('\n대왕고래 찾는 중...');
    for (let i = headerRow + 1; i < data.length; i++) {
        const row = data[i];
        if (row && row.some(cell => cell && cell.toString().includes('대왕고래'))) {
            console.log(`\n✅ 발견! 행 ${i + 1}:`);
            data[headerRow].forEach((header, j) => {
                if (row[j]) {
                    console.log(`  ${header || `열${j}`}: ${row[j]}`);
                }
            });
            break;
        }
    }

} catch (error) {
    console.error('오류:', error.message);
}
