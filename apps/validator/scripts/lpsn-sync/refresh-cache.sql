-- Supabase 캐시 새로고침
-- SQL Editor에서 실행

-- 1. risk_group 컬럼 추가 (이미 했다면 건너뛰기)
ALTER TABLE lpsn_names 
ADD COLUMN IF NOT EXISTS risk_group INTEGER,
ADD COLUMN IF NOT EXISTS risk_notes TEXT;

-- 2. PostgREST 스키마 캐시 새로고침
NOTIFY pgrst, 'reload schema';

-- 3. 테이블 구조 확인
SELECT column_name, data_type, is_nullable
FROM information_schema.columns 
WHERE table_name = 'lpsn_names'
ORDER BY ordinal_position;