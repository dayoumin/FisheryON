# 법령 별표 스크래핑 스크립트

법령정보센터에서 국외반출승인대상 생물자원 데이터를 수집하는 스크립트입니다.

## 🚀 빠른 시작

### 1. 의존성 설치

```bash
# Node.js 패키지 설치 (프로젝트 루트에서)
npm install puppeteer
```

### 2. 스크립트 실행

```bash
# 프로젝트 루트에서 실행
node scripts/legal/scrapeBylpyoLocal.js
```

### 3. 결과 확인

```bash
# CSV 파일 확인
cat data/legal/current/bylpyo1.csv

# 또는 Excel에서 열기
start data/legal/current/bylpyo1.csv
```

---

## 📁 생성되는 파일

### 출력 파일

```
data/
└── legal/
    └── current/
        └── bylpyo1.csv    # 국외반출승인대상 생물자원 목록
```

### 디버그 파일 (문제 발생 시 확인)

```
debug/
├── search_page.html       # 검색 페이지 HTML
├── search_result.html     # 검색 결과 HTML
└── bylpyo_detail.html     # 별표 상세 페이지 HTML
```

---

## 🔧 스크립트 설정

`scrapeBylpyoLocal.js` 파일 상단의 `CONFIG` 객체에서 설정 변경 가능:

```javascript
const CONFIG = {
  LAW_KEYWORD: '생물다양성 보전 및 이용에 관한 법률 시행규칙',
  BYLPYO_NUMBER: 1,
  OUTPUT_DIR: 'data/legal/current',
  SEARCH_URL: 'https://www.law.go.kr/lsBylSc.do?menuId=9&subMenuId=55&tabMenuId=261',
  HEADLESS: false,  // true: 백그라운드 실행, false: 브라우저 표시
  SLOW_MO: 100      // 동작 속도 조절 (밀리초)
};
```

---

## 🐛 문제 해결

### 1. 검색 필드를 찾을 수 없다는 에러

```
❌ 검색 입력 필드를 찾을 수 없습니다.
```

**해결**:
1. `debug/search_page.html` 파일 확인
2. 검색 입력 필드의 실제 선택자 찾기 (id, name, class)
3. `scrapeBylpyoLocal.js`의 `searchInputSelectors` 배열에 추가

```javascript
const searchInputSelectors = [
  'input[name="query"]',
  '#query',
  'input[type="text"]',
  '.search-input',
  // 여기에 추가
  '#실제선택자'
];
```

---

### 2. 별표 링크를 찾을 수 없다는 에러

```
❌ 별표 1을(를) 찾을 수 없습니다.
```

**해결**:
1. `debug/search_result.html` 파일 확인
2. 스크립트가 출력하는 "찾은 링크 목록" 확인
3. 별표 링크의 실제 텍스트 패턴 확인
4. 필요 시 코드의 별표 검색 로직 수정

```javascript
// 예: "별표1" 대신 "[별표 1]" 형식인 경우
const bylpyoLink = links.find(link => {
  const text = link.textContent.trim();
  return text.includes(`[별표 ${bylpyoNum}]`);
});
```

---

### 3. 테이블을 찾을 수 없다는 에러

```
❌ 테이블을 찾을 수 없습니다.
```

**해결**:
1. `debug/bylpyo_detail.html` 파일 확인
2. 테이블의 실제 선택자 찾기
3. `tableSelectors` 배열에 추가

```javascript
const tableSelectors = [
  'table',
  '.tbl',
  '.data-table',
  // 여기에 추가
  '#실제테이블선택자'
];
```

---

## 📊 CSV 데이터 구조 예시

```csv
분류군,학명,국명,비고
식물,Carex okamotoi,백두사초,고유종
식물,Cymbidium goeringii,보춘화,난초과
포유류,Lutra lutra,수달,멸종위기
...
```

**컬럼 설명**:
- 실제 컬럼은 법령정보센터의 별표 구조에 따라 다름
- 스크립트 실행 시 자동으로 분석되어 출력됨

---

## 🔄 다음 단계

### 1. CSV 데이터 검증

```bash
# CSV 파일 확인
head -20 data/legal/current/bylpyo1.csv
```

**확인 사항**:
- [ ] 헤더가 올바른가?
- [ ] 학명 컬럼이 있는가?
- [ ] 국명 컬럼이 있는가?
- [ ] 인코딩이 UTF-8인가?

---

### 2. Supabase 업로드용 스크립트 작성

CSV 데이터가 올바르게 추출되면, Supabase 업로드 스크립트 작성:

```bash
node scripts/legal/uploadToSupabase.js
```

**업로드 전 확인**:
- [ ] CSV 컬럼과 Supabase 테이블 스키마 매칭
- [ ] 학명 정규화 (대소문자, 공백 등)
- [ ] 중복 데이터 처리 로직

---

### 3. 국명 검색 UI에 표시

Supabase 업로드 완료 후, 국명 검색 결과에 법적상태 표시:

```typescript
// app/components/validator/KoreanNameSearch.tsx
interface KoreanMapping {
  // ...기존 필드
  legalStatus?: {
    exportRestricted: boolean;  // 국외반출승인대상
    endangered: string | null;  // 멸종위기등급
    // ...
  };
}

// UI 표시
{result.legalStatus?.exportRestricted && (
  <Badge variant="warning">국외반출승인대상</Badge>
)}
```

---

## 📚 참고 문서

- [LEGAL_DATA_FINAL_STRATEGY.md](../../docs/analysis/LEGAL_DATA_FINAL_STRATEGY.md) - 전체 전략
- [LAW_GO_KR_SCRAPING_STRATEGY.md](../../docs/analysis/LAW_GO_KR_SCRAPING_STRATEGY.md) - 스크래핑 상세
- [LAW_BYLPYO_CHANGE_DETECTION.md](../../docs/analysis/LAW_BYLPYO_CHANGE_DETECTION.md) - 변경 감지

---

## ⚠️ 주의사항

1. **법령정보센터 서버 부하 주의**
   - 테스트 시에만 실행
   - 연속 실행 금지 (최소 1분 간격)

2. **브라우저 창 닫지 말기**
   - `HEADLESS: false`일 때 브라우저가 자동으로 열림
   - 스크립트가 완료될 때까지 대기

3. **인코딩 확인**
   - 모든 파일은 UTF-8 인코딩
   - Windows에서 Excel로 열 때 깨질 수 있음 (정상)
   - VS Code 또는 메모장에서 확인 권장

---

**최종 업데이트**: 2025-01-12
