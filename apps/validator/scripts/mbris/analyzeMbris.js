const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

// MBRIS Excel 파일명
const EXCEL_FILE = '2025년 국가 해양수산생물 종목록집.xlsx';

function analyzeMbrisStructure() {
    console.log('=== MBRIS Excel 파일 구조 분석 ===\n');

    // 여러 가능한 경로 확인
    const possiblePaths = [
        path.join(__dirname, '..', '..', 'data', 'mbris-raw', EXCEL_FILE),
        path.join(__dirname, 'data', EXCEL_FILE),
        path.join(__dirname, EXCEL_FILE),
        path.join('C:\\Users\\' + process.env.USERNAME + '\\Downloads', EXCEL_FILE),
        path.join('C:\\Users\\' + process.env.USERNAME + '\\Desktop', EXCEL_FILE),
        EXCEL_FILE
    ];

    let filePath = null;
    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            filePath = p;
            console.log(`✅ 파일 발견: ${p}`);
            break;
        }
    }

    if (!filePath) {
        console.log('❌ MBRIS Excel 파일을 찾을 수 없습니다.');
        console.log('\n다음 경로 중 하나에 파일을 저장해주세요:');
        possiblePaths.forEach(p => console.log(`  - ${p}`));
        console.log('\n또는 data/mbris-raw/ 디렉토리에 파일을 넣어주세요.');
        return;
    }

    try {
        // Excel 파일 읽기
        const workbook = xlsx.readFile(filePath);

        // 시트 목록 출력
        console.log('\n📋 시트 목록:');
        workbook.SheetNames.forEach((name, index) => {
            console.log(`  ${index + 1}. ${name}`);
        });

        // 메인 데이터 시트 찾기 (전체, 목록, List 등의 키워드)
        const targetSheetName = workbook.SheetNames.find(name =>
            name.includes('전체') ||
            name.includes('목록') ||
            name.includes('List') ||
            name.includes('Sheet1')
        );

        if (!targetSheetName) {
            console.log('\n⚠️  메인 데이터 시트를 찾을 수 없습니다.');
            console.log('첫 번째 시트를 분석합니다...');
        }

        const sheetName = targetSheetName || workbook.SheetNames[0];
        console.log(`\n📊 분석할 시트: "${sheetName}"`);

        const worksheet = workbook.Sheets[sheetName];

        // 시트를 JSON으로 변환 (헤더 포함)
        const data = xlsx.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: null,
            raw: false
        });

        // 첫 몇 행 출력하여 구조 파악
        console.log(`\n📑 데이터 행 수: ${data.length}`);
        console.log('\n🔍 처음 5행 데이터 (구조 파악용):');

        for (let i = 0; i < Math.min(5, data.length); i++) {
            console.log(`\n[행 ${i + 1}]`);
            const row = data[i];
            if (row && Array.isArray(row)) {
                row.forEach((cell, colIndex) => {
                    if (cell !== null && cell !== undefined && cell !== '') {
                        console.log(`  열 ${colIndex}: ${String(cell).substring(0, 80)}${String(cell).length > 80 ? '...' : ''}`);
                    }
                });
            }
        }

        // 헤더 추정 (첫 번째 데이터가 있는 행)
        let headerRowIndex = 0;
        for (let i = 0; i < Math.min(10, data.length); i++) {
            const row = data[i];
            if (row && row.filter(cell => cell !== null && cell !== undefined && cell !== '').length > 5) {
                // "학명", "국명" 같은 키워드가 있는지 확인
                const hasScientificName = row.some(cell =>
                    cell && String(cell).includes('학명')
                );
                const hasKoreanName = row.some(cell =>
                    cell && String(cell).includes('국명')
                );

                if (hasScientificName || hasKoreanName) {
                    headerRowIndex = i;
                    break;
                }
            }
        }

        console.log(`\n📝 헤더 행 (행 ${headerRowIndex + 1}):`);
        const headers = data[headerRowIndex];
        if (headers) {
            headers.forEach((header, index) => {
                if (header) {
                    console.log(`  열 ${index}: ${header}`);
                }
            });
        }

        // 실제 데이터 샘플 (헤더 다음 행 3개)
        console.log(`\n📄 데이터 샘플 (헤더 다음 3행):`);
        for (let sampleIdx = 1; sampleIdx <= 3; sampleIdx++) {
            if (data[headerRowIndex + sampleIdx]) {
                console.log(`\n--- 샘플 ${sampleIdx} (행 ${headerRowIndex + sampleIdx + 1}) ---`);
                const sampleRow = data[headerRowIndex + sampleIdx];
                headers.forEach((header, index) => {
                    if (header && sampleRow[index]) {
                        console.log(`  ${header}: ${sampleRow[index]}`);
                    }
                });
            }
        }

        // 컬럼 통계
        console.log('\n📊 컬럼별 통계 (처음 100행 분석):');
        const columnStats = {};
        const maxRows = Math.min(100, data.length);

        headers.forEach((header, colIndex) => {
            if (!header) return;

            let nonEmptyCount = 0;
            let sampleValues = new Set();

            for (let rowIdx = headerRowIndex + 1; rowIdx < maxRows; rowIdx++) {
                const value = data[rowIdx]?.[colIndex];
                if (value !== null && value !== undefined && value !== '') {
                    nonEmptyCount++;
                    if (sampleValues.size < 3) {
                        sampleValues.add(String(value).substring(0, 30));
                    }
                }
            }

            columnStats[header] = {
                colIndex,
                nonEmptyCount,
                fillRate: ((nonEmptyCount / (maxRows - headerRowIndex - 1)) * 100).toFixed(1),
                samples: Array.from(sampleValues)
            };
        });

        Object.entries(columnStats)
            .sort((a, b) => b[1].nonEmptyCount - a[1].nonEmptyCount)
            .forEach(([header, stats]) => {
                console.log(`\n  "${header}"`);
                console.log(`    - 열 번호: ${stats.colIndex}`);
                console.log(`    - 데이터 비율: ${stats.fillRate}% (${stats.nonEmptyCount}/${maxRows - headerRowIndex - 1})`);
                console.log(`    - 샘플: ${stats.samples.join(', ')}`);
            });

        // 컬럼 매핑 제안
        console.log('\n💡 MBRIS → Supabase 컬럼 매핑 제안:');
        console.log('\n다음 정보를 바탕으로 convertToJson.js를 작성하세요:');
        console.log('```javascript');
        console.log('const COLUMN_MAPPING = {');

        const mappingHints = {
            '학명': 'scientific_name',
            '국명': 'korean_name',
            '영명': 'english_name',
            '계': 'kingdom',
            '문': 'phylum',
            '강': 'class',
            '목': 'order',
            '과': 'family',
            '속': 'genus',
            '종': 'species',
            '분류': 'classification',
            '출처': 'source',
            '비고': 'remarks',
            'No': 'row_number',
            '번호': 'row_number'
        };

        headers.forEach((header, index) => {
            if (!header) return;

            let suggestedMapping = 'unknown';
            for (const [keyword, mapping] of Object.entries(mappingHints)) {
                if (String(header).includes(keyword)) {
                    suggestedMapping = mapping;
                    break;
                }
            }

            console.log(`  '${header}': '${suggestedMapping}', // 열 ${index}`);
        });

        console.log('};');
        console.log('```');

        // 총 데이터 건수
        const totalDataRows = data.length - headerRowIndex - 1;
        console.log(`\n📈 총 데이터 건수: ${totalDataRows}행 (헤더 제외)`);

        console.log('\n✅ 분석 완료!');
        console.log('\n다음 단계:');
        console.log('1. 위 컬럼 매핑을 확인하여 convertToJson.js 파일 작성');
        console.log('2. Supabase migration 파일 작성 (mbris_species 테이블)');
        console.log('3. JSON 변환 후 Supabase 업로드');

    } catch (error) {
        console.error('❌ Excel 파일 분석 중 오류:', error);
        console.error(error.stack);
    }
}

// 스크립트 실행
if (require.main === module) {
    analyzeMbrisStructure();
}

module.exports = { analyzeMbrisStructure };
