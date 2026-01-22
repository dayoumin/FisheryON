# TODO.md

당장 할 일 (1~3일)

## 완료됨

### 공유 패키지 검토 (완료)
- [x] packages/ui 필요 여부 결정 → **불필요** (first-record가 별도 앱이 아닌 validator 내 탭)
- [x] packages/shared 필요 여부 결정 → **불필요** (design-tokens가 이미 중앙화됨)

### 연구동향 시스템 (완료)
- [x] OpenAlex, NANET, PubMed 통합 검색
- [x] 키워드 관리 (조직/사용자)
- [x] 동향 페이지 UI
- [x] 이메일 구독 시스템 (배포 시 활성화)
- [x] 한국 키워드 필터링 최적화 및 테스트

- [x] 모노레포 초기 구조 생성
- [x] validator 앱 이전
- [x] first-record 앱 이전
- [x] 프로젝트 비전 정리 (VISION.md)
- [x] 로드맵 작성 (ROADMAP.md)
- [x] 문서 체계 수립 (CLAUDE.md, TODO.md, ROADMAP.md, VISION.md)
- [x] 통합 플랫폼 IA 확정
- [x] 네비게이션/사이드바 구현
- [x] 페이지 라우팅 설정 (/, /validate, /trends, /settings 등)
- [x] 대시보드 페이지 구현
- [x] 설정 페이지 기본 UI
- [x] /validate 페이지 레이아웃 수정 (배경 제거, 스타일 정리)
- [x] Sidebar/Header 디자인 개선 (cyan-blue 테마)
- [x] 컬러 팔레트 통일 (primary: cyan)
- [x] 데스크탑 관련 코드 삭제 (AppWrapper, PlatformProvider, desktop/)
- [x] first-record 코드 분석 완료 (`.claude/code-review.md`)
- [x] PDF/LLM 기능 유지 결정 (Ollama 기반 AI 분석)
- [x] 중복 문서 정리 (first-record/docs 세션 파일, validator/temp.md 등)
- [x] apps/validator/CLAUDE.md 간소화

### first-record 통합 (완료)
- [x] validator에 최초기록 UI 구현 (`/first-record` 페이지)
- [x] src/literature/ 통합 (OpenAlex, GBIF, OBIS, NANET, PubMed)
- [x] src/worms/ 통합 (이명 추출)
- [x] API 라우트 통합 (/api/first-record/*)
- [x] 타입 정의 완료 (types/first-record.ts)
- [x] 설정 파일 구성 (config/first-record.ts)
- [x] Korea 키워드 최적화 (28개, False Positive 방지)
- [x] first-record/page.tsx 코드 리뷰 완료

### first-record 코드 개선 (완료)
- [x] alert() → toast 교체 (sonner 사용)
- [x] Ollama URL 환경변수화 (OLLAMA_CONFIG)
- [x] console.log → logger 교체

---

**Updated**: 2026-01-22
