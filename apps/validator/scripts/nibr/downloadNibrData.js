const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

// 파일명 설정
const EXCEL_FILE = '2024년 국가생물종목록_v1.2.xlsx';

function parseExcelFile() {
    console.log('Excel 파일 파싱 중...');
    
    // 프로젝트 루트의 Excel 파일 읽기
    const filePath = path.join(__dirname, '..', '..', EXCEL_FILE);
    
    if (!fs.existsSync(filePath)) {
        console.error(`❌ 파일을 찾을 수 없습니다: ${filePath}`);
        return [];
    }
    
    const workbook = xlsx.readFile(filePath);
    
    // "61,230종" 시트 찾기 (전체 종 목록)
    const targetSheetName = workbook.SheetNames.find(name => 
        name.includes('61,230') || name.includes('전체')
    ) || '61,230종';
    
    console.log(`📊 처리할 시트: "${targetSheetName}"`);
    
    const worksheet = workbook.Sheets[targetSheetName];
    
    // Excel to JSON (헤더 포함)
    const data = xlsx.utils.sheet_to_json(worksheet, { 
        header: 1,
        defval: null,
        raw: false 
    });
    
    // 실제 데이터는 3번째 행부터 시작 (0-indexed로 2)
    // 컬럼 인덱스 (Excel 구조 분석 결과 기반)
    const COL_INDEX = {
        KTSN: 0,           // 국가생물종목록 ID
        NO: 1,             // 순번
        GROUP: 2,          // 관리분류군 (포유류, 조류 등)
        PHYLUM: 3,         // 문(영문)
        PHYLUM_KR: 4,      // 문(국문)
        CLASS: 5,          // 강(영문)
        CLASS_KR: 6,       // 강(국문)
        ORDER: 7,          // 목(영문)
        ORDER_KR: 8,       // 목(국문)
        FAMILY: 9,         // 과(영문)
        FAMILY_KR: 10,     // 과(국문)
        GENUS: 11,         // 속(영문)
        GENUS_KR: 12,      // 속(국문)
        SPECIES: 15,       // 종명
        SPECIES_KR: 16,    // 종국명
        SCIENTIFIC_NAME: 26, // 학명
        AUTHOR: 27,        // 명명자
        YEAR: 28,          // 명명년도
        KOREAN_NAME: 29,   // 대표국명
        DETAIL_URL: 30     // 상세정보 URL
    };
    
    // 데이터 파싱
    const species = [];
    for (let i = 2; i < data.length; i++) { // 3번째 행부터 시작
        const row = data[i];
        if (!row || row.length === 0) continue;
        
        // 학명이나 국명이 없으면 스킵
        if (!row[COL_INDEX.SCIENTIFIC_NAME] && !row[COL_INDEX.KOREAN_NAME]) {
            continue;
        }
        
        const speciesData = {
            ktsn: row[COL_INDEX.KTSN] || null,
            no: row[COL_INDEX.NO] || null,
            group_name: row[COL_INDEX.GROUP] || null,
            korean_name: row[COL_INDEX.KOREAN_NAME] || null,
            scientific_name: row[COL_INDEX.SCIENTIFIC_NAME] || null,
            english_name: null, // Excel에 영명 컬럼이 없음
            kingdom: null, // 계 정보가 명시적으로 없음
            phylum: row[COL_INDEX.PHYLUM] || null,
            phylum_kr: row[COL_INDEX.PHYLUM_KR] || null,
            class: row[COL_INDEX.CLASS] || null,
            class_kr: row[COL_INDEX.CLASS_KR] || null,
            order: row[COL_INDEX.ORDER] || null,
            order_kr: row[COL_INDEX.ORDER_KR] || null,
            family: row[COL_INDEX.FAMILY] || null,
            family_kr: row[COL_INDEX.FAMILY_KR] || null,
            genus: row[COL_INDEX.GENUS] || null,
            genus_kr: row[COL_INDEX.GENUS_KR] || null,
            species: row[COL_INDEX.SPECIES] || null,
            species_kr: row[COL_INDEX.SPECIES_KR] || null,
            author: row[COL_INDEX.AUTHOR] || null,
            year: row[COL_INDEX.YEAR] ? parseInt(row[COL_INDEX.YEAR]) : null,
            detail_url: row[COL_INDEX.DETAIL_URL] || null,
            source: 'NIBR',
            updated_at: new Date().toISOString()
        };
        
        // 관리분류군에서 특별 상태 추출
        speciesData.endemic = false;  // 고유종 여부 (별도 표시 필요)
        speciesData.protected = false; // 보호종 여부 (별도 표시 필요)
        speciesData.invasive = false;  // 외래종 여부 (별도 표시 필요)
        
        species.push(speciesData);
    }
    
    console.log(`✅ 총 ${species.length}개 종 데이터 파싱 완료`);
    return species;
}

async function saveToJson(species) {
    const outputPath = path.join(__dirname, 'data', 'nibr_species.json');
    
    fs.writeFileSync(outputPath, JSON.stringify(species, null, 2), 'utf8');
    console.log(`JSON 파일 저장 완료: ${outputPath}`);
    
    // 통계 출력
    const stats = {
        total: species.length,
        with_korean: species.filter(s => s.korean_name).length,
        with_english: species.filter(s => s.english_name).length,
        endemic: species.filter(s => s.endemic === 'Y').length,
        protected: species.filter(s => s.protected === 'Y').length,
        invasive: species.filter(s => s.invasive === 'Y').length
    };
    
    console.log('\n=== 데이터 통계 ===');
    console.log(`전체 종: ${stats.total}`);
    console.log(`한국명 있음: ${stats.with_korean}`);
    console.log(`영명 있음: ${stats.with_english}`);
    console.log(`고유종: ${stats.endemic}`);
    console.log(`보호종: ${stats.protected}`);
    console.log(`외래종: ${stats.invasive}`);
    
    return outputPath;
}

// 메인 함수
async function main() {
    try {
        console.log('=== 국립생물자원관 종목록 처리 시작 ===\n');
        console.log(`📁 파일: ${EXCEL_FILE}\n`);
        
        // 1. 파싱
        const species = parseExcelFile();
        
        if (species.length === 0) {
            console.log('처리할 데이터가 없습니다.');
            return;
        }
        
        // 2. JSON 저장
        await saveToJson(species);
        
        console.log('\n✅ 처리 완료!');
        console.log('다음 단계: uploadToSupabase.js 실행');
        
    } catch (error) {
        console.error('처리 중 오류 발생:', error);
        process.exit(1);
    }
}

// 스크립트 실행
if (require.main === module) {
    main();
}

module.exports = { parseExcelFile, saveToJson };