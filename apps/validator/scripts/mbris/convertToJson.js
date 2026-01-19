const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

// MBRIS Excel 파일명
const EXCEL_FILE = '2025년 국가 해양수산생물 종목록집.xlsx';

/**
 * MBRIS Excel 파일을 JSON으로 변환
 * - 해양기록종
 * - 담수기록종
 */
function convertMbrisToJson() {
    console.log('=== MBRIS Excel → JSON 변환 시작 ===\n');

    const filePath = path.join(__dirname, '..', '..', 'data', 'mbris-raw', EXCEL_FILE);

    if (!fs.existsSync(filePath)) {
        console.error(`❌ 파일을 찾을 수 없습니다: ${filePath}`);
        return;
    }

    console.log(`✅ 파일 로드: ${filePath}\n`);

    try {
        const workbook = xlsx.readFile(filePath);
        const allSpecies = [];

        // 처리할 시트: 해양기록종, 담수기록종
        const sheetsToProcess = ['해양기록종', '담수기록종'];

        sheetsToProcess.forEach(sheetName => {
            if (!workbook.SheetNames.includes(sheetName)) {
                console.warn(`⚠️  "${sheetName}" 시트를 찾을 수 없습니다. 건너뜁니다.`);
                return;
            }

            console.log(`📊 처리 중: "${sheetName}" 시트`);

            const worksheet = workbook.Sheets[sheetName];
            const data = xlsx.utils.sheet_to_json(worksheet, {
                header: 1,
                defval: null,
                raw: false
            });

            // 헤더 행 찾기
            let headerRowIndex = -1;
            for (let i = 0; i < Math.min(10, data.length); i++) {
                const row = data[i];
                if (row && row.some(cell => cell && String(cell).includes('학명'))) {
                    headerRowIndex = i;
                    break;
                }
            }

            if (headerRowIndex === -1) {
                console.warn(`  ⚠️  헤더 행을 찾을 수 없습니다. 기본값 사용.`);
                headerRowIndex = 1;
            }

            const headers = data[headerRowIndex];
            console.log(`  - 총 행 수: ${data.length}`);
            console.log(`  - 헤더 행: ${headerRowIndex + 1}`);

            // 컬럼 인덱스를 동적으로 찾기 (시트마다 구조가 다름)
            const COL_INDEX = {};
            const headerMapping = {
                '대관리': 'CATEGORY_MAJOR',
                '소관리': 'CATEGORY_MINOR',
                'Kingdom': 'KINGDOM',
                '계': 'KINGDOM_KR',
                'Phylum/Division': 'PHYLUM',
                '문': 'PHYLUM_KR',
                'Subphylum': 'SUBPHYLUM',
                '아문': 'SUBPHYLUM_KR',
                'Class': 'CLASS',
                '강': 'CLASS_KR',
                'Order': 'ORDER',
                '목': 'ORDER_KR',
                'Suborder': 'SUBORDER',
                '아목': 'SUBORDER_KR',
                'Infraorder': 'INFRAORDER',
                '하목': 'INFRAORDER_KR',
                'Superfamily': 'SUPERFAMILY',
                '상과': 'SUPERFAMILY_KR',
                'Family': 'FAMILY',
                '과': 'FAMILY_KR',
                'Subfamily': 'SUBFAMILY',
                '아과': 'SUBFAMILY_KR',
                'Genus': 'GENUS',
                '속': 'GENUS_KR',
                'Subgenus': 'SUBGENUS',
                '아속': 'SUBGENUS_KR',
                'Species': 'SPECIES',
                '종': 'SPECIES_KR',
                '학명': 'SCIENTIFIC_NAME',
                '국명': 'KOREAN_NAME',
                '명명법': 'AUTHOR',
                '기록종': 'RECORD_TYPE',
                '국립해양생물자원관': 'MABIK',
                '기탁등록보존기관': 'DEPOSIT',
                '국립수산과학원': 'NIFS'
            };

            // 헤더에서 컬럼 인덱스 매핑
            headers.forEach((header, index) => {
                if (header && headerMapping[header.trim()]) {
                    COL_INDEX[headerMapping[header.trim()]] = index;
                }
            });

            console.log(`  - 매핑된 컬럼 수: ${Object.keys(COL_INDEX).length}`);

            // 데이터 파싱 (헤더 다음 행부터)
            let validCount = 0;
            let skippedCount = 0;

            for (let i = headerRowIndex + 1; i < data.length; i++) {
                const row = data[i];
                if (!row || row.length === 0) {
                    skippedCount++;
                    continue;
                }

                // 학명이 없으면 스킵
                const scientificName = row[COL_INDEX.SCIENTIFIC_NAME];
                if (!scientificName || scientificName.trim() === '') {
                    skippedCount++;
                    continue;
                }

                // 명명법(author)에서 연도 추출 시도
                let author = row[COL_INDEX.AUTHOR] || null;
                let year = null;
                if (author) {
                    // 연도 패턴: 4자리 숫자
                    const yearMatch = author.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/);
                    if (yearMatch) {
                        year = parseInt(yearMatch[1]);
                    }
                }

                const speciesData = {
                    korean_name: row[COL_INDEX.KOREAN_NAME] || null,
                    scientific_name: scientificName,
                    kingdom: row[COL_INDEX.KINGDOM] || null,
                    kingdom_kr: row[COL_INDEX.KINGDOM_KR] || null,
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
                    author: author,
                    year: year,
                    record_type: sheetName, // 해양기록종 또는 담수기록종
                    category_major: row[COL_INDEX.CATEGORY_MAJOR] || null,
                    category_minor: row[COL_INDEX.CATEGORY_MINOR] || null,
                    // 보유기관 정보 (1, 2, 3으로 표시)
                    has_mabik: row[COL_INDEX.MABIK] === '1',
                    has_deposit: row[COL_INDEX.DEPOSIT] === '2',
                    has_nifs: row[COL_INDEX.NIFS] === '3',
                    source: 'MBRIS',
                    created_at: new Date().toISOString()
                };

                allSpecies.push(speciesData);
                validCount++;
            }

            console.log(`  ✅ 처리 완료: ${validCount}종 (스킵: ${skippedCount})`);
        });

        // 결과 저장
        const outputDir = path.join(__dirname, 'data');
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const outputPath = path.join(outputDir, 'mbris_species.json');

        const output = {
            metadata: {
                source: 'MBRIS',
                sourceFile: EXCEL_FILE,
                createdAt: new Date().toISOString(),
                totalSpecies: allSpecies.length,
                marineSpecies: allSpecies.filter(s => s.record_type === '해양기록종').length,
                freshwaterSpecies: allSpecies.filter(s => s.record_type === '담수기록종').length
            },
            species: allSpecies
        };

        fs.writeFileSync(outputPath, JSON.stringify(output, null, 2), 'utf-8');

        console.log(`\n✅ JSON 변환 완료!`);
        console.log(`  - 출력 파일: ${outputPath}`);
        console.log(`  - 총 종 수: ${allSpecies.length}`);
        console.log(`  - 해양기록종: ${output.metadata.marineSpecies}`);
        console.log(`  - 담수기록종: ${output.metadata.freshwaterSpecies}`);
        console.log(`  - 파일 크기: ${(fs.statSync(outputPath).size / 1024 / 1024).toFixed(2)} MB`);

        // 국명-학명 매핑 생성 (korean-names.json과 유사)
        const koreanMapping = {};
        const scientificMapping = {};

        allSpecies.forEach(species => {
            if (species.korean_name && species.scientific_name) {
                koreanMapping[species.korean_name] = species.scientific_name;
                scientificMapping[species.scientific_name] = species.korean_name;
            }
        });

        const mappingOutput = {
            metadata: {
                source: 'MBRIS',
                createdAt: new Date().toISOString(),
                totalMappings: Object.keys(koreanMapping).length,
                bidirectional: true,
                koreanToScientificCount: Object.keys(koreanMapping).length,
                scientificToKoreanCount: Object.keys(scientificMapping).length
            },
            koreanToScientific: koreanMapping,
            scientificToKorean: scientificMapping
        };

        const mappingPath = path.join(outputDir, 'mbris_korean_names.json');
        fs.writeFileSync(mappingPath, JSON.stringify(mappingOutput, null, 2), 'utf-8');

        console.log(`\n✅ 국명-학명 매핑 생성 완료!`);
        console.log(`  - 출력 파일: ${mappingPath}`);
        console.log(`  - 매핑 수: ${mappingOutput.metadata.totalMappings}`);

        console.log(`\n다음 단계:`);
        console.log(`  1. Supabase migration 파일 작성`);
        console.log(`  2. uploadToSupabase.js 스크립트로 업로드`);
        console.log(`  3. mbrisValidator.ts 구현`);

    } catch (error) {
        console.error('❌ 변환 중 오류 발생:', error);
        console.error(error.stack);
    }
}

// 스크립트 실행
if (require.main === module) {
    convertMbrisToJson();
}

module.exports = { convertMbrisToJson };
