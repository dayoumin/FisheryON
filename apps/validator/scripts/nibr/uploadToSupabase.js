const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env.local') });

// Supabase 설정
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Supabase 환경 변수가 설정되지 않았습니다.');
    console.error('NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_ANON_KEY를 확인하세요.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 테이블 생성 SQL
const CREATE_TABLE_SQL = `
-- 기존 테이블 삭제 (있는 경우)
DROP TABLE IF EXISTS nibr_species CASCADE;

-- 국립생물자원관 종목록 테이블 생성
CREATE TABLE nibr_species (
    id SERIAL PRIMARY KEY,
    ktsn TEXT,                -- 국가생물종목록 ID
    no INTEGER,                -- 순번
    group_name TEXT,           -- 관리분류군
    korean_name TEXT,          -- 대표국명
    scientific_name TEXT NOT NULL,
    english_name TEXT,
    kingdom TEXT,
    phylum TEXT,               -- 문(영문)
    phylum_kr TEXT,            -- 문(국문)
    class TEXT,                -- 강(영문)
    class_kr TEXT,             -- 강(국문)
    "order" TEXT,              -- 목(영문)
    order_kr TEXT,             -- 목(국문)
    family TEXT,               -- 과(영문)
    family_kr TEXT,            -- 과(국문)
    genus TEXT,                -- 속(영문)
    genus_kr TEXT,             -- 속(국문)
    species TEXT,              -- 종명
    species_kr TEXT,           -- 종국명
    author TEXT,               -- 명명자
    year INTEGER,              -- 명명년도
    detail_url TEXT,           -- 상세정보 URL
    endemic BOOLEAN DEFAULT FALSE,
    protected BOOLEAN DEFAULT FALSE,
    invasive BOOLEAN DEFAULT FALSE,
    source TEXT DEFAULT 'NIBR',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 인덱스 생성 (검색 성능 향상)
CREATE INDEX idx_nibr_korean_name ON nibr_species(korean_name);
CREATE INDEX idx_nibr_scientific_name ON nibr_species(scientific_name);
CREATE INDEX idx_nibr_group_name ON nibr_species(group_name);
CREATE INDEX idx_nibr_genus ON nibr_species(genus);
CREATE INDEX idx_nibr_family ON nibr_species(family);
CREATE INDEX idx_nibr_ktsn ON nibr_species(ktsn);

-- 텍스트 검색을 위한 인덱스
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_nibr_korean_name_trgm ON nibr_species USING gin (korean_name gin_trgm_ops);
CREATE INDEX idx_nibr_scientific_name_trgm ON nibr_species USING gin (scientific_name gin_trgm_ops);

-- RLS (Row Level Security) 설정
ALTER TABLE nibr_species ENABLE ROW LEVEL SECURITY;

-- 읽기 권한 정책 (모든 사용자)
CREATE POLICY "Allow public read access" ON nibr_species
    FOR SELECT USING (true);

-- 쓰기 권한은 서비스 키로만 가능
CREATE POLICY "Allow service role write access" ON nibr_species
    FOR ALL USING (auth.role() = 'service_role');
`;

async function createTable() {
    console.log('Supabase 테이블 생성 중...');
    
    try {
        // SQL 실행 (서비스 키 필요)
        console.log('⚠️  테이블 생성은 Supabase 대시보드에서 직접 실행하세요:');
        console.log('1. https://supabase.com 로그인');
        console.log('2. SQL Editor 열기');
        console.log('3. 아래 SQL 실행:\n');
        console.log(CREATE_TABLE_SQL);
        console.log('\n테이블 생성 후 이 스크립트를 다시 실행하세요.');
        
        return false;
    } catch (error) {
        console.error('테이블 생성 실패:', error);
        return false;
    }
}

async function uploadData() {
    const jsonPath = path.join(__dirname, 'data', 'nibr_species.json');
    
    if (!fs.existsSync(jsonPath)) {
        console.error('❌ nibr_species.json 파일이 없습니다.');
        console.error('먼저 downloadNibrData.js를 실행하세요.');
        return;
    }
    
    console.log('JSON 파일 로드 중...');
    const species = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    console.log(`총 ${species.length}개 데이터 로드 완료`);
    
    // 배치 크기 설정
    const BATCH_SIZE = 100;
    let uploaded = 0;
    let errors = 0;
    
    console.log('Supabase에 데이터 업로드 시작...');
    
    for (let i = 0; i < species.length; i += BATCH_SIZE) {
        const batch = species.slice(i, i + BATCH_SIZE);
        
        // 데이터 변환 (데이터 타입 확인)
        const transformedBatch = batch.map(item => ({
            ...item,
            no: item.no ? parseInt(item.no) : null,
            year: item.year ? parseInt(item.year) : null,
            endemic: item.endemic === true,
            protected: item.protected === true,
            invasive: item.invasive === true
        }));
        
        try {
            const { data, error } = await supabase
                .from('nibr_species')
                .insert(transformedBatch);
            
            if (error) {
                console.error(`배치 ${i/BATCH_SIZE + 1} 업로드 실패:`, error.message);
                errors += batch.length;
            } else {
                uploaded += batch.length;
                process.stdout.write(`\r진행: ${uploaded}/${species.length} (${Math.round(uploaded/species.length*100)}%)`);
            }
        } catch (err) {
            console.error(`배치 처리 중 오류:`, err);
            errors += batch.length;
        }
        
        // API 제한 방지를 위한 딜레이
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log('\n');
    console.log('=== 업로드 완료 ===');
    console.log(`성공: ${uploaded}개`);
    console.log(`실패: ${errors}개`);
    
    // 데이터 확인
    const { count, error: countError } = await supabase
        .from('nibr_species')
        .select('*', { count: 'exact', head: true });
    
    if (!countError) {
        console.log(`\nSupabase 테이블 총 레코드: ${count}개`);
    }
}

// 테스트 쿼리
async function testQuery() {
    console.log('\n=== 테스트 쿼리 실행 ===');
    
    // 1. 한국명으로 검색
    const { data: koreanResult, error: koreanError } = await supabase
        .from('nibr_species')
        .select('*')
        .ilike('korean_name', '%개구리%')
        .limit(5);
    
    if (!koreanError && koreanResult) {
        console.log('\n한국명 "개구리" 검색 결과:');
        koreanResult.forEach(item => {
            console.log(`- ${item.korean_name}: ${item.scientific_name}`);
        });
    }
    
    // 2. 학명으로 검색
    const { data: sciResult, error: sciError } = await supabase
        .from('nibr_species')
        .select('*')
        .ilike('scientific_name', 'Rana%')
        .limit(5);
    
    if (!sciError && sciResult) {
        console.log('\n학명 "Rana" 검색 결과:');
        sciResult.forEach(item => {
            console.log(`- ${item.scientific_name}: ${item.korean_name || '(한국명 없음)'}`);
        });
    }
    
    // 3. 통계
    const { data: stats, error: statsError } = await supabase
        .from('nibr_species')
        .select('endemic, protected, invasive');
    
    if (!statsError && stats) {
        const endemic = stats.filter(s => s.endemic).length;
        const protected = stats.filter(s => s.protected).length;
        const invasive = stats.filter(s => s.invasive).length;
        
        console.log('\n=== 데이터 통계 ===');
        console.log(`고유종: ${endemic}개`);
        console.log(`보호종: ${protected}개`);
        console.log(`외래종: ${invasive}개`);
    }
}

// 메인 함수
async function main() {
    try {
        console.log('=== 국립생물자원관 데이터 Supabase 업로드 ===\n');
        
        // 1. 테이블 존재 확인
        const { data: tables, error: tableError } = await supabase
            .from('nibr_species')
            .select('*')
            .limit(1);
        
        if (tableError && tableError.code === '42P01') {
            // 테이블이 없는 경우
            console.log('테이블이 존재하지 않습니다.');
            const created = await createTable();
            if (!created) {
                return;
            }
        }
        
        // 2. 데이터 업로드
        await uploadData();
        
        // 3. 테스트 쿼리
        await testQuery();
        
        console.log('\n✅ 모든 작업 완료!');
        
    } catch (error) {
        console.error('처리 중 오류 발생:', error);
        process.exit(1);
    }
}

// 스크립트 실행
if (require.main === module) {
    main();
}

module.exports = { uploadData, testQuery };