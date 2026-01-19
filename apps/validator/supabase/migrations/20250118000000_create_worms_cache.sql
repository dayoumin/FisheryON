-- WoRMS 검증 결과 캐시 테이블
-- 목적: 외부 API 호출 감소 및 응답 속도 향상

CREATE TABLE IF NOT EXISTS worms_cache (
  -- 기본 키 (소문자로 정규화된 학명)
  scientific_name VARCHAR(255) PRIMARY KEY,

  -- 검증 결과 전체 (JSON)
  result JSONB NOT NULL,

  -- 검증 상태 (차등 TTL 적용을 위함)
  status VARCHAR(50) NOT NULL,
  -- 가능한 값: 'valid', 'accepted', 'synonym', 'unaccepted', 'not_found', 'error'

  -- 캐시 메타데이터
  cached_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  hit_count INTEGER DEFAULT 0,
  last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_worms_cache_expires_at ON worms_cache(expires_at);
CREATE INDEX IF NOT EXISTS idx_worms_cache_status ON worms_cache(status);
CREATE INDEX IF NOT EXISTS idx_worms_cache_cached_at ON worms_cache(cached_at);

-- 만료된 캐시 자동 정리를 위한 함수
CREATE OR REPLACE FUNCTION cleanup_expired_worms_cache()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM worms_cache
  WHERE expires_at < NOW();

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- 주석 추가
COMMENT ON TABLE worms_cache IS 'WoRMS API 검증 결과 캐시 - 외부 API 호출 감소';
COMMENT ON COLUMN worms_cache.scientific_name IS '정규화된 학명 (소문자)';
COMMENT ON COLUMN worms_cache.result IS '전체 검증 결과 (JSONB)';
COMMENT ON COLUMN worms_cache.status IS '검증 상태 (TTL 결정에 사용)';
COMMENT ON COLUMN worms_cache.hit_count IS '캐시 재사용 횟수 (통계용)';
