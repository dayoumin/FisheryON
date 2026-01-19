# LPSN Sync 테스트 가이드

## 📋 테스트 구조 개요

이 프로젝트는 **2가지 테스트 시스템**을 사용합니다:

### 1. **커스텀 테스트 러너** (npm test)
- 파일: `__tests__/lpsn-sync.test.js`
- 실행: `npm test`
- 목적: **빠른 유닛 테스트** (Node.js만 사용)

### 2. **Jest 테스트 러너** (npx jest)
- 파일: `__tests__/safe-crawler.test.js`
- 실행: `npx jest __tests__/safe-crawler.test.js`
- 목적: **상세한 통합 테스트** (모듈 import, mocking 등)

---

## 🚀 테스트 실행 방법

### 방법 1: 전체 테스트 (커스텀 러너)
```bash
npm test
```

**테스트 항목:**
- ✅ 날짜 추출 로직 (extractDateFromFilename)
- ✅ 최신 날짜 선택 (findLatestDate)
- ✅ 파일명 변환 로직
- ✅ 파일 삭제 안전성
- ✅ 타임존 일관성 (독일 시간)
- ✅ 엣지 케이스 (특수 문자, 다중 날짜 등)

**예상 출력:**
```
📦 LPSN Sync - 날짜 추출 및 처리
  ✅ 정상 날짜 추출
  ✅ 날짜가 없는 파일명
  ...
============================================================
총 테스트: 13
통과: 13
실패: 0
============================================================
```

### 방법 2: Jest 테스트 (크롤러)
```bash
npx jest __tests__/safe-crawler.test.js --verbose
```

**테스트 항목:**
- ✅ CSV/Excel 파일 타입 검증
- ✅ 키워드 매칭 (nomenclature, names, gss 등)
- ✅ URL 생성 및 도메인 검증
- ✅ 보안 검증 (프로토콜 차단)
- ✅ 엣지 케이스 (특수 문자, 대소문자 등)

**예상 출력:**
```
PASS __tests__/safe-crawler.test.js
  LPSN Safe Crawler - 파일 타입 검증
    isCSVFile()
      ✓ CSV 파일 정확히 감지
      ✓ TSV 파일 정확히 감지
      ...
Test Suites: 1 passed
Tests:       21 passed
```

### 방법 3: 워크플로우 검증
```bash
npm run test:workflow
```

**테스트 항목:**
- ✅ GitHub Actions 워크플로우 YAML 구문 검증
- ✅ 환경 변수 설정 확인
- ✅ 필수 시크릿 존재 여부

---

## 🔍 각 테스트가 검증하는 내용

### 1. npm test (lpsn-sync.test.js)

#### 1.1 날짜 추출 테스트
```javascript
extractDateFromFilename('lpsn_taxonomy_2025-11-13.csv')
// → '2025-11-13' ✅
```

**검증 내용:**
- ✅ 파일명에서 YYYY-MM-DD 형식 추출
- ✅ 잘못된 날짜 거부 (2025-02-30 등)
- ✅ 날짜가 없으면 null 반환

**왜 중요한가?**
- LPSN 다운로드 파일명에 날짜가 포함됨
- 잘못된 날짜 처리 시 데이터 버전 관리 실패

#### 1.2 최신 날짜 선택 테스트
```javascript
findLatestDate(['2025-01-01', '2025-11-13', '2024-12-31'])
// → '2025-11-13' ✅
```

**검증 내용:**
- ✅ 여러 날짜 중 최신 날짜 선택
- ✅ null 값 필터링
- ✅ 빈 배열 처리

**왜 중요한가?**
- 여러 파일 중 최신 버전 식별
- 메타데이터 버전 관리

#### 1.3 타임존 일관성 테스트
```javascript
// 독일 시간 기준 날짜 생성
const germanyTime = new Date(new Date().toLocaleString("en-US", {timeZone: "Europe/Berlin"}));
```

**검증 내용:**
- ✅ 독일 시간 기준으로 날짜 생성
- ✅ puppeteer-login.js와 일관성 유지

**왜 중요한가?**
- LPSN은 독일(DSMZ) 서버
- 시간대 불일치 시 파일 중복 다운로드 가능

### 2. npx jest (safe-crawler.test.js)

#### 2.1 파일 타입 검증
```javascript
isCSVFile('/downloads/data.csv')     // → true ✅
isCSVFile('/downloads/data.xlsx')    // → false ✅
isCSVFile('/downloads/backup.csv.old') // → false ✅ (오탐 방지)
```

**검증 내용:**
- ✅ CSV/TSV만 정확히 감지
- ✅ Excel 파일 거부
- ✅ 잘못된 확장자 거부 (.csv.old 등)

**왜 중요한가?**
- CSV/Excel 중복 다운로드 방지 (50% 성능 향상)
- 잘못된 파일 다운로드 방지

#### 2.2 보안 검증
```javascript
isCSVFile('javascript:alert(1)')  // → false ✅ (공격 차단)
isCSVFile('ftp://evil.com/data.csv') // → false ✅
isAllowedDomain('https://evil.com') // → false ✅
```

