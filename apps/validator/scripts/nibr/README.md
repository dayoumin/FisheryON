# 국립생물자원관 종목록 업데이트 가이드

## 📅 업데이트 주기
- **연 1~2회** 수동 업데이트
- 국립생물자원관에서 새로운 종목록 발표 시

## 📥 데이터 다운로드

### 1. 종목록 다운로드
다음 사이트 중 하나에서 최신 종목록 다운로드:
- [국가생물종지식정보시스템](https://www.kbr.go.kr/stat/ktsnfiledown/downpopup.do)
- [국립생물자원관 오픈데이터](https://species.nibr.go.kr/opendata/openDataView.do?seq_no=1)
- [공공데이터포털](https://www.data.go.kr) - "국립생물자원관 종목록" 검색

### 2. 파일 저장 위치
```
scripts/nibr/data/species_list.xlsx
```

## 🔄 업데이트 절차

### 1단계: 데이터 처리
```bash
# scripts/nibr 디렉토리로 이동
cd scripts/nibr

# 필요한 패키지 설치 (처음 실행 시)
npm install xlsx iconv-lite dotenv @supabase/supabase-js

# Excel 파일을 JSON으로 변환
node downloadNibrData.js
```

### 2단계: Supabase 테이블 생성 (최초 1회)
Supabase 대시보드에서 SQL Editor 열어서 다음 SQL 실행:

```sql
-- 기존 테이블 삭제 (있는 경우)
DROP TABLE IF EXISTS nibr_species CASCADE;

-- 국립생물자원관 종목록 테이블 생성
CREATE TABLE nibr_species (
    id SERIAL PRIMARY KEY,
    korean_name TEXT,
    scientific_name TEXT NOT NULL,
    english_name TEXT,
    kingdom TEXT,
    phylum TEXT,
    class TEXT,
    "order" TEXT,
    family TEXT,
    genus TEXT,
    author TEXT,
    year INTEGER,
    status TEXT,
    endemic BOOLEAN DEFAULT FALSE,
    protected BOOLEAN DEFAULT FALSE,
    invasive BOOLEAN DEFAULT FALSE,
    source TEXT DEFAULT 'NIBR',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 인덱스 생성
CREATE INDEX idx_nibr_korean_name ON nibr_species(korean_name);
CREATE INDEX idx_nibr_scientific_name ON nibr_species(scientific_name);
CREATE INDEX idx_nibr_english_name ON nibr_species(english_name);

-- 텍스트 검색 인덱스 (pg_trgm 확장 필요)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_nibr_korean_name_trgm ON nibr_species USING gin (korean_name gin_trgm_ops);
CREATE INDEX idx_nibr_scientific_name_trgm ON nibr_species USING gin (scientific_name gin_trgm_ops);

-- RLS 설정
ALTER TABLE nibr_species ENABLE ROW LEVEL SECURITY;

-- 읽기 권한 (모든 사용자)
CREATE POLICY "Allow public read access" ON nibr_species
    FOR SELECT USING (true);
```

### 3단계: 데이터 업로드
```bash
# Supabase에 데이터 업로드
node uploadToSupabase.js
```

## 📊 데이터 구조

### Excel 파일 예상 컬럼
- 국명 (Korean Name)
- 학명 (Scientific Name)
- 영명 (English Name)
- 계 (Kingdom)
- 문 (Phylum)
- 강 (Class)
- 목 (Order)
- 과 (Family)
- 속 (Genus)
- 명명자 (Author)
- 명명년도 (Year)
- 상태 (Status)
- 고유종 여부 (Endemic)
- 보호종 여부 (Protected)
- 외래종 여부 (Invasive)

### JSON 변환 형식
```json
{
  "korean_name": "참개구리",
  "scientific_name": "Pelophylax nigromaculatus",
  "english_name": "Black-spotted pond frog",
  "kingdom": "동물계",
  "phylum": "척삭동물문",
  "class": "양서강",
  "order": "무미목",
  "family": "개구리과",
  "genus": "Pelophylax",
  "author": "Hallowell",
  "year": 1861,
  "status": "정상",
  "endemic": false,
  "protected": false,
  "invasive": false,
  "source": "NIBR",
  "updated_at": "2024-01-30T00:00:00Z"
}
```

## ⚠️ 주의사항

1. **Excel 파일 형식 확인**
   - 실제 다운로드한 파일의 컬럼 순서와 이름 확인
   - `downloadNibrData.js`의 컬럼 인덱스 수정 필요

2. **문자 인코딩**
   - 한글 깨짐 현상 발생 시 인코딩 확인
   - 일반적으로 UTF-8 사용

3. **데이터 크기**
   - 전체 종목록은 약 5만개 이상
   - 업로드 시 배치 처리로 진행

4. **기존 데이터 처리**
   - 새 데이터 업로드 전 기존 테이블 백업 권장
   - `nibr_species_backup_YYYYMMDD` 형식으로 백업

## 🧪 테스트

업로드 완료 후 다음 테스트 실행:
```bash
# 테스트 쿼리 실행
node testQuery.js
```

또는 웹 앱에서 직접 테스트:
1. 웹 앱의 "국명 검색" 탭 이동
2. "참개구리" 등 테스트 검색
3. 결과 확인

## 📞 문의
문제 발생 시 GitHub Issues에 등록