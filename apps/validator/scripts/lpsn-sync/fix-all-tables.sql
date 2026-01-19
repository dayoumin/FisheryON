-- LPSN 테이블 전체 수정 스크립트
-- Supabase SQL Editor에서 한 번에 실행하세요

-- 1. lpsn_names 테이블에 누락된 컬럼 추가
ALTER TABLE lpsn_names 
ADD COLUMN IF NOT EXISTS lpsn_url TEXT,
ADD COLUMN IF NOT EXISTS record_no TEXT,
ADD COLUMN IF NOT EXISTS record_link TEXT;

-- 2. lpsn_metadata 테이블 재생성 (기존 구조와 다름)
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
CREATE INDEX IF NOT EXISTS idx_lpsn_record_no ON lpsn_names(record_no);

-- 4. 테이블 구조 확인
SELECT 
  'lpsn_names' as table_name,
  column_name, 
  data_type,
  is_nullable
FROM information_schema.columns 
WHERE table_name = 'lpsn_names' 
  AND column_name IN ('lpsn_url', 'record_no', 'record_link')
ORDER BY ordinal_position;

SELECT 
  'lpsn_metadata' as table_name,
  column_name, 
  data_type,
  is_nullable
FROM information_schema.columns 
WHERE table_name = 'lpsn_metadata'
ORDER BY ordinal_position;