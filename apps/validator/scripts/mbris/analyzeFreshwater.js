const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

// MBRIS Excel 파일명
const EXCEL_FILE = '2025년 국가 해양수산생물 종목록집.xlsx';

function analyzeFreshwaterSheet() {
    console.log('=== 담수기록종 시트 상세 분석 ===\n');

    const filePath = path.join(__dirname, '..', '..', 'data', 'mbris-raw', EXCEL_FILE);

    if (!fs.existsSync(filePath)) {
        console.log(`❌ 파일을 찾을 수 없습니다: ${filePath}`);
        return;
    }

    console.log(`✅ 파일 발견: ${filePath}\n`);

    try {
        const workbook = xlsx.readFile(filePath);
        const sheetName = '담수기록종';

        if (!workbook.SheetNames.includes(sheetName)) {
            console.log(`❌ "${sheetName}" 시트를 찾을 수 없습니다.`);
            return;
        }

        console.log(`📊 분석 중: "${sheetName}" 시트\n`);
        const worksheet = workbook.Sheets[sheetName];

        // 시트를 JSON으로 변환
        const data = xlsx.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: null,
            raw: false
        });

        console.log(`📑 총 행 수: ${data.length}`);

        // 처음 30행 출력 (구조 파악)
        console.log('\n🔍 처음 30행 데이터:\n');
        for (let i = 0; i < Math.min(30, data.length); i++) {
            console.log(`[행 ${i + 1}]`);
            const row = data[i];
            if (row && Array.isArray(row)) {
                const nonEmptyCells = row.filter(cell => cell !== null && cell !== undefined && cell !== '');
                console.log(`  비어있지 않은 셀: ${nonEmptyCells.length}개`);

                row.forEach((cell, colIndex) => {
                    if (cell !== null && cell !== undefined && cell !== '') {
                        console.log(`  열 ${colIndex}: ${String(cell).substring(0, 80)}`);
                    }
                });
            } else {
                console.log('  (빈 행)');
            }
            console.log('');
        }

        // 헤더 찾기
        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(20, data.length); i++) {
            const row = data[i];
            if (row) {
                const hasScientificName = row.some(cell =>
                    cell && (String(cell).includes('학명') || String(cell).includes('Scientific'))
                );
                const hasKoreanName = row.some(cell =>
                    cell && String(cell).includes('국명')
                );

                if (hasScientificName || hasKoreanName) {
                    headerRowIndex = i;
                    console.log(`\n✅ 헤더 행 발견: 행 ${i + 1}`);
                    break;
                }
            }
        }

        if (headerRowIndex === -1) {
            console.log('\n⚠️  헤더 행을 자동으로 찾지 못했습니다.');
            headerRowIndex = 1; // 기본값
        }

        const headers = data[headerRowIndex];
        console.log('\n📝 헤더 컬럼:');
        if (headers) {
            headers.forEach((header, index) => {
                if (header) {
                    console.log(`  열 ${index}: "${header}"`);
                }
            });
        }

        // 실제 데이터 행 수 계산
        let dataRowCount = 0;
        let emptyRowCount = 0;
        let validDataCount = 0;

        for (let i = headerRowIndex + 1; i < data.length; i++) {
            const row = data[i];
            if (!row || row.length === 0) {
                emptyRowCount++;
                continue;
            }

            const nonEmptyCells = row.filter(cell => cell !== null && cell !== undefined && cell !== '');
            if (nonEmptyCells.length === 0) {
                emptyRowCount++;
                continue;
            }

            dataRowCount++;

            // 학명이 있는지 확인 (열 28 또는 다른 위치)
            const scientificName = row[28]; // 해양기록종과 동일한 위치
            if (scientificName && scientificName.trim() !== '') {
                validDataCount++;

                // 처음 10개의 유효 데이터 샘플 출력
                if (validDataCount <= 10) {
                    console.log(`\n[유효 데이터 ${validDataCount}]`);
                    headers.forEach((header, index) => {
                        if (header && row[index]) {
                            console.log(`  ${header}: ${row[index]}`);
                        }
                    });
                }
            }
        }

        console.log(`\n\n📊 통계:`);
        console.log(`  - 총 행 수: ${data.length}`);
        console.log(`  - 헤더 행: ${headerRowIndex + 1}`);
        console.log(`  - 헤더 이후 행 수: ${data.length - headerRowIndex - 1}`);
        console.log(`  - 비어있지 않은 행: ${dataRowCount}`);
        console.log(`  - 빈 행: ${emptyRowCount}`);
        console.log(`  - 학명이 있는 유효 데이터: ${validDataCount}`);

        console.log(`\n❓ 문제 분석:`);
        if (validDataCount < 50) {
            console.log(`  - 담수기록종이 ${validDataCount}종만 있는 것은 비정상적입니다.`);
            console.log(`  - 가능한 원인:`);
            console.log(`    1. 헤더 행 위치가 잘못 감지됨`);
            console.log(`    2. 학명 컬럼 위치가 다름`);
            console.log(`    3. 시트에 실제로 데이터가 적음`);
            console.log(`    4. 데이터 형식이 해양기록종과 다름`);
        }

    } catch (error) {
        console.error('❌ Excel 파일 분석 중 오류:', error);
        console.error(error.stack);
    }
}

// 스크립트 실행
if (require.main === module) {
    analyzeFreshwaterSheet();
}

module.exports = { analyzeFreshwaterSheet };
