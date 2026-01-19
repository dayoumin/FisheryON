const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env.local') });

// Supabase 설정
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Supabase 환경 변수가 설정되지 않았습니다.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 법률 정보 매핑 데이터 (실제 법률 정보에 맞게 업데이트 필요)
const LEGAL_STATUS_MAPPINGS = {
    // 멸종위기종 (야생생물보호법)
    endangeredSpecies: [
        '호랑이', '표범', '반달가슴곰', '수달', '스라소니', '사향노루', 
        '대륙사슴', '노루', '고라니', '산양', '승냥이', '늑대', '여우',
        '오소리', '담비', '산달', '족제비', '수리부엉이', '참수리', '독수리',
        '흰꼬리수리', '검독수리', '황조롱이', '매', '소쩍새', '올빼미',
        '부엉이', '제비', '제비갈매기', '저어새', '황새', '백로', '왜가리',
        '해오라기', '뿔쇠오리', '고방오리', '흰쇠오리', '쇠기러기', '기러기',
        '고니', '흰기러기', '큰기러기', '쇠청둥오리', '청둥오리', '흰뺨검둥오리',
        '흰죽지오리', '바다오리', '바다제비', '슴새', '칼새', '제비칼새',
        '바다제비', '앵무새', '잣새', '십자매', '되새', '멧새', '참새', '제비',
        '개구리', '무당개구리', '금개구리', '맹꽁이', '두꺼비', '도룡뇽',
        '거북', '자라', '뱀', '구렁이', '살모사', '독사', '악어', '악어거북'
    ],
    
    // 국외반출승인 대상 (생물다양성보전법)
    exportRestricted: [
        '호랑이', '표범', '반달가슴곰', '수달', '스라소니', '사향노루',
        '대륙사슴', '노루', '고라니', '산양', '승냥이', '늑대', '여우',
        '오소리', '담비', '산달', '족제비', '수리부엉이', '참수리', '독수리',
        '흰꼬리수리', '검독수리', '황조롱이', '매', '소쩍새', '올빼미',
        '부엉이', '제비', '제비갈매기', '저어새', '황새', '백로', '왜가리',
        '해오라기', '뿔쇠오리', '고방오리', '흰쇠오리', '쇠기러기', '기러기',
        '고니', '흰기러기', '큰기러기', '쇠청둥오리', '청둥오리', '흰뺨검둥오리',
        '흰죽지오리', '바다오리', '바다제비', '슴새', '칼새', '제비칼새',
        '바다제비', '앵무새', '잣새', '십자매', '되새', '멧새', '참새', '제비',
        '개구리', '무당개구리', '금개구리', '맹꽁이', '두꺼비', '도룡뇽',
        '거북', '자라', '뱀', '구렁이', '살모사', '독사', '악어', '악어거북'
    ],
    
    // 해양보호생물 (해양생태계 보전 및 관리에 관한 법률)
    marineProtected: [
        '고래', '밍크고래', '보리고래', '브라이드고래', '흰긴수염고래',
        '긴수염고래', '혹등고래', '돌고래', '참돌고래', '들고양이고래',
        '들쇠고래', '참고래', '범고래', '향유고래', '큰돌고래', '흑백돌고래',
        '바다사자', '물개', '큰바다사자', '흰띠박이물범', '물범', '고리무늬물범',
        '바다표범', '수염바다표범', '바다거북', '장수거북', '녹색바다거북',
        '깝돌이바다거북', '머리거북', '가오리', '홍가오리', '전가오리',
        '매가오리', '쥐가오리', '나비가오리', '돌가오리', '살가오리',
        '상어', '고래상어', '백상아리', '흰수리상어', '청상아리', '귀상어',
        '고래상어', '돌연어', '문치', '방어', '전어', '정어리', '고등어',
        '꽁치', '갈치', '조피볼락', '쏨뱅이', '넙치', '가자미', '대구',
        '명태', '오징어', '문어', '게', '새우', '게', '소라', '전복',
        '미역', '다시마', '김', '파래', '톳', '모자반', '갈조류',
        '홍조류', '녹조류', '산호', '해면', '자포동물'
    ],
    
    // 천연기념물 (문화재보호법)
    naturalMonument: [
        '호랑이', '표범', '반달가슴곰', '수달', '스라소니', '사향노루',
        '대륙사슴', '노루', '고라니', '산양', '승냥이', '늑대', '여우',
        '오소리', '담비', '산달', '족제비', '수리부엉이', '참수리', '독수리',
        '흰꼬리수리', '검독수리', '황조롱이', '매', '소쩍새', '올빼미',
        '부엉이', '제비', '제비갈매기', '저어새', '황새', '백로', '왜가리',
        '해오라기', '뿔쇠오리', '고방오리', '흰쇠오리', '쇠기러기', '기러기',
        '고니', '흰기러기', '큰기러기', '쇠청둥오리', '청둥오리', '흰뺨검둥오리',
        '흰죽지오리', '바다오리', '바다제비', '슴새', '칼새', '제비칼새',
        '바다제비', '앵무새', '잣새', '십자매', '되새', '멧새', '참새', '제비',
        '개구리', '무당개구리', '금개구리', '맹꽁이', '두꺼비', '도룡뇽',
        '거북', '자라', '뱀', '구렁이', '살모사', '독사', '악어', '악어거북'
    ],
    
    // 야생생물보호법 대상 종
    wildlifeProtection: [
        '호랑이', '표범', '반달가슴곰', '수달', '스라소니', '사향노루',
        '대륙사슴', '노루', '고라니', '산양', '승냥이', '늑대', '여우',
        '오소리', '담비', '산달', '족제비', '수리부엉이', '참수리', '독수리',
        '흰꼬리수리', '검독수리', '황조롱이', '매', '소쩍새', '올빼미',
        '부엉이', '제비', '제비갈매기', '저어새', '황새', '백로', '왜가리',
        '해오라기', '뿔쇠오리', '고방오리', '흰쇠오리', '쇠기러기', '기러기',
        '고니', '흰기러기', '큰기러기', '쇠청둥오리', '청둥오리', '흰뺨검둥오리',
        '흰죽지오리', '바다오리', '바다제비', '슴새', '칼새', '제비칼새',
        '바다제비', '앵무새', '잣새', '십자매', '되새', '멧새', '참새', '제비',
        '개구리', '무당개구리', '금개구리', '맹꽁이', '두꺼비', '도룡뇽',
        '거북', '자라', '뱀', '구렁이', '살모사', '독사', '악어', '악어거북'
    ]
};

