-- 멸종위기 등급 필드 추가 (I급/II급 구분)
-- 2025-01-11 생성

-- endangered_species_grade 컬럼 추가
ALTER TABLE nibr_species
ADD COLUMN IF NOT EXISTS endangered_species_grade TEXT;

-- 코멘트 추가
COMMENT ON COLUMN nibr_species.endangered_species_grade IS '멸종위기 등급: I (1급) 또는 II (2급)';

-- 인덱스 추가 (필터링 성능 향상)
CREATE INDEX IF NOT EXISTS idx_nibr_species_endangered_grade
ON nibr_species(endangered_species_grade)
WHERE endangered_species = TRUE;

-- 체크 제약 추가 (I 또는 II만 허용)
ALTER TABLE nibr_species
ADD CONSTRAINT chk_endangered_species_grade
CHECK (endangered_species_grade IS NULL OR endangered_species_grade IN ('I', 'II'));
