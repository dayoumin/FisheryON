-- WoRMS 캐시 테이블 RLS (Row Level Security) 정책
-- 목적: 익명 사용자도 읽기 가능, 서버에서만 쓰기 가능

-- RLS 활성화
ALTER TABLE worms_cache ENABLE ROW LEVEL SECURITY;

-- 정책 1: 모든 사용자 읽기 허용
CREATE POLICY "worms_cache_select_policy"
ON worms_cache
FOR SELECT
USING (true);

-- 정책 2: 서비스 역할만 삽입/업데이트/삭제 허용
CREATE POLICY "worms_cache_insert_policy"
ON worms_cache
FOR INSERT
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "worms_cache_update_policy"
ON worms_cache
FOR UPDATE
USING (auth.role() = 'service_role');

CREATE POLICY "worms_cache_delete_policy"
ON worms_cache
FOR DELETE
USING (auth.role() = 'service_role');

-- 주석 추가
COMMENT ON POLICY "worms_cache_select_policy" ON worms_cache IS '모든 사용자 읽기 허용';
COMMENT ON POLICY "worms_cache_insert_policy" ON worms_cache IS '서비스 역할만 쓰기 허용';