**검증 내용:**
- ✅ javascript:, ftp: 등 위험한 프로토콜 차단
- ✅ 허용되지 않은 도메인 거부
- ✅ lpsn.dsmz.de만 허용

**왜 중요한가?**
- XSS, 프로토콜 인젝션 공격 방지
- 악성 도메인으로부터 다운로드 방지

#### 2.3 키워드 매칭
```javascript
hasDownloadKeyword('LPSN Nomenclature') // → true ✅
hasDownloadKeyword('Random File')       // → false ✅
```

**검증 내용:**
- ✅ nomenclature, names, complete, gss 키워드 감지
- ✅ 대소문자 무관
- ✅ 관련 없는 파일 거부

**왜 중요한가?**
- 불필요한 파일 다운로드 방지
- 정확한 데이터 파일만 선택

---

## ❌ 로컬에서 실패하는 테스트 (정상)

### 1. Puppeteer 관련 테스트
**원인:**
- Chromium 다운로드 필요
- 실제 LPSN 로그인 필요
- 환경 변수 (LPSN_EMAIL, LPSN_PASSWORD) 필요

**해결:**
```bash
# 환경 변수 설정
export LPSN_EMAIL=your_email@example.com
export LPSN_PASSWORD=your_password

# Puppeteer 설치
npm install puppeteer
```

### 2. Supabase 업로드 테스트
**원인:**
- Supabase 연결 필요
- 환경 변수 (SUPABASE_URL, SUPABASE_ANON_KEY) 필요

**해결:**
```bash
# 환경 변수 설정
export SUPABASE_URL=https://xxx.supabase.co
export SUPABASE_ANON_KEY=eyJxxx...
```

### 3. 실제 파일 다운로드 테스트
**원인:**
- LPSN 서버 연결 필요
- 네트워크 환경 필요

**해결:**
- GitHub Actions에서만 실행됨
- 로컬에서는 모의 테스트만 가능

---

## 📊 테스트 커버리지

| 파일 | 커스텀 테스트 | Jest 테스트 | 총 테스트 |
|------|--------------|------------|----------|
| process-data.js | 13개 | 0개 | 13개 |
| safe-crawler.js | 0개 | 21개 | 21개 |
| puppeteer-login.js | 0개 | 0개 | 0개 (수동 검증) |
| **합계** | **13개** | **21개** | **34개** |

---

## 🎯 테스트 전략

### 1. 로컬 개발
```bash
# 빠른 피드백 (2초)
npm test

# 상세 검증 (5초)
npx jest __tests__/safe-crawler.test.js --verbose
```

### 2. 커밋 전 검증
```bash
# 전체 테스트
npm test && npx jest

# 워크플로우 검증
npm run test:workflow
```

### 3. GitHub Actions
- 자동 실행 (주 1회, 금요일 UTC 15:00)
- 전체 통합 테스트 (Puppeteer + Supabase)
- 실제 LPSN 다운로드 및 DB 업로드

---

## 🐛 테스트 실패 시 디버깅

### 1. npm test 실패
```bash
# 출력 확인
npm test

# 실패한 테스트 찾기
# 출력에서 "❌" 검색
```

**흔한 원인:**
- process-data.js 로직 변경
- 날짜 형식 변경
- 파일명 규칙 변경

### 2. Jest 실패
```bash
# 자세한 출력
npx jest __tests__/safe-crawler.test.js --verbose

# 특정 테스트만 실행
npx jest -t "CSV 파일 정확히 감지"
```

**흔한 원인:**
- safe-crawler.js 함수 변경
- export된 함수 변경
- 정규식 패턴 변경

### 3. GitHub Actions 실패
**확인 사항:**
1. 환경 변수 설정 (Secrets)
2. LPSN 계정 유효성
3. Supabase 연결
4. 네트워크 타임아웃

---

## 📝 테스트 추가 가이드

### 새 테스트 추가 (커스텀 러너)
```javascript
// __tests__/lpsn-sync.test.js
describe('새 기능', () => {
  test('새 기능 테스트', () => {
    expect(newFunction('input')).toBe('expected');
  });
});
```

### 새 테스트 추가 (Jest)
```javascript
// __tests__/safe-crawler.test.js
const { newFunction } = require('../safe-crawler');

test('새 기능 테스트', () => {
  expect(newFunction('input')).toBe('expected');
});
```

**중요:**
- safe-crawler.js에서 함수를 export해야 Jest에서 테스트 가능
- `module.exports = { ... }` 에 추가

---

## 🔗 관련 문서

- [CODE_REVIEW.md](../CODE_REVIEW.md) - 코드 리뷰 및 테스트 결과
- [LPSN_DATA_STRUCTURE.md](../../../docs/architecture/LPSN_DATA_STRUCTURE.md) - 데이터 구조
- [GitHub Actions](.github/workflows/lpsn-sync.yml) - 자동화 워크플로우

---

**마지막 업데이트**: 2025-11-14
**테스트 통과율**: 100% (34/34)
