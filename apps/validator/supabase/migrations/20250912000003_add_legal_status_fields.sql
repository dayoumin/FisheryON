-- 법률 관련 상태 정보 필드 추가
-- 국외반출승인, 멸종위기종, 해양보호생물 등 법률 정보 추가

-- 기존 테이블에 법률 관련 필드 추가
ALTER TABLE nibr_species 
ADD COLUMN IF NOT EXISTS export_restricted BOOLEAN DEFAULT FALSE,  -- 국외반출승인 대상
ADD COLUMN IF NOT EXISTS endangered_species BOOLEAN DEFAULT FALSE,  -- 멸종위기종
ADD COLUMN IF NOT EXISTS marine_protected BOOLEAN DEFAULT FALSE,    -- 해양보호생물
ADD COLUMN IF NOT EXISTS wildlife_protection BOOLEAN DEFAULT FALSE, -- 야생생물보호법 대상
ADD COLUMN IF NOT EXISTS natural_monument BOOLEAN DEFAULT FALSE,     -- 천연기념물
ADD COLUMN IF NOT EXISTS legal_status TEXT,                          -- 법적 지위 요약
ADD COLUMN IF NOT EXISTS legal_references TEXT[],                    -- 관련 법률 참조

-- 인덱스 추가 (검색 성능 향상)
CREATE INDEX IF NOT EXISTS idx_nibr_export_restricted ON nibr_species(export_restricted);
CREATE INDEX IF NOT EXISTS idx_nibr_endangered_species ON nibr_species(endangered_species);
CREATE INDEX IF NOT EXISTS idx_nibr_marine_protected ON nibr_species(marine_protected);
CREATE INDEX IF NOT EXISTS idx_nibr_wildlife_protection ON nibr_species(wildlife_protection);
CREATE INDEX IF NOT EXISTS idx_nibr_natural_monument ON nibr_species(natural_monument);

-- 코멘트 추가
COMMENT ON COLUMN nibr_species.export_restricted IS '국외반출승인 대상 여부 (생물다양성보전법)';
COMMENT ON COLUMN nibr_species.endangered_species IS '멸종위기종 여부 (야생생물보호법)';
COMMENT ON COLUMN nibr_species.marine_protected IS '해양보호생물 여부 (해양생태계 보전 및 관리에 관한 법률)';
COMMENT ON COLUMN nibr_species.wildlife_protection IS '야생생물보호법 대상 여부';
COMMENT ON COLUMN nibr_species.natural_monument IS '천연기념물 지정 여부 (문화재보호법)';
COMMENT ON COLUMN nibr_species.legal_status IS '법적 지위 요약 정보';
COMMENT ON COLUMN nibr_species.legal_references IS '관련 법률 참조 목록';