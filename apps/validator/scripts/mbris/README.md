# MBRIS 해양수산생물종목록 데이터 처리 스크립트

이 디렉토리는 MBRIS (해양생명자원 통합정보시스템) 데이터를 처리하는 스크립트를 포함합니다.

## 📊 데이터 정보

- **출처**: MBRIS (Marine Bio-Resource Information System)
- **원본 파일**: `2025년 국가 해양수산생물 종목록집.xlsx`
- **총 종 수**: 16,216종
  - 해양기록종: 15,955종
  - 담수기록종: 261종

## 📁 스크립트 목록

### 1. `analyzeMbrisSpecies.js`
Excel 파일의 구조를 분석합니다.

```bash
node analyzeMbrisSpecies.js
```

**출력**:
- 시트 목록
- 컬럼 정보
- 데이터 샘플
- 컬럼별 통계

### 2. `convertToJson.js`
Excel 파일을 JSON으로 변환합니다.

```bash
node convertToJson.js
```

**입력**: `data/mbris-raw/2025년 국가 해양수산생물 종목록집.xlsx`

**출력**:
- `data/mbris_species.json` (13.43 MB)
  - 전체 종 데이터 (16,216종)
- `data/mbris_korean_names.json`
  - 국명-학명 양방향 매핑 (8,720쌍)

### 3. `uploadToSupabase.js`
JSON 데이터를 Supabase에 업로드합니다.

```bash
node uploadToSupabase.js
```

**전제 조건**:
1. `.env.local` 파일에 Supabase 환경 변수 설정
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_key
   ```

2. Supabase migration 실행
   ```bash
   # SQL Editor에서 실행:
   # supabase/migrations/20251020000001_create_mbris_species.sql
   ```

**처리 과정**:
- 기존 데이터 삭제 (있는 경우)
- 배치 업로드 (1,000건씩)
- 진행률 표시
- 최종 확인

## 🗄️ 데이터베이스 스키마

### `mbris_species` 테이블

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `id` | SERIAL | Primary Key |
| `korean_name` | TEXT | 국명 |
| `scientific_name` | TEXT | 학명 (필수) |
| `kingdom` | TEXT | 계 (영문) |
| `phylum` | TEXT | 문 (영문) |
| `class` | TEXT | 강 (영문) |
| `order` | TEXT | 목 (영문) |
| `family` | TEXT | 과 (영문) |
| `genus` | TEXT | 속 (영문) |
| `species` | TEXT | 종명 |
| `kingdom_kr` ~ `species_kr` | TEXT | 한글 분류명 |
| `author` | TEXT | 명명법 (저자) |
| `year` | INTEGER | 명명 연도 |
| `record_type` | TEXT | 해양기록종/담수기록종 |
| `category_major` | TEXT | 대관리 분류 |
| `category_minor` | TEXT | 소관리 분류 |
| `has_mabik` | BOOLEAN | 국립해양생물자원관 보유 |
| `has_deposit` | BOOLEAN | 기탁등록보존기관 보유 |
| `has_nifs` | BOOLEAN | 국립수산과학원 보유 |
| `source` | TEXT | 데이터 출처 (MBRIS) |
| `created_at` | TIMESTAMP | 생성 시각 |
| `updated_at` | TIMESTAMP | 수정 시각 |

## 🔍 인덱스

- `idx_mbris_korean_name`: 국명 검색 최적화
- `idx_mbris_scientific_name`: 학명 검색 최적화
- `idx_mbris_genus`: 속 검색 최적화
- `idx_mbris_korean_name_gin`: 국명 전문 검색
- `idx_mbris_scientific_name_gin`: 학명 전문 검색

## 📝 사용 예시

### 전체 프로세스

```bash
# 1. 데이터 구조 분석
node analyzeMbrisSpecies.js

# 2. JSON 변환
node convertToJson.js

# 3. Supabase 업로드 (migration 먼저 실행)
node uploadToSupabase.js
```

## ⚠️ 주의사항

1. **원본 파일 위치**: `data/mbris-raw/` 디렉토리에 Excel 파일 저장
2. **환경 변수**: `.env.local`에 Supabase 설정 필수
3. **Migration**: 업로드 전 Supabase migration 실행 필수
4. **중복 업로드**: 기존 데이터는 자동 삭제됨

## 🔗 관련 파일

- **Migration**: `supabase/migrations/20251020000001_create_mbris_species.sql`
- **Validator**: `app/services/validators/mbrisValidator.ts` (예정)
- **원본 데이터**: `data/mbris-raw/2025년 국가 해양수산생물 종목록집.xlsx`
- **처리된 데이터**: `scripts/mbris/data/mbris_species.json`

## 📚 참고

- MBRIS 공식 사이트: https://www.mbris.kr/
- NIBR 스크립트 참고: `scripts/nibr/`

---

**Updated**: 2025-10-20
