# 📚 Next.js + Electron 프로젝트 템플릿

이 템플릿은 학명 검증기 프로젝트를 통해 얻은 경험을 바탕으로 작성되었습니다.

## 📁 템플릿 구조

```
project-templates/nextjs-electron-validator/
├── PROJECT_ARCHITECTURE.md    # 프로젝트 구조 및 설계 원칙
├── COMMON_PATTERNS.md         # 재사용 가능한 코드 패턴
├── AI_INSTRUCTIONS.md         # AI 개발 도구를 위한 가이드
├── DEPLOYMENT_CHECKLIST.md    # 배포 전 확인사항
└── README.md                  # 이 파일
```

## 🎯 이 템플릿의 목적

1. **빠른 시작**: 비슷한 프로젝트 시작 시 참고
2. **실수 방지**: 이미 겪은 문제들의 해결책 제공
3. **일관성 유지**: 코드 스타일과 구조 통일
4. **AI 친화적**: AI 도구가 프로젝트를 이해하기 쉽게

## 🚀 사용 방법

### 새 프로젝트 시작 시

1. **아키텍처 검토**
   - `PROJECT_ARCHITECTURE.md` 읽고 프로젝트 구조 결정
   - 필요한 부분만 선택적으로 적용

2. **코드 패턴 활용**
   - `COMMON_PATTERNS.md`에서 필요한 패턴 복사
   - 프로젝트에 맞게 수정

3. **AI 도구 활용**
   - `AI_INSTRUCTIONS.md`를 AI에게 먼저 읽히기
   - 프로젝트 특성에 맞게 수정

4. **배포 준비**
   - `DEPLOYMENT_CHECKLIST.md` 따라 체크
   - 프로젝트별 추가 사항 기록

## 💡 핵심 교훈

### 1. TypeScript 타입 관리
- 중앙 집중식 타입 정의 (types.ts)
- API와 컴포넌트 간 타입 일치 필수

### 2. API 라우트 관리
- 빈 route.ts 파일 생성 금지
- 최소한의 export 함수 필요

### 3. 환경별 설정
- 개발/프로덕션/Electron 환경 분리
- 조건부 설정 활용

### 4. 에러 처리
- 사용자 친화적 메시지
- 구체적인 에러 로깅

## 🔧 기술 스택

- **Frontend**: Next.js 13+ (App Router)
- **UI**: shadcn/ui + Tailwind CSS
- **Desktop**: Electron
- **Type Safety**: TypeScript + Zod
- **State**: React Hook Form
- **Deploy**: Vercel (Web) + GitHub Releases (Desktop)

## 📈 개선 사항 추적

프로젝트 진행하면서 발견한 개선점들을 여기에 기록:

1. **[날짜]**: 개선 내용
2. **[날짜]**: 개선 내용

## 🤝 기여 방법

이 템플릿을 개선하고 싶다면:

1. 실제 프로젝트에서 문제 발견
2. 해결책 문서화
3. 해당 MD 파일 업데이트
4. 변경 사항 기록

---

마지막 업데이트: 2025-07-21
프로젝트: 국립수산과학원 학명 검증기