# 🧬 NIFS 학명 검증 도우미

![LPSN Sync](https://github.com/dayoumin/species_checker/actions/workflows/lpsn-sync.yml/badge.svg)
![CI](https://github.com/dayoumin/species_checker/actions/workflows/ci.yml/badge.svg)

국립수산과학원(NIFS)에서 제공하는 학명 검증 도구

## 🌐 웹 버전
https://scientific-name-validator.vercel.app

## 📋 개요

이 프로젝트는 WoRMS(해양생물), LPSN(원핵생물), CoL(전체 생물)의 3개 주요 데이터베이스를 통해 정확한 학명 검증을 제공합니다.

### 주요 기능
- ✅ 실시간 학명 검증
- 📁 Excel/CSV 파일 업로드 (최대 1,000개)
- 🔍 3개 주요 데이터베이스 통합 검색
- 🇰🇷 국명/학명 상호 검색 (국립생물자원관 61,230종)
- 📊 결과 Excel 다운로드
- 🌐 웹 기반 (설치 불필요)

## 🚀 빠른 시작

### 개발 환경 설정
```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev

# 프로덕션 빌드
npm run build
```

### 환경 변수 설정
```env
# .env.local
NEXT_PUBLIC_SENTRY_DSN=your_sentry_dsn
SENTRY_AUTH_TOKEN=your_sentry_auth_token
```

## 📚 문서

### 사용자 가이드
- [사용자 가이드](docs/guides/USER_GUIDE.md)
- [기관 네트워크 관리자 가이드](docs/guides/기관_네트워크_관리자_가이드.md)
- [API 이용 및 차단방지 가이드](docs/guides/API_이용_및_차단방지_가이드.md)

### 개발자 문서
- [Claude AI 개발 가이드라인](CLAUDE.md)
- [데이터 관리 가이드](docs/DATA_MANAGEMENT.md)
- [CI/CD 가이드](docs/setup/CI_CD_GUIDE.md)
- [보안 정책](docs/legal/SECURITY.md)

### 디자인 시스템
- [디자인 시스템 가이드](docs/design/DESIGN_SYSTEM_GUIDE.md)
- [디자인 시스템 가이드라인](docs/design/DESIGN_SYSTEM_GUIDELINES.md)
- [UI/UX 개선 계획](docs/design/UI_UX_IMPROVEMENTS.md)

### 아키텍처 및 설계
- [검증 전략](docs/architecture/VALIDATION_STRATEGY.md)
- [Rate Limiting 설계](docs/architecture/RATE_LIMITING_DESIGN.md)
- [데스크톱 버전 설계](docs/DESKTOP_VERSION_DESIGN.md)

### 개발 계획
- [TODO 리스트](docs/development/TODO.md)
- [향후 개선 사항](docs/FUTURE_IMPROVEMENTS.md)
- [로드맵](docs/development/ROADMAP.md)

## 🏗️ 기술 스택

- **Frontend**: Next.js 15.2.4, React 19, TypeScript
- **Styling**: Tailwind CSS, shadcn/ui
- **API**: Next.js API Routes
- **배포**: Vercel
- **모니터링**: Sentry

## 🔒 보안

- HTTPS 전용
- Rate Limiting 적용
- CORS 정책 준수
- API 키 안전 관리

## 🤝 기여하기

버그 리포트, 기능 제안, 풀 리퀘스트를 환영합니다!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📞 문의

- **버그 신고**: [GitHub Issues](https://github.com/your-org/scientific-name-validator/issues)
- **기술 지원**: support@nifs.go.kr

## 📄 라이선스

이 프로젝트는 MIT 라이선스 하에 배포됩니다.

---

*NIFS 학명 검증 도우미 v2.0 - 국립수산과학원*  
*마지막 업데이트: 2025-01-28*