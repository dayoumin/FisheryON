-- risk_group 컬럼 추가
-- Supabase SQL Editor에서 실행하세요

ALTER TABLE lpsn_names 
ADD COLUMN IF NOT EXISTS risk_group INTEGER,
ADD COLUMN IF NOT EXISTS risk_notes TEXT;

-- 확인
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'lpsn_names' 
  AND column_name IN ('risk_group', 'risk_notes')
ORDER BY ordinal_position;