-- =====================================================
-- MBRIS 테이블 RLS 정책 복원
-- =====================================================
-- 목적: 데이터 업로드 완료 후 보안 정책을 원래대로 복원
-- 실행 시점: MBRIS 데이터 업로드 완료 후
-- =====================================================

-- 1. 기존 정책 모두 삭제 (깔끔하게 재구성)
DROP POLICY IF EXISTS "Temporary allow all inserts for data upload" ON mbris_species;
DROP POLICY IF EXISTS "Enable read access for all users" ON mbris_species;
DROP POLICY IF EXISTS "Enable insert for all users" ON mbris_species;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON mbris_species;
DROP POLICY IF EXISTS "Enable update for all users" ON mbris_species;
DROP POLICY IF EXISTS "Enable update for authenticated users only" ON mbris_species;
DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON mbris_species;

-- 2. 읽기 권한: 모든 사용자 허용 (웹 검색 기능용)
CREATE POLICY "Enable read access for all users"
ON mbris_species FOR SELECT
TO public
USING (true);

-- 3. 쓰기 권한: 인증된 사용자만 허용 (관리자만)
CREATE POLICY "Enable insert for authenticated users only"
ON mbris_species FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Enable update for authenticated users only"
ON mbris_species FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Enable delete for authenticated users only"
ON mbris_species FOR DELETE
TO authenticated
USING (true);

-- 4. 현재 정책 확인 (실행 후 결과 확인용)
SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'mbris_species'
ORDER BY cmd, policyname;
