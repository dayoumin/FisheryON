const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

// MBRIS Excel 파일명
const EXCEL_FILE = '2025년 국가 해양수산생물 종목록집.xlsx';

function analyzeMbrisSpecies() {
    console.log('=== MBRIS 종 목록 시트 분석 ===\n');

    const filePath = path.join(__dirname, '..', '..', 'data', 'mbris-raw', EXCEL_FILE);

    if (!fs.existsSync(filePath)) {
        console.log(`❌ 파일을 찾을 수 없습니다: ${filePath}`);
        return;
    }

    console.log(`✅ 파일 발견: ${filePath}\n`);

    try {
        const workbook = xlsx.readFile(filePath);

        console.log('📋 사용 가능한 시트:');
        workbook.SheetNames.forEach((name, index) => {
            console.log(`  ${index + 1}. ${name}`);
        });

        // "해양기록종" 시트 분석
        const sheetName = '해양기록종';
        if (!workbook.SheetNames.includes(sheetName)) {
            console.log(`\n❌ "${sheetName}" 시트를 찾을 수 없습니다.`);
            return;
        }

        console.log(`\n📊 분석 중: "${sheetName}" 시트\n`);
        const worksheet = workbook.Sheets[sheetName];

        // 시트를 JSON으로 변환
        const data = xlsx.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: null,
            raw: false
        });

        console.log(`📑 총 행 수: ${data.length}`);

        // 처음 10행 출력
        console.log('\n🔍 처음 10행 데이터:\n');
        for (let i = 0; i < Math.min(10, data.length); i++) {
            console.log(`[행 ${i + 1}]`);
            const row = data[i];
            if (row && Array.isArray(row)) {
                row.forEach((cell, colIndex) => {
                    if (cell !== null && cell !== undefined && cell !== '') {
                        console.log(`  열 ${colIndex}: ${String(cell).substring(0, 80)}`);
                    }
                });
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
            console.log('\n⚠️  헤더 행을 자동으로 찾지 못했습니다. 첫 번째 행을 헤더로 가정합니다.');
            headerRowIndex = 0;
        }

        const headers = data[headerRowIndex];
        console.log('\n📝 헤더 컬럼:');
        headers.forEach((header, index) => {
            if (header) {
                console.log(`  열 ${index}: "${header}"`);
            }
        });

        // 데이터 샘플 (헤더 다음 5행)
        console.log('\n📄 데이터 샘플 (헤더 다음 5행):\n');
        for (let sampleIdx = 1; sampleIdx <= 5; sampleIdx++) {
            if (data[headerRowIndex + sampleIdx]) {
                console.log(`--- 샘플 ${sampleIdx} (행 ${headerRowIndex + sampleIdx + 1}) ---`);
                const sampleRow = data[headerRowIndex + sampleIdx];
                headers.forEach((header, index) => {
                    if (header && sampleRow[index]) {
                        console.log(`  ${header}: ${sampleRow[index]}`);
                    }
                });
                console.log('');
            }
        }

        // 컬럼별 통계
        console.log('\n📊 컬럼별 데이터 통계 (처음 1000행 분석):\n');
        const maxRows = Math.min(1000, data.length);
        const totalDataRows = maxRows - headerRowIndex - 1;

        const columnStats = {};
        headers.forEach((header, colIndex) => {
            if (!header) return;

            let nonEmptyCount = 0;
            let uniqueValues = new Set();
            let sampleValues = [];

            for (let rowIdx = headerRowIndex + 1; rowIdx < maxRows; rowIdx++) {
                const value = data[rowIdx]?.[colIndex];
                if (value !== null && value !== undefined && value !== '') {
                    nonEmptyCount++;
                    uniqueValues.add(String(value));
                    if (sampleValues.length < 5) {
                        sampleValues.push(String(value).substring(0, 50));
                    }
                }
            }

            columnStats[header] = {
                colIndex,
                nonEmptyCount,
                fillRate: ((nonEmptyCount / totalDataRows) * 100).toFixed(1),
                uniqueCount: uniqueValues.size,
                samples: sampleValues
            };
        });

        Object.entries(columnStats)
            .sort((a, b) => b[1].nonEmptyCount - a[1].nonEmptyCount)
            .forEach(([header, stats]) => {
                console.log(`"${header}" (열 ${stats.colIndex})`);
                console.log(`  데이터 비율: ${stats.fillRate}% (${stats.nonEmptyCount}/${totalDataRows})`);
                console.log(`  고유값 수: ${stats.uniqueCount}`);
                console.log(`  샘플: ${stats.samples.join(', ')}`);
                console.log('');
            });

        // 컬럼 매핑 제안
        console.log('\n💡 MBRIS → Supabase 컬럼 매핑 제안:\n');
        console.log('const COLUMN_MAPPING = {');

        const mappingHints = {
            '학명': 'scientific_name',
            'Scientific': 'scientific_name',
            '국명': 'korean_name',
            'Korean': 'korean_name',
            '영명': 'english_name',
            'English': 'english_name',
            '계': 'kingdom',
            'Kingdom': 'kingdom',
            '문': 'phylum',
            'Phylum': 'phylum',
            '강': 'class',
            'Class': 'class',
            '목': 'order',
            'Order': 'order',
            '과': 'family',
            'Family': 'family',
            '속': 'genus',
            'Genus': 'genus',
            '종': 'species',
            'Species': 'species',
            '저자': 'author',
            'Author': 'author',
            '연도': 'year',
            'Year': 'year',
            '출처': 'source',
            'Source': 'source',
            '비고': 'remarks',
            'Remarks': 'remarks',
            'No': 'id',
            '번호': 'id',
            '순번': 'id'
        };

        headers.forEach((header, index) => {
            if (!header) return;

            let suggestedMapping = null;
            for (const [keyword, mapping] of Object.entries(mappingHints)) {
                if (String(header).includes(keyword)) {
                    suggestedMapping = mapping;
                    break;
                }
            }

            if (suggestedMapping) {
                console.log(`  '${header}': '${suggestedMapping}', // 열 ${index}`);
            } else {
                console.log(`  '${header}': 'unknown_${index}', // 열 ${index} - 확인 필요`);
            }
        });

        console.log('};');

        console.log(`\n📈 총 데이터 건수: ${data.length - headerRowIndex - 1}행 (헤더 제외)`);

        console.log('\n✅ 분석 완료!');
        console.log('\n다음 단계:');
        console.log('1. 컬럼 매핑 확인 및 수정');
        console.log('2. convertMbrisToJson.js 스크립트 작성');
        console.log('3. Supabase migration 파일 작성');

    } catch (error) {
        console.error('❌ Excel 파일 분석 중 오류:', error);
        console.error(error.stack);
    }
}

// 스크립트 실행
if (require.main === module) {
    analyzeMbrisSpecies();
}

module.exports = { analyzeMbrisSpecies };
