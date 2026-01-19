-- lpsn_metadata 테이블 재생성
-- Supabase SQL Editor에서 실행하세요

-- 기존 테이블 삭제 (있는 경우)
DROP TABLE IF EXISTS lpsn_metadata;

-- 새로운 구조로 생성
CREATE TABLE lpsn_metadata (
  id SERIAL PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  value TEXT,
  total_records INTEGER,
  processed_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 초기 데이터 삽입
INSERT INTO lpsn_metadata (key, value, total_records, processed_at)
VALUES ('data_version', '2025-07-25', 32343, NOW())
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    total_records = EXCLUDED.total_records,
    updated_at = NOW();