// 법률 참조 정보
const LEGAL_REFERENCES = {
    endangered_species: ['야생생물보호법', '멸종위기야생생물 보전 및 관리에 관한 법률'],
    export_restricted: ['생물다양성보전법', '생물자원의 국외반출승인 등에 관한 규정'],
    marine_protected: ['해양생태계 보전 및 관리에 관한 법률', '해양보호구역 관리에 관한 규정'],
    natural_monument: ['문화재보호법', '천연기념물 지정 및 관리에 관한 규정'],
    wildlife_protection: ['야생생물보호법', '야생생물 보호 및 관리에 관한 규정']
};

async function updateLegalStatus() {
    console.log('법률 관련 상태 정보 업데이트 시작...\n');
    
    try {
        // 1. 기존 데이터 조회
        const { data: species, error: fetchError } = await supabase
            .from('nibr_species')
            .select('id, korean_name, scientific_name')
            .order('id');
        
        if (fetchError) {
            console.error('데이터 조회 실패:', fetchError);
            return;
        }
        
        console.log(`총 ${species.length}개 종 데이터 조회 완료\n`);
        
        // 2. 법률 상태 정보 업데이트
        let updatedCount = 0;
        const BATCH_SIZE = 100;
        
        for (let i = 0; i < species.length; i += BATCH_SIZE) {
            const batch = species.slice(i, i + BATCH_SIZE);
            const updatePromises = batch.map(async (item) => {
                const updates = {};
                const legalReferences = [];
                let legalStatus = [];
                
                // 한국명 기반으로 법률 상태 확인
                const koreanName = item.korean_name?.trim() || '';
                if (!koreanName) return { id: item.id, updated: false };
                
                // 멸종위기종 확인
                if (LEGAL_STATUS_MAPPINGS.endangeredSpecies.some(name => koreanName.includes(name))) {
                    updates.endangered_species = true;
                    legalStatus.push('멸종위기종');
                    legalReferences.push(...LEGAL_REFERENCES.endangered_species);
                }
                
                // 국외반출승인 대상 확인
                if (LEGAL_STATUS_MAPPINGS.exportRestricted.some(name => koreanName.includes(name))) {
                    updates.export_restricted = true;
                    legalStatus.push('국외반출승인 대상');
                    legalReferences.push(...LEGAL_REFERENCES.export_restricted);
                }
                
                // 해양보호생물 확인
                if (LEGAL_STATUS_MAPPINGS.marineProtected.some(name => koreanName.includes(name))) {
                    updates.marine_protected = true;
                    legalStatus.push('해양보호생물');
                    legalReferences.push(...LEGAL_REFERENCES.marine_protected);
                }
                
                // 천연기념물 확인
                if (LEGAL_STATUS_MAPPINGS.naturalMonument.some(name => koreanName.includes(name))) {
                    updates.natural_monument = true;
                    legalStatus.push('천연기념물');
                    legalReferences.push(...LEGAL_REFERENCES.natural_monument);
                }
                
                // 야생생물보호법 대상 확인
                if (LEGAL_STATUS_MAPPINGS.wildlifeProtection.some(name => koreanName.includes(name))) {
                    updates.wildlife_protection = true;
                    legalStatus.push('야생생물보호법 대상');
                    legalReferences.push(...LEGAL_REFERENCES.wildlife_protection);
                }
                
                // 법적 지위 요약 및 참조 정보 설정
                if (legalStatus.length > 0) {
                    updates.legal_status = legalStatus.join(', ');
                    updates.legal_references = [...new Set(legalReferences)]; // 중복 제거
                }
                
                // 업데이트할 내용이 있는 경우에만 실행
                if (Object.keys(updates).length > 0) {
                    const { error: updateError } = await supabase
                        .from('nibr_species')
                        .update(updates)
                        .eq('id', item.id);
                    
                    if (updateError) {
                        console.error(`ID ${item.id} 업데이트 실패:`, updateError.message);
                        return { id: item.id, updated: false, error: updateError.message };
                    }
                    
                    return { id: item.id, updated: true, status: legalStatus };
                }
                
                return { id: item.id, updated: false };
            });
            
            const results = await Promise.all(updatePromises);
            const batchUpdated = results.filter(r => r.updated).length;
            updatedCount += batchUpdated;
            
            process.stdout.write(`\r진행: ${Math.min(i + BATCH_SIZE, species.length)}/${species.length} (${Math.round(Math.min(i + BATCH_SIZE, species.length)/species.length*100)}%) - 업데이트: ${updatedCount}개`);
            
            // API 제한 방지를 위한 딜레이
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        console.log('\n\n=== 업데이트 완료 ===');
        console.log(`총 업데이트된 종: ${updatedCount}개`);
        
        // 3. 통계 확인
        const { data: stats, error: statsError } = await supabase
            .from('nibr_species')
            .select('endangered_species, export_restricted, marine_protected, natural_monument, wildlife_protection');
        
        if (!statsError && stats) {
            console.log('\n=== 법률 상태 통계 ===');
            console.log(`멸종위기종: ${stats.filter(s => s.endangered_species).length}개`);
            console.log(`국외반출승인 대상: ${stats.filter(s => s.export_restricted).length}개`);
            console.log(`해양보호생물: ${stats.filter(s => s.marine_protected).length}개`);
            console.log(`천연기념물: ${stats.filter(s => s.natural_monument).length}개`);
            console.log(`야생생물보호법 대상: ${stats.filter(s => s.wildlife_protection).length}개`);
        }
        
        console.log('\n✅ 법률 관련 상태 정보 업데이트 완료!');
        
    } catch (error) {
        console.error('업데이트 중 오류 발생:', error);
        process.exit(1);
    }
}

// 메인 함수
async function main() {
    console.log('=== NIBR 종목록 법률 상태 정보 업데이트 ===\n');
    
    await updateLegalStatus();
}

// 스크립트 실행
if (require.main === module) {
    main();
}

module.exports = { updateLegalStatus };