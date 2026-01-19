-- 검색 로그 원시 데이터 테이블
CREATE TABLE IF NOT EXISTS search_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  scientific_name TEXT NOT NULL,
  database TEXT NOT NULL CHECK (database IN ('worms', 'col', 'lpsn')),
  is_valid BOOLEAN NOT NULL,
  region TEXT,
  country TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 인덱스 생성
CREATE INDEX idx_search_logs_created_at ON search_logs(created_at);
CREATE INDEX idx_search_logs_scientific_name ON search_logs(scientific_name);
CREATE INDEX idx_search_logs_database ON search_logs(database);

-- 일별 집계 데이터 테이블
CREATE TABLE IF NOT EXISTS daily_stats (
  date DATE PRIMARY KEY,
  total_searches INTEGER NOT NULL DEFAULT 0,
  unique_species_count INTEGER NOT NULL DEFAULT 0,
  database_usage JSONB NOT NULL DEFAULT '{"worms": 0, "col": 0, "lpsn": 0}'::JSONB,
  validation_results JSONB NOT NULL DEFAULT '{"valid": 0, "invalid": 0}'::JSONB,
  top_species JSONB NOT NULL DEFAULT '[]'::JSONB,
  region_stats JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 시간별 집계 데이터 테이블 (실시간 모니터링용)
CREATE TABLE IF NOT EXISTS hourly_stats (
  hour TIMESTAMP WITH TIME ZONE PRIMARY KEY,
  total_searches INTEGER NOT NULL DEFAULT 0,
  unique_species_count INTEGER NOT NULL DEFAULT 0,
  database_usage JSONB NOT NULL DEFAULT '{"worms": 0, "col": 0, "lpsn": 0}'::JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- updated_at 자동 업데이트 트리거
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_daily_stats_updated_at BEFORE UPDATE ON daily_stats 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 오래된 데이터 자동 삭제 정책 (90일 이상된 로그 삭제)
CREATE OR REPLACE FUNCTION delete_old_search_logs()
RETURNS void AS $$
BEGIN
  DELETE FROM search_logs WHERE created_at < NOW() - INTERVAL '90 days';
  DELETE FROM hourly_stats WHERE hour < NOW() - INTERVAL '30 days';
END;
$$ LANGUAGE plpgsql;

-- 매일 자정에 실행되는 크론잡 설정 (Supabase에서 수동으로 설정 필요)
-- SELECT cron.schedule('delete-old-logs', '0 0 * * *', 'SELECT delete_old_search_logs();');