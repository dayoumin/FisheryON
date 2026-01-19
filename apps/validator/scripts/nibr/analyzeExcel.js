const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

// Excel 파일 경로 - 사용자가 제공한 파일명
const EXCEL_FILE = '2024년 국가생물종목록_v1.2.xlsx';

function analyzeExcelStructure() {
    console.log('=== Excel 파일 구조 분석 ===\n');
    
    // 여러 가능한 경로 확인
    const possiblePaths = [
        path.join(__dirname, 'data', EXCEL_FILE),
        path.join(__dirname, EXCEL_FILE),
        path.join('C:\\Users\\' + process.env.USERNAME + '\\Downloads', EXCEL_FILE),
        path.join('C:\\Users\\' + process.env.USERNAME + '\\Desktop', EXCEL_FILE),
        path.join('D:\\', EXCEL_FILE),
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
        console.log('❌ Excel 파일을 찾을 수 없습니다.');
        console.log('\n다음 경로 중 하나에 파일을 저장해주세요:');
        possiblePaths.forEach(p => console.log(`  - ${p}`));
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
        
        // "전체 종" 시트 찾기
        const targetSheetName = workbook.SheetNames.find(name => 
            name.includes('전체') || name.includes('61,230') || name.includes('전체 종')
        );
        
        if (!targetSheetName) {
            console.log('\n⚠️  "전체 종" 시트를 찾을 수 없습니다.');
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
        console.log('\n🔍 처음 3행 데이터 (구조 파악용):');
        
        for (let i = 0; i < Math.min(3, data.length); i++) {
            console.log(`\n[행 ${i + 1}]`);
            const row = data[i];
            if (row && Array.isArray(row)) {
                row.forEach((cell, colIndex) => {
                    if (cell !== null && cell !== undefined && cell !== '') {
                        console.log(`  열 ${colIndex}: ${String(cell).substring(0, 50)}${String(cell).length > 50 ? '...' : ''}`);
                    }
                });
            }
        }
        
        // 헤더 추정 (첫 번째 데이터가 있는 행)
        let headerRowIndex = 0;
        for (let i = 0; i < Math.min(10, data.length); i++) {
            const row = data[i];
            if (row && row.filter(cell => cell !== null && cell !== undefined && cell !== '').length > 5) {
                headerRowIndex = i;
                break;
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
        
        // 실제 데이터 샘플 (헤더 다음 행)
        if (data[headerRowIndex + 1]) {
            console.log(`\n📄 데이터 샘플 (행 ${headerRowIndex + 2}):`);
            const sampleRow = data[headerRowIndex + 1];
            headers.forEach((header, index) => {
                if (header && sampleRow[index]) {
                    console.log(`  ${header}: ${sampleRow[index]}`);
                }
            });
        }
        
        // 컬럼 매핑 제안
        console.log('\n💡 컬럼 매핑 제안:');
        const columnMapping = {
            '순번': 'id',
            '개체': null,
            '포유류': 'class_detail',
            '조류': 'class_detail',
            'Chordata': 'phylum',
            '척삭동물문': 'phylum',
            'Mammalia': 'class',
            '포유동물강': 'class',
            'Cetacea': 'order',
            '고래목': 'order_korean',
            'Delphinidae': 'family',
            '돌고래과': 'family_korean',
            'Delphinus': 'genus',
            'Delphinus delphis': 'scientific_name',
            '참고래': 'korean_name',
            '학명': 'scientific_name',
            '국명': 'korean_name',
            '과명': 'family',
            '목명': 'order',
            '강명': 'class',
            '문명': 'phylum',
            '계명': 'kingdom'
        };
        
        headers.forEach((header, index) => {
            if (header) {
                const mappedName = Object.keys(columnMapping).find(key => 
                    header.includes(key) || key.includes(header)
                );
                if (mappedName) {
                    console.log(`  열 ${index} "${header}" → ${columnMapping[mappedName] || 'skip'}`);
                }
            }
        });
        
        console.log('\n✅ 분석 완료!');
        console.log('다음 단계: downloadNibrData.js 파일을 수정하여 올바른 컬럼 매핑 적용');
        
    } catch (error) {
        console.error('Excel 파일 분석 중 오류:', error);
    }
}

// 스크립트 실행
if (require.main === module) {
    analyzeExcelStructure();
}

module.exports = { analyzeExcelStructure };