-- 검색 로그 테이블 생성
-- Supabase SQL Editor에서 실행

-- 기존 테이블이 있으면 삭제 (주의!)
-- DROP TABLE IF EXISTS search_logs;

-- 검색 기록 저장 테이블
CREATE TABLE IF NOT EXISTS search_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  scientific_name TEXT NOT NULL,
  database TEXT NOT NULL,
  is_valid BOOLEAN,
  genus TEXT,
  species TEXT,
  family TEXT,
  kingdom TEXT,
  country TEXT,
  organization TEXT,
  search_type TEXT DEFAULT 'manual',
  error_type TEXT,
  valid_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 인덱스 생성 (쿼리 성능 최적화)
CREATE INDEX IF NOT EXISTS idx_search_logs_timestamp ON search_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_search_logs_scientific_name ON search_logs(scientific_name);
CREATE INDEX IF NOT EXISTS idx_search_logs_database ON search_logs(database);
CREATE INDEX IF NOT EXISTS idx_search_logs_genus ON search_logs(genus);
CREATE INDEX IF NOT EXISTS idx_search_logs_created_at ON search_logs(created_at DESC);

-- 통계 뷰 생성 (자주 사용하는 쿼리 최적화)
CREATE OR REPLACE VIEW search_stats_summary AS
SELECT
  DATE(timestamp) as date,
  database,
  COUNT(*) as total_searches,
  COUNT(DISTINCT scientific_name) as unique_species,
  SUM(CASE WHEN is_valid THEN 1 ELSE 0 END) as valid_count,
  SUM(CASE WHEN NOT is_valid THEN 1 ELSE 0 END) as invalid_count
FROM search_logs
GROUP BY DATE(timestamp), database;

-- RLS (Row Level Security) 설정
ALTER TABLE search_logs ENABLE ROW LEVEL SECURITY;

-- 읽기 정책 (모든 사용자 읽기 가능)
CREATE POLICY "Allow public read access" ON search_logs
  FOR SELECT USING (true);

-- 쓰기 정책 (서비스 역할만 쓰기 가능)
CREATE POLICY "Allow service role insert" ON search_logs
  FOR INSERT WITH CHECK (auth.role() = 'service_role');

-- 통계 집계 함수
CREATE OR REPLACE FUNCTION get_species_stats(period_days INTEGER DEFAULT 30)
RETURNS TABLE (
  scientific_name TEXT,
  search_count BIGINT,
  valid_count BIGINT,
  invalid_count BIGINT,
  databases JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sl.scientific_name,
    COUNT(*) as search_count,
    SUM(CASE WHEN sl.is_valid THEN 1 ELSE 0 END) as valid_count,
    SUM(CASE WHEN NOT sl.is_valid THEN 1 ELSE 0 END) as invalid_count,
    jsonb_object_agg(sl.database, db_counts.count) as databases
  FROM search_logs sl
  JOIN LATERAL (
    SELECT COUNT(*) as count
    FROM search_logs sl2
    WHERE sl2.scientific_name = sl.scientific_name
      AND sl2.database = sl.database
      AND sl2.timestamp >= NOW() - INTERVAL '1 day' * period_days
  ) db_counts ON true
  WHERE sl.timestamp >= NOW() - INTERVAL '1 day' * period_days
  GROUP BY sl.scientific_name
  ORDER BY search_count DESC
  LIMIT 100;
END;
$$ LANGUAGE plpgsql;

-- 시간별 통계 함수
CREATE OR REPLACE FUNCTION get_hourly_stats(period_days INTEGER DEFAULT 7)
RETURNS TABLE (
  hour INTEGER,
  avg_searches NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    EXTRACT(HOUR FROM timestamp)::INTEGER as hour,
    AVG(count)::NUMERIC as avg_searches
  FROM (
    SELECT
      DATE_TRUNC('hour', timestamp) as timestamp,
      COUNT(*) as count
    FROM search_logs
    WHERE timestamp >= NOW() - INTERVAL '1 day' * period_days
    GROUP BY DATE_TRUNC('hour', timestamp)
  ) hourly_counts
  GROUP BY hour
  ORDER BY hour;
END;
$$ LANGUAGE plpgsql;