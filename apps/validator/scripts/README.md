# 📜 Scripts 디렉토리

이 디렉토리는 데이터 처리 및 관리를 위한 스크립트를 포함합니다.

## 📁 디렉토리 구조

```
scripts/
├── nibr/                    # 국립생물자원관 데이터 처리
│   ├── data/               # 처리된 데이터 저장
│   │   └── nibr_species.json  # 61,230종 데이터 (53MB)
│   ├── analyzeExcel.js    # Excel 파일 구조 분석
│   ├── downloadNibrData.js # Excel → JSON 변환
│   ├── uploadToSupabase.js # Supabase 업로드
│   └── README.md          # NIBR 스크립트 가이드
└── README.md              # 이 파일
```

## 🔧 NIBR 데이터 처리 스크립트

### 사용 목적
국립생물자원관에서 제공하는 국가생물종목록 Excel 파일을 처리하여 Supabase에 업로드

### 실행 순서
```bash
# 1. Excel 파일 분석 (선택사항)
node scripts/nibr/analyzeExcel.js

# 2. Excel → JSON 변환
node scripts/nibr/downloadNibrData.js

# 3. Supabase 업로드
node scripts/nibr/uploadToSupabase.js
```

### 데이터 소스
- **웹사이트**: [국가생물종지식정보시스템](https://www.kbr.go.kr)
- **파일명**: `2024년 국가생물종목록_v1.2.xlsx`
- **업데이트**: 연 1-2회
- **총 종수**: 61,230종

## 🗄️ 데이터베이스 정보

### Supabase 테이블
- **테이블명**: `nibr_species`
- **주요 컬럼**:
  - `korean_name`: 국명
  - `scientific_name`: 학명
  - `taxonomy`: 분류 정보
  - `status`: 고유종/보호종/외래종 여부

### 환경 변수 필요
```env
NEXT_PUBLIC_SUPABASE_URL=https://...
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

## ⚠️ 주의사항

1. **파일 크기**: `nibr_species.json`은 53MB로 Git 권장 크기 초과
   - 향후 Git LFS 사용 고려 필요
   
2. **업데이트 주기**: 자동화되지 않음, 수동 실행 필요

3. **Excel 형식 변경**: 새 버전의 Excel 파일 구조가 변경될 수 있음
   - `analyzeExcel.js`로 구조 확인 필수
   - 필요시 `downloadNibrData.js`의 컬럼 매핑 수정

## 📊 데이터 통계

현재 업로드된 데이터 (2024년 버전):
- 전체 종: 61,230종
- 한국명 있음: 61,230종
- 영명 있음: 0종 (데이터 없음)
- 고유종: 미분류
- 보호종: 미분류
- 외래종: 미분류

## 🔗 관련 문서

- [데이터 관리 가이드](/docs/DATA_MANAGEMENT.md)
- [NIBR 스크립트 상세 가이드](/scripts/nibr/README.md)
- [CLAUDE.md](/CLAUDE.md)

---
최종 업데이트: 2025-08-01