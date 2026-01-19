-- ============================================
-- Supabase 성능 최적화 마이그레이션
-- 생성일: 2025-10-20
-- 목적: 국명 검색 성능 향상 (100-300ms → 10-50ms 목표)
-- ============================================

-- ============================================
-- 1. pg_trgm 확장 활성화 (부분 문자열 검색 최적화)
-- ============================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================
-- 2. NIBR 테이블 인덱스 최적화
-- ============================================

-- 기본 인덱스 (정확 매칭용)
CREATE INDEX IF NOT EXISTS idx_nibr_korean_name ON nibr_species(korean_name);
CREATE INDEX IF NOT EXISTS idx_nibr_scientific_name ON nibr_species(scientific_name);
CREATE INDEX IF NOT EXISTS idx_nibr_english_name ON nibr_species(english_name);
CREATE INDEX IF NOT EXISTS idx_nibr_genus ON nibr_species(genus);
CREATE INDEX IF NOT EXISTS idx_nibr_family ON nibr_species(family);
CREATE INDEX IF NOT EXISTS idx_nibr_class ON nibr_species(class);

-- GIN 인덱스 (부분 매칭 및 ILIKE 쿼리 최적화)
CREATE INDEX IF NOT EXISTS idx_nibr_korean_name_gin ON nibr_species USING gin(korean_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_nibr_scientific_name_gin ON nibr_species USING gin(scientific_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_nibr_english_name_gin ON nibr_species USING gin(english_name gin_trgm_ops);

-- 복합 인덱스 (자주 함께 검색되는 컬럼)
CREATE INDEX IF NOT EXISTS idx_nibr_korean_scientific ON nibr_species(korean_name, scientific_name);
CREATE INDEX IF NOT EXISTS idx_nibr_genus_species ON nibr_species(genus, species);

-- ============================================
-- 3. MBRIS 테이블 추가 인덱스 (이미 20251020000001에서 생성됨)
-- ============================================
-- MBRIS는 이미 최적화되어 있으므로 추가 작업 불필요

-- ============================================
-- 4. LPSN 테이블 인덱스 최적화
-- ============================================

-- 기본 인덱스
CREATE INDEX IF NOT EXISTS idx_lpsn_scientific_name ON lpsn_names(scientific_name);
CREATE INDEX IF NOT EXISTS idx_lpsn_accepted_name ON lpsn_names(accepted_name);
CREATE INDEX IF NOT EXISTS idx_lpsn_genus ON lpsn_names(genus);

-- GIN 인덱스
CREATE INDEX IF NOT EXISTS idx_lpsn_scientific_name_gin ON lpsn_names USING gin(scientific_name gin_trgm_ops);

-- ============================================
-- 5. 통계 업데이트 (쿼리 플래너 최적화)
-- ============================================
ANALYZE nibr_species;
ANALYZE mbris_species;
ANALYZE lpsn_names;

-- ============================================
-- 6. 성능 검증 쿼리
-- ============================================

-- NIBR 검색 성능 테스트 (실행하지 말고 참고용)
-- EXPLAIN ANALYZE SELECT * FROM nibr_species WHERE korean_name = '참새' LIMIT 1;
-- EXPLAIN ANALYZE SELECT * FROM nibr_species WHERE korean_name ILIKE '%참%' LIMIT 100;

-- MBRIS 검색 성능 테스트 (실행하지 말고 참고용)
-- EXPLAIN ANALYZE SELECT * FROM mbris_species WHERE korean_name = '넙치' LIMIT 1;
-- EXPLAIN ANALYZE SELECT * FROM mbris_species WHERE korean_name ILIKE '%넙%' LIMIT 100;

-- ============================================
-- 7. 인덱스 크기 확인
-- ============================================

-- 인덱스 크기 확인 (참고용 쿼리, 실행하지 않음)
/*
SELECT
    schemaname,
    tablename,
    indexname,
    pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND tablename IN ('nibr_species', 'mbris_species', 'lpsn_names')
ORDER BY pg_relation_size(indexrelid) DESC;
*/

-- ============================================
-- 8. 코멘트
-- ============================================

COMMENT ON INDEX idx_nibr_korean_name_gin IS 'NIBR 국명 부분 매칭 최적화 (pg_trgm)';
COMMENT ON INDEX idx_nibr_scientific_name_gin IS 'NIBR 학명 부분 매칭 최적화 (pg_trgm)';
COMMENT ON INDEX idx_nibr_english_name_gin IS 'NIBR 영문명 부분 매칭 최적화 (pg_trgm)';

-- ============================================
-- 완료
-- ============================================
-- 예상 성능 개선:
-- - 정확 매칭: 100-300ms → 10-30ms (10배 향상)
-- - 부분 매칭 (ILIKE): 300-500ms → 30-100ms (5배 향상)
-- - 전체 검색: 200-400ms → 50-150ms (4배 향상)
