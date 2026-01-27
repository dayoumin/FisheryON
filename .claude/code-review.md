# first-record 코드 리뷰

## 개요

first-record 앱의 주요 모듈에 대한 코드 리뷰 결과입니다.

---

## 1. src/literature/ - 문헌 수집 모듈

### 전체 평가: 우수 (Good)

#### 장점

1. **일관된 인터페이스** - `ILiteratureClient` 인터페이스로 11개 소스 통일
2. **타입 안전성** - TypeScript strict 모드 준수, 명시적 타입 정의
3. **Rate Limiting** - 모든 클라이언트에 API 호출 간격 제한 구현
4. **에러 처리** - try-catch로 API 에러 적절히 처리
5. **한국 특화** - Korea/Corea 키워드 분리 검색 (BHL)

#### 개선 필요

| 파일 | 이슈 | 심각도 |
|------|------|--------|
| collector.ts | `fs.readFileSync`, `fs.writeFileSync` 사용 - Next.js Edge에서 불가 | 중간 |
| openalex-client.ts | `Buffer` 대신 `Uint8Array` 사용 중 (좋음) | - |
| scienceon-client.ts | XML 파싱 정규식 - 복잡한 XML에서 불안정할 수 있음 | 낮음 |

#### 코드 예시 (좋은 패턴)

```typescript
// openalex-client.ts:314 - Rate limit 구현
private async rateLimit(): Promise<void> {
  const now = Date.now();
  const elapsed = now - this.lastRequestTime;
  if (elapsed < API_DELAY) {
    await delay(API_DELAY - elapsed);
  }
  this.lastRequestTime = Date.now();
}
```

---

## 2. src/worms/ - WoRMS 이명 추출

### 전체 평가: 우수 (Good)

#### 장점

1. **입력 검증** - `InputValidator`로 학명 형식 검증/자동수정
2. **재시도 로직** - `fetchWithRetry` 유틸로 429 에러 처리
3. **한글 에러 메시지** - 사용자 친화적

#### 개선 필요

| 이슈 | 심각도 | 상태 |
|------|--------|------|
| `console.log` 직접 사용 - 프로덕션에서 로거 필요 | 낮음 | ✅ 해결됨 |

> **해결**: `src/utils/logger.ts` 추가, 환경별 로그 레벨 제어 구현

---

## 3. Ollama LLM 분석 (유지)

### 전체 평가: 우수 (Good)

> **결정**: PDF 분석 제외, **Ollama 기반 AI 분석 유지**

#### 구현 현황

| 파일 | 역할 |
|------|------|
| `config/first-record.ts` | OLLAMA_CONFIG (URL, 모델, 옵션) |
| `services/first-record/llm/` | 프롬프트 빌더, 응답 파서 |
| `first-record/page.tsx` | Ollama API 호출 |

#### 설정

```typescript
// config/first-record.ts
export const OLLAMA_CONFIG = {
  baseUrl: process.env.NEXT_PUBLIC_OLLAMA_URL || 'http://localhost:11434',
  defaultModel: 'qwen2.5:7b',
  requestDelay: 500,
  generateOptions: { temperature: 0.1, num_predict: 2048 },
};
```

#### 사용처

- 문헌 초록 분석 (최초기록 후보 판별)
- 한국 관련 키워드 탐지
- 신뢰도 점수 계산

---

## 4. src/utils/ - 유틸리티

### 전체 평가: 우수 (Good)

#### fetchWithRetry.ts

- 429 Too Many Requests 처리
- Retry-After 헤더 파싱
- 지수 백오프

#### inputValidator.ts

- 학명 대소문자 자동 수정 (Danaus plexippus)
- 아종명 처리 (subsp., var. 등)
- 특수문자 제거

---

## 5. app/api/ - API 라우트

### 통합 대상

| 라우트 | 통합 | 평가 |
|--------|------|------|
| /api/literature | O | 우수 |
| /api/search | O | 우수 |
| /api/export | O | 우수 - xlsx 라이브러리 사용 |
| /api/pdf/* | X | 제외 |

### /api/export (Excel 내보내기)

**평가: 우수**

- xlsx 라이브러리로 다중 시트 생성
- 시트1: 검색 결과 요약
- 시트2: 이명 목록
- 시트3: 검색 링크
- 열 너비 자동 설정

```typescript
// export/route.ts - 좋은 패턴
summarySheet['!cols'] = [
  { wch: 30 },  // 입력 학명
  { wch: 30 },  // 유효 학명
  { wch: 12 },  // AphiaID
  // ...
];
```

---

## 6. components/ - UI 컴포넌트

### 통합 대상

| 컴포넌트 | 통합 | 평가 |
|----------|------|------|
| LiteratureCard | O | 우수 - Collapsible로 상세 정보 |
| SpeciesInput | O | 우수 - 파일 업로드 + 수동 입력 |
| SpeciesList | O | 우수 |
| ~~PdfUploader~~ | X | 제외 |
| ~~LlmSettings~~ | X | 제외 |

### LiteratureCard.tsx

**평가: 우수**

- shadcn/ui Collapsible 활용
- 분석 결과 상세 표시 (채집지, 채집일, 인용문)
- 반응형 레이아웃

### SpeciesInput.tsx

**평가: 우수**

- 파일 업로드 (.xlsx, .csv)
- 수동 입력 (줄바꿈 구분)
- disabled 상태 처리

---

## 통합 시 주의사항

### 1. 파일 시스템 의존성

```typescript
// 현재: Node.js fs 모듈 사용
import * as fs from 'fs';

// 권장: Next.js API Route에서만 사용하도록 분리
// src/literature/collector.ts → app/api/에서만 import
```

### 2. 환경변수 통합

```bash
# first-record 환경변수
BHL_API_KEY=
SCIENCEON_CLIENT_ID=
SCIENCEON_API_KEY=
OPENROUTER_API_KEY=
LLM_PROVIDER=ollama
OLLAMA_MODEL=llama4

# validator에 추가 필요
```

### 3. 타입 충돌 방지

```typescript
// first-record/src/types/index.ts와
// validator/app/types/의 중복 타입 정리 필요
```

---

## 요약

### 통합 대상

| 모듈 | 평가 | 통합 난이도 |
|------|------|-------------|
| src/literature/ | 우수 | 중간 |
| src/worms/ | 우수 | 낮음 |
| src/utils/ | 우수 | 낮음 |
| app/api/export | 우수 | 낮음 |
| components/ | 우수 | 낮음 |

### 제외 항목

| 모듈 | 이유 |
|------|------|
| src/llm/ | PDF 분석 제외 |
| src/pdf/ | PDF 처리 제외 |
| app/api/pdf/* | PDF 관련 제외 |
| PdfUploader | PDF 업로드 제외 |
| LlmSettings | LLM 설정 제외 |

### 내보내기 방식

| 방식 | 구현 | 상태 |
|------|------|------|
| Excel 다운로드 | xlsx 라이브러리 | 기존 코드 활용 |
| 클립보드 복사 | navigator.clipboard | 추가 구현 필요 |

**전체 코드 품질: 우수 (Good)**

- TypeScript 활용도 높음
- 에러 처리 일관성 있음
- API 설계 적절함
- 통합 가능한 상태

---

**작성일**: 2026-01-19
**업데이트**: 2026-01-22 - Ollama LLM 분석 유지 반영, 코드 개선 완료
