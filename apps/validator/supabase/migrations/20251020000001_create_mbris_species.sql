-- MBRIS (해양수산생물종목록) 테이블 생성
-- 해양기록종 + 담수기록종 통합 저장

CREATE TABLE IF NOT EXISTS mbris_species (
    id SERIAL PRIMARY KEY,

    -- 기본 정보
    korean_name TEXT,                    -- 국명
    scientific_name TEXT NOT NULL,       -- 학명 (필수)

    -- 분류체계 (영문)
    kingdom TEXT,                        -- 계
    phylum TEXT,                         -- 문
    class TEXT,                          -- 강
    "order" TEXT,                        -- 목 (order는 SQL 예약어이므로 따옴표 필요)
    family TEXT,                         -- 과
    genus TEXT,                          -- 속
    species TEXT,                        -- 종명 (학명의 종 부분만)

    -- 분류체계 (한글)
    kingdom_kr TEXT,                     -- 계 (한글)
    phylum_kr TEXT,                      -- 문 (한글)
    class_kr TEXT,                       -- 강 (한글)
    order_kr TEXT,                       -- 목 (한글)
    family_kr TEXT,                      -- 과 (한글)
    genus_kr TEXT,                       -- 속 (한글)
    species_kr TEXT,                     -- 종 (한글)

    -- 명명 정보
    author TEXT,                         -- 명명법 (저자)
    year INTEGER,                        -- 명명 연도

    -- MBRIS 특화 정보
    record_type TEXT,                    -- 기록종 유형 (해양기록종/담수기록종)
    category_major TEXT,                 -- 대관리 분류
    category_minor TEXT,                 -- 소관리 분류

    -- 보유기관 정보
    has_mabik BOOLEAN DEFAULT FALSE,     -- 국립해양생물자원관 보유
    has_deposit BOOLEAN DEFAULT FALSE,   -- 기탁등록보존기관 보유
    has_nifs BOOLEAN DEFAULT FALSE,      -- 국립수산과학원 보유

    -- 메타데이터
    source TEXT DEFAULT 'MBRIS',         -- 데이터 출처
    created_at TIMESTAMP DEFAULT NOW(),  -- 생성 시각
    updated_at TIMESTAMP DEFAULT NOW()   -- 수정 시각
);

-- 인덱스 생성 (검색 성능 향상)
CREATE INDEX IF NOT EXISTS idx_mbris_korean_name ON mbris_species(korean_name);
CREATE INDEX IF NOT EXISTS idx_mbris_scientific_name ON mbris_species(scientific_name);
CREATE INDEX IF NOT EXISTS idx_mbris_genus ON mbris_species(genus);
CREATE INDEX IF NOT EXISTS idx_mbris_family ON mbris_species(family);
CREATE INDEX IF NOT EXISTS idx_mbris_class ON mbris_species(class);
CREATE INDEX IF NOT EXISTS idx_mbris_phylum ON mbris_species(phylum);
CREATE INDEX IF NOT EXISTS idx_mbris_record_type ON mbris_species(record_type);

-- 전문 검색 인덱스 (국명, 학명)
CREATE INDEX IF NOT EXISTS idx_mbris_korean_name_gin ON mbris_species USING gin(korean_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_mbris_scientific_name_gin ON mbris_species USING gin(scientific_name gin_trgm_ops);

-- 복합 인덱스 (자주 함께 검색되는 컬럼)
CREATE INDEX IF NOT EXISTS idx_mbris_korean_scientific ON mbris_species(korean_name, scientific_name);
CREATE INDEX IF NOT EXISTS idx_mbris_genus_species ON mbris_species(genus, species);

-- 테이블 및 컬럼 코멘트
COMMENT ON TABLE mbris_species IS 'MBRIS 해양수산생물종목록 (해양기록종 + 담수기록종)';
COMMENT ON COLUMN mbris_species.korean_name IS '국명 (대표 국명)';
COMMENT ON COLUMN mbris_species.scientific_name IS '학명 (전체 학명, 예: Paralichthys olivaceus)';
COMMENT ON COLUMN mbris_species.kingdom IS '계 (영문, 예: Animalia)';
COMMENT ON COLUMN mbris_species.phylum IS '문 (영문, 예: Chordata)';
COMMENT ON COLUMN mbris_species.class IS '강 (영문, 예: Actinopterygii)';
COMMENT ON COLUMN mbris_species."order" IS '목 (영문, 예: Pleuronectiformes)';
COMMENT ON COLUMN mbris_species.family IS '과 (영문, 예: Paralichthyidae)';
COMMENT ON COLUMN mbris_species.genus IS '속 (영문, 예: Paralichthys)';
COMMENT ON COLUMN mbris_species.species IS '종명 (학명의 종 부분만, 예: olivaceus)';
COMMENT ON COLUMN mbris_species.author IS '명명법 (저자 정보, 예: (Temminck & Schlegel, 1846))';
COMMENT ON COLUMN mbris_species.year IS '명명 연도';
COMMENT ON COLUMN mbris_species.record_type IS '기록종 유형 (해양기록종 또는 담수기록종)';
COMMENT ON COLUMN mbris_species.category_major IS '대관리 분류 (예: 척추동물)';
COMMENT ON COLUMN mbris_species.category_minor IS '소관리 분류 (예: 바다새, 어류)';
COMMENT ON COLUMN mbris_species.has_mabik IS '국립해양생물자원관 보유 여부';
COMMENT ON COLUMN mbris_species.has_deposit IS '기탁등록보존기관 보유 여부';
COMMENT ON COLUMN mbris_species.has_nifs IS '국립수산과학원 보유 여부';

-- RLS (Row Level Security) 정책
ALTER TABLE mbris_species ENABLE ROW LEVEL SECURITY;

-- 모든 사용자에게 읽기 권한 부여 (공개 데이터)
CREATE POLICY "Enable read access for all users" ON mbris_species
    FOR SELECT
    USING (true);

-- 인증된 사용자만 삽입/수정/삭제 가능
CREATE POLICY "Enable insert for authenticated users only" ON mbris_species
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Enable update for authenticated users only" ON mbris_species
    FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Enable delete for authenticated users only" ON mbris_species
    FOR DELETE
    TO authenticated
    USING (true);

-- 통계 정보
-- 이 파일 실행 후, uploadToSupabase.js 스크립트로 데이터를 업로드하세요.
-- 예상 데이터: 약 16,216종 (해양 15,955 + 담수 261)
