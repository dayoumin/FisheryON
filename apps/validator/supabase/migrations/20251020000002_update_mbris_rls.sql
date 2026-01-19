-- MBRIS RLS 정책 수정
-- anon 키로도 데이터 업로드 가능하도록 수정

-- 기존 정책 삭제
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON mbris_species;
DROP POLICY IF EXISTS "Enable update for authenticated users only" ON mbris_species;
DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON mbris_species;

-- 새로운 정책: anon 사용자도 삽입 가능 (데이터 업로드용)
CREATE POLICY "Enable insert for all users" ON mbris_species
    FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Enable update for all users" ON mbris_species
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Enable delete for authenticated users only" ON mbris_species
    FOR DELETE
    TO authenticated
    USING (true);
