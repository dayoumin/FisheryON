# CLAUDE.md

This file provides guidance to Claude Code when working with this monorepo.

## 프로젝트 개요

**FisheryON** - 수산과학 통합 플랫폼

연구자가 ChatGPT에 물어보고, Scholar에서 찾고, WoRMS에서 확인하고, 엑셀에 정리하던 것을 **한번에** 처리하는 도구.

### 핵심 가치 (vs ChatGPT)

ChatGPT가 **못하는 것**에 집중:
- 실시간 데이터 (WoRMS 오늘 등록된 신종)
- 전문 DB 연동 (학명 검증, 이명 추적)
- 한국 특화 (국내 논문, 수과원 자료, 법령)
- 지속 추적 (팔로우 + 알림)
- 작업 연계 (검증 → 문헌검색 → 보고서)

### 대상 사용자

- 생물학 연구자, 분류학자
- 수산과학자, 대학원생
- 해양수산 정책담당자

## 모노레포 구조

```
fisheryON/
├── apps/
│   ├── validator/       # 메인 앱 (학명검증 + 통합 기능)
│   └── first-record/    # 최초기록 (validator로 흡수 예정)
├── packages/            # 공유 패키지 (예정)
│   ├── ui/              # 공통 UI 컴포넌트
│   └── shared/          # 공통 유틸, 타입
└── tooling/             # eslint, prettier, tsconfig
```

## 기술 스택

| 영역 | 기술 |
|------|------|
| 프레임워크 | Next.js 15, React 19 |
| 언어 | TypeScript (strict) |
| 스타일 | Tailwind CSS 3, shadcn/ui |
| DB | Turso (libSQL) + Drizzle ORM |
| 배포 | Cloudflare Pages |
| 패키지 매니저 | pnpm |
| 모노레포 | Turborepo |

## 개발 명령어

```bash
# 개발
pnpm dev                    # 전체 앱 개발 서버
pnpm dev:validator          # validator만

# 빌드/테스트
pnpm build                  # 전체 빌드
pnpm lint                   # 린트
pnpm type-check             # 타입 체크

# 개별 앱
cd apps/validator
pnpm dev                    # 웹 개발 서버 (포트 3000)
```

## AI 코딩 규칙

### 1. TypeScript 엄격 모드

```typescript
// ❌ 금지
const data: any = await response.json();
const [state, setState] = useState(null);

// ✅ 필수
const data: ApiResponse = await response.json();
const [state, setState] = useState<Type | null>(null);
```

- `any` 타입 절대 금지
- Non-null assertion (`!`) 금지
- 옵셔널 체이닝 (`?.`) 적극 사용

### 2. 코드 작성 후 체크

```bash
npx tsc --noEmit  # 타입 체크 (필수, 항상)
pnpm build        # 빌드 (요청 시에만)
```

### 3. 파일 인코딩

- 모든 소스 파일 UTF-8
- EUC-KR, CP949 금지

## 문서 구조

```
fisheryON/
├── CLAUDE.md      # AI/개발자용 프로젝트 이해 (이 파일)
├── TODO.md        # 1~3일 당장 할 일
├── ROADMAP.md     # 1~8주 계획
├── VISION.md      # 장기 비전 (몇 개월 이후)
└── apps/validator/
    └── CLAUDE.md  # 앱별 상세 가이드
```

## 앱 구조 (validator)

```
apps/validator/app/
├── components/
│   ├── layout/           # AppShell, Sidebar, Header
│   ├── ui/               # shadcn/ui 컴포넌트
│   └── validator/        # 학명검증 전용 컴포넌트
├── config/
│   └── navigation.ts     # 네비게이션 설정
├── (routes)/
│   ├── page.tsx          # 대시보드 (/)
│   ├── validate/         # 학명검증 (/validate)
│   ├── first-record/     # 최초기록 (/first-record)
│   ├── literature/       # 문헌정보 (/literature)
│   ├── trends/           # 연구동향 (/trends)
│   ├── settings/         # 설정 (/settings)
│   └── notifications/    # 알림 (/notifications)
└── page-web.tsx          # 기존 학명검증 앱 (validate에서 사용)
```

## 현재 상태

**Phase**: 모노레포 통합 후 재설계 중

- validator: 완성됨 (학명 검증 + 통합 레이아웃)
- first-record: 개발 중 (validator로 흡수 예정)
- 디자인: cyan-blue 테마 적용 완료
- 데스크탑 지원: 제거됨 (웹 전용)

**다음 단계**: TODO.md 참고

---

**Updated**: 2026-01-19
