-- ============================================
-- Supabase 인덱스 추가 스크립트
--
-- 목적: LPSN 및 NIBR 검색 성능 최적화
-- 실행 방법: Supabase Dashboard > SQL Editor에서 실행
-- ============================================

-- 1. 현재 인덱스 확인
SELECT
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('lpsn_names', 'nibr_species')
ORDER BY tablename, indexname;

-- ============================================
-- LPSN 테이블 인덱스
-- ============================================

-- 필수 인덱스 1: scientific_name (가장 중요!)
CREATE INDEX IF NOT EXISTS idx_lpsn_scientific_name
ON lpsn_names(scientific_name);

-- 필수 인덱스 2: accepted_name
CREATE INDEX IF NOT EXISTS idx_lpsn_accepted_name
ON lpsn_names(accepted_name);

-- 선택 인덱스: genus (속명 검색용)
CREATE INDEX IF NOT EXISTS idx_lpsn_genus
ON lpsn_names(genus);

-- ============================================
-- NIBR 테이블 인덱스
-- ============================================

-- 필수 인덱스 1: scientific_name
CREATE INDEX IF NOT EXISTS idx_nibr_scientific_name
ON nibr_species(scientific_name);

-- 필수 인덱스 2: korean_name
CREATE INDEX IF NOT EXISTS idx_nibr_korean_name
ON nibr_species(korean_name);

-- 필수 인덱스 3: english_name
CREATE INDEX IF NOT EXISTS idx_nibr_english_name
ON nibr_species(english_name);

-- 선택 인덱스: genus
CREATE INDEX IF NOT EXISTS idx_nibr_genus
ON nibr_species(genus);

-- ============================================
-- 부분 검색 최적화 (pg_trgm 확장)
-- ============================================

-- pg_trgm 확장 활성화 (처음 한 번만)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- GIN 인덱스 (ILIKE 쿼리 최적화)
CREATE INDEX IF NOT EXISTS idx_nibr_korean_name_trgm
ON nibr_species
USING gin(korean_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_nibr_scientific_name_trgm
ON nibr_species
USING gin(scientific_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_nibr_english_name_trgm
ON nibr_species
USING gin(english_name gin_trgm_ops);

-- ============================================
-- 인덱스 확인 및 크기 체크
-- ============================================

-- 생성된 인덱스 확인
SELECT
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('lpsn_names', 'nibr_species')
ORDER BY tablename, indexname;

-- 인덱스 크기 확인
SELECT
    schemaname,
    tablename,
    indexname,
    pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND tablename IN ('lpsn_names', 'nibr_species')
ORDER BY pg_relation_size(indexrelid) DESC;

-- 테이블 전체 크기 확인
SELECT
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS total_size,
    pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) AS table_size,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename) - pg_relation_size(schemaname||'.'||tablename)) AS indexes_size
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('lpsn_names', 'nibr_species');

-- ============================================
-- 성능 테스트 쿼리 (EXPLAIN ANALYZE)
-- ============================================

-- LPSN 검색 성능 테스트
EXPLAIN ANALYZE
SELECT * FROM lpsn_names
WHERE scientific_name = 'Escherichia coli'
LIMIT 1;

-- NIBR 정확 매칭 테스트
EXPLAIN ANALYZE
SELECT * FROM nibr_species
WHERE korean_name = '참새'
LIMIT 1;

-- NIBR 부분 매칭 테스트 (pg_trgm 인덱스 활용)
EXPLAIN ANALYZE
SELECT * FROM nibr_species
WHERE korean_name ILIKE '%참%'
LIMIT 100;

-- ============================================
-- 정리 및 유지보수
-- ============================================

-- 통계 업데이트 (인덱스 생성 후 권장)
ANALYZE lpsn_names;
ANALYZE nibr_species;

-- 인덱스 재구축 (필요시)
-- REINDEX TABLE lpsn_names;
-- REINDEX TABLE nibr_species;
