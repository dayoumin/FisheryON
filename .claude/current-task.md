# 현재 작업: first-record 통합 준비

## 작업 목표
1. first-record 코드 분석 - validator로 통합할 코드 파악
2. 디자인 레퍼런스 수집 - 컬러/레이아웃 개선점

---

## 1단계: first-record 코드 분석

### 분석 대상
- [ ] `src/literature/` - 문헌 수집 클라이언트
- [ ] `src/worms/` - WoRMS API
- [ ] `app/api/` - API 라우트
- [ ] `components/` - UI 컴포넌트

### 분석 결과

---

## src/literature/ - 문헌 수집 모듈 (핵심)

**파일 수**: 14개
**통합 우선순위**: 높음

| 파일 | 역할 |
|------|------|
| types.ts | LiteratureSource, LiteratureItem, PatentItem 등 타입 |
| collector.ts | searchLiterature(), downloadPdfs() 통합 수집기 |
| analyzer.ts | LLM 분석 파이프라인 |
| bhl-client.ts | Biodiversity Heritage Library |
| openalex-client.ts | OpenAlex (현대 논문 주력, 2억+) |
| semantic-client.ts | Semantic Scholar |
| jstage-client.ts | J-STAGE (일본) |
| cinii-client.ts | CiNii (일본) |
| scienceon-client.ts | ScienceON (KISTI 통합, 논문+특허+보고서) |
| kci-client.ts | KCI (한국학술지) |
| riss-client.ts | RISS (학위논문) |
| gbif-client.ts | GBIF (표본 데이터) |
| obis-client.ts | OBIS (해양생물 분포) |

---

## src/worms/ - WoRMS 이명 추출

**파일 수**: 2개
**통합 우선순위**: 높음

- `extractSynonyms()`: 학명 → 이명 목록 추출
- `getSynonymSearchTerms()`: 검색용 문자열 변환
- validator의 WoRMS 검증과 통합 가능

---

## src/llm/ - LLM 클라이언트

**파일 수**: 4개
**통합 우선순위**: 중간

| Provider | 설명 |
|----------|------|
| Ollama | 로컬 LLM |
| OpenRouter | 무료/유료 모델 |
| Grok | xAI |
| OpenAI | GPT |
| Anthropic | Claude |

---

## src/pdf/ - PDF 처리

**파일 수**: 4개
**통합 우선순위**: 제외

- ~~Docling OCR 클라이언트~~ → 제외
- ~~OCR 품질 평가~~ → 제외

> **결정**: PDF 내보내기 기능 제외. Excel 다운로드 + 클립보드 복사 방식 사용

---

## app/api/ - API 라우트

**통합 우선순위**: 높음

| 라우트 | 역할 | 통합 |
|--------|------|------|
| /api/literature | 문헌 검색/수집 | O |
| /api/search | 학명 검색 + URL 생성 | O |
| /api/export | Excel 내보내기 | O |
| ~~/api/pdf/upload~~ | ~~PDF 업로드~~ | X (제외) |
| ~~/api/pdf/analyze~~ | ~~PDF 분석~~ | X (제외) |

---

## components/ - UI 컴포넌트

| 폴더 | 우선순위 | 설명 |
|------|----------|------|
| literature/ | 높음 | LiteratureCard, ~~PdfUploader~~ (제외) |
| species/ | 높음 | SpeciesInput, SpeciesCard 등 |
| dashboard/ | 중간 | 탭, 차트, 통계 카드 |
| settings/ | 중간 | ~~LlmSettings~~ (제외), SearchOptionsPanel |
| common/ | 높음 | EmptyState, ~~RateLimitBanner~~ (제외) |
| ui/ | 낮음 | shadcn (validator와 중복) |

---

## 통합 계획 요약

### Phase 1: 코어 모듈
```
src/literature/ → apps/validator/src/literature/
src/worms/      → apps/validator/src/worms/ (이명 추출 추가)
src/llm/        → (제외 - PDF 분석 없으므로 불필요)
src/pdf/        → (제외)
```

### Phase 2: API 라우트
```
/api/literature → /api/first-record/literature
/api/search     → /api/first-record/search
/api/export     → /api/first-record/export (Excel)
/api/pdf        → (제외)
```

### 내보내기 방식
- **Excel 다운로드**: xlsx 라이브러리 사용 (기존 코드 활용)
- **클립보드 복사**: 테이블 데이터 복사 기능 추가

### Phase 3: UI 컴포넌트
- `/first-record` 페이지 생성
- literature/, species/ 컴포넌트 이동

---

## 2단계: 디자인 레퍼런스

### validator 현재 디자인

**컬러 시스템** (CSS Variables)
- Primary: `hsl(192 91% 36%)` - 청록색 (Cyan)
- 해양 테마 그라데이션 배경 (ocean-bg)
- 글래스모피즘 효과 (glass, glass-dark)
- 다크 모드 지원

**특징**
- 해양생물 패턴 배경 (물고기, 해초, 산호 등)
- 부드러운 애니메이션 (drift, swim)
- shadcn/ui 기반

### first-record 현재 디자인

**컬러 시스템** (Tailwind v4)
- Primary: `hsl(221.2 83.2% 53.3%)` - 파랑색
- Confidence Level 컬러 (level-1~4)
- Status 컬러 (success, warning, info)

**특징**
- 더 체계적인 디자인 토큰
- 과학적 폰트 변수 (font-scientific)
- 단순하고 기능적인 UI

### 디자인 불일치 문제점

| 항목 | validator | first-record |
|------|-----------|--------------|
| Primary 컬러 | 청록 (#0891b2) | 파랑 (#3b82f6) |
| Tailwind 버전 | v3 | v4 |
| 배경 | 해양 패턴 | 단순 |
| 폰트 시스템 | 기본 | 확장 (scientific) |

### 개선 방향 제안

**1. 컬러 통일** (청록색 기반)
```css
--color-primary: hsl(192 91% 36%);  /* validator 기준 */
```

**2. 디자인 토큰 확장** (first-record 참고)
- Confidence Level 컬러 도입
- Status 컬러 통일
- 과학적 폰트 추가

**3. Tailwind 버전**
- v3 유지 (validator 기준)
- first-record 코드 통합 시 v3로 변환

**4. 해양 테마 유지**
- 배경 패턴은 대시보드에만 적용
- 작업 페이지는 단순한 배경

### 다음 단계
- [ ] 컬러 팔레트 확정
- [ ] 디자인 토큰 통합 문서 작성
- [ ] 컴포넌트 스타일 가이드

---

**시작**: 2026-01-19
**상태**: 진행 중