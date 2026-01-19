-- LPSN 테이블 스키마 업데이트
-- Supabase SQL Editor에서 실행하세요

-- 1. lpsn_names 테이블에 누락된 컬럼 추가
ALTER TABLE lpsn_names 
ADD COLUMN IF NOT EXISTS lpsn_url TEXT,
ADD COLUMN IF NOT EXISTS record_no TEXT,
ADD COLUMN IF NOT EXISTS record_link TEXT;

-- 2. lpsn_metadata 테이블 재생성
DROP TABLE IF EXISTS lpsn_metadata;

CREATE TABLE lpsn_metadata (
  id SERIAL PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  value TEXT,
  total_records INTEGER,
  processed_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 3. 인덱스 추가 (성능 향상)
CREATE INDEX IF NOT EXISTS idx_lpsn_url ON lpsn_names(lpsn_url);

-- 4. 확인 쿼리
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'lpsn_names' 
ORDER BY ordinal_position;

-- 메타데이터 확인
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'lpsn_metadata' 
ORDER BY ordinal_position;