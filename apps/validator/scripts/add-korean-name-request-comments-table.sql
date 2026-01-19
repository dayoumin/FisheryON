-- 국명 요청 댓글 테이블 생성 (간소화 버전)
CREATE TABLE IF NOT EXISTS korean_name_request_comments (
  id BIGSERIAL PRIMARY KEY,
  request_id BIGINT NOT NULL REFERENCES korean_name_requests(id) ON DELETE CASCADE,
  content TEXT NOT NULL,               -- 댓글 내용
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 인덱스 추가 (성능 최적화)
CREATE INDEX IF NOT EXISTS idx_korean_name_request_comments_request_id
  ON korean_name_request_comments(request_id);

CREATE INDEX IF NOT EXISTS idx_korean_name_request_comments_created_at
  ON korean_name_request_comments(created_at DESC);

-- RLS (Row Level Security) 정책
ALTER TABLE korean_name_request_comments ENABLE ROW LEVEL SECURITY;

-- 모든 사용자가 읽기 가능
CREATE POLICY "Anyone can view comments" ON korean_name_request_comments
  FOR SELECT USING (true);

-- 관리자만 댓글 작성 가능 (여기서는 모두 허용, 실제로는 인증 필요)
CREATE POLICY "Admins can create comments" ON korean_name_request_comments
  FOR INSERT WITH CHECK (true);
