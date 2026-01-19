# 원본 데이터 저장소

이 디렉토리는 외부에서 다운로드한 원본 데이터 파일을 보관합니다.

## 📁 디렉토리 구조

```
data/
├── nibr-raw/           # 국가생물종목록 (NIBR) 원본 데이터
│   └── 2024년 국가생물종목록_v1.2.xlsx
├── mbris-raw/          # 해양수산생물종목록 (MBRIS) 원본 데이터
│   └── 2025년 국가 해양수산생물 종목록집.xlsx
├── col-raw/            # Catalogue of Life (CoL) 원본 데이터
│   └── (다운로드된 CoL 데이터)
└── lpsn-raw/           # List of Prokaryotic names (LPSN) 원본 데이터
    └── (다운로드된 LPSN 데이터)
```

## 🔄 데이터 처리 흐름

```
원본 데이터 (data/*-raw/)
    ↓
처리 스크립트 (scripts/*)
    ↓
처리된 데이터
    ├── JSON (public/data/*.json)
    └── Supabase DB
```

## 📋 데이터 소스별 처리 스크립트

### NIBR (국가생물종목록)
- **원본 위치**: `data/nibr-raw/`
- **처리 스크립트**: `scripts/nibr/`
  - `analyzeExcel.js` - Excel 파일 구조 분석
  - `downloadNibrData.js` - NIBR 데이터 다운로드
  - `uploadToSupabase.js` - Supabase 업로드
- **출력**:
  - `scripts/nibr/data/nibr_species.json`
  - `public/data/korean-names.json`
  - Supabase 테이블: `nibr_species`

### MBRIS (해양수산생물종목록)
- **원본 위치**: `data/mbris-raw/`
- **처리 스크립트**: `scripts/mbris/` (예정)
  - `analyzeMbris.js` - Excel 파일 구조 분석
  - `convertToJson.js` - JSON 변환
  - `uploadToSupabase.js` - Supabase 업로드
- **출력**:
  - `scripts/mbris/data/mbris_species.json` (예정)
  - `public/data/mbris-names.json` (예정)
  - Supabase 테이블: `mbris_species` (예정)

### CoL (Catalogue of Life)
- **원본 위치**: `data/col-raw/`
- **처리 스크립트**: `scripts/`
  - `download-col-data.js`
  - `extract-col-species.js`
  - `generate-col-typo-index.js`
- **출력**:
  - `public/data/col-typo-index.json`
  - `col-version.json`

### LPSN (List of Prokaryotic names)
- **원본 위치**: `data/lpsn-raw/`
- **처리 스크립트**: `scripts/lpsn-sync/`
- **출력**:
  - Supabase 테이블: `lpsn_species`

## 🚫 .gitignore

이 디렉토리의 모든 원본 데이터 파일은 `.gitignore`에 포함되어 Git에 커밋되지 않습니다.
파일 크기가 크고, 외부에서 다운로드 가능하므로 버전 관리 대상이 아닙니다.

## 📝 데이터 파일 관리 규칙

1. **원본 파일 보존**: 다운로드한 원본 파일은 삭제하지 않고 보관
2. **버전 명시**: 파일명에 버전/연도 포함 (예: `2024년 국가생물종목록_v1.2.xlsx`)
3. **처리된 데이터**: 원본은 수정하지 않고, 처리된 결과는 별도 저장
4. **Git 제외**: 원본 데이터는 Git에 커밋하지 않음 (`.gitignore` 설정)

## 🔗 데이터 소스 링크

- **NIBR**: https://species.nibr.go.kr/
- **MBRIS**: https://www.mbris.kr/
- **CoL**: https://www.catalogueoflife.org/
- **LPSN**: https://lpsn.dsmz.de/

---

**Updated**: 2025-10-20
