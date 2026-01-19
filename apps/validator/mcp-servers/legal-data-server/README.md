# 법률 데이터 MCP 서버

## 개요
이 MCP(Model Context Protocol) 서버는 한국의 법률 정보에서 생물 관련 데이터를 자동으로 가져와서 학명 검증 시스템과 연동합니다.

## 주요 기능

### 1. 법률 데이터 자동 수집
- **멸종위기야생생물**: 야생생물보호법 시행규칙 별표 1, 2
- **국외반출승인대상종**: 생물다양성보전법 시행규칙 별표 1
- **해양보호대상생물**: 해양생태계 보전 및 관리에 관한 법률 시행규칙 별표 1
- **천연기념물**: 문화재보호법 지정 동식물

### 2. 법률 개정사항 모니터링
- 법제처 API를 통한 최신 개정사항 확인
- 자동 데이터 업데이트 트리거

### 3. 데이터 표준화
- 학명 표준화 (IPNI, GBIF 기준)
- 국명 표준화 (국립생물자원관 기준)
- 분류 체계 통일

## 설치 및 설정

### 1. 의존성 설치
```bash
cd mcp-servers/legal-data-server
npm install
```

### 2. 환경 변수 설정
`.env` 파일 생성:
```env
# 법제처 API 설정 (필요한 경우)
LAW_API_KEY=your_api_key
LAW_API_BASE_URL=https://www.law.go.kr/DRF/lawService.do

# 로깅 설정
LOG_LEVEL=info
LOG_FILE_PATH=./logs/legal-server.log
```

### 3. 서버 실행
```bash
# 개발 모드
npm run dev

# 프로덕션 모드
npm start
```

## MCP 클라이언트 설정

### Claude Desktop 설정
`claude_desktop_config.json` 파일에 다음 내용 추가:
```json
{
  "mcpServers": {
    "legal-data-server": {
      "command": "node",
      "args": ["mcp-servers/legal-data-server/index.js"],
      "cwd": "/path/to/your/project"
    }
  }
}
```

## 사용 가능한 도구

### 1. get_endangered_species
멸종위기야생생물 목록을 가져옵니다.

**매개변수:**
- `grade` (선택): 멸종위기등급 ('1급', '2급', '전체') - 기본값: '전체'

**예시:**
```javascript
const result = await callTool('get_endangered_species', { grade: '1급' });
```

### 2. get_export_restricted_species
국외반출승인대상생물자원 목록을 가져옵니다.

**매개변수:**
- `category` (선택): 생물자원 분류 ('동물', '식물', '미생물', '전체') - 기본값: '전체'

### 3. get_marine_protected_species
해양보호대상생물 목록을 가져옵니다.

**매개변수:**
- `type` (선택): 해양보호대상생물 유형 ('해양보호대상생물', '해양보호구역서식종', '전체') - 기본값: '전체'

### 4. get_natural_monuments
천연기념물 지정 동식물 목록을 가져옵니다.

**매개변수:**
- `category` (선택): 천연기념물 분류 ('동물', '식물', '지질광물', '전체') - 기본값: '전체'

### 5. check_law_updates
생물 관련 법률의 최신 개정사항을 확인합니다.

**매개변수:**
- `lawName` (선택): 법률 이름 - 기본값: '전체'
- `days` (선택): 확인할 기간 (일) - 기본값: 30

### 6. parse_legal_document
특정 법률 문서에서 종 목록을 파싱합니다.

**매개변수:**
- `lawId` (필수): 법률 ID
- `clauseId` (필수): 조항 ID

## 데이터 소스

### 1. 법제처 API
- **기본 URL**: https://www.law.go.kr/DRF/lawService.do
- **인코딩**: EUC-KR → UTF-8 변환 필요
- **응답 형식**: XML

### 2. 문화재청
- **천연기념물 목록**: https://www.cha.go.kr/cop/bbs/SelectBoardArticle.do
- **웹 스크래핑**: HTML 파싱

### 3. 환경부
- **멸종위기종 고시**: 환경부 홈페이지
- **생물다양성정보**: 국가생물종지식정보시스템

## 자동 업데이트 시스템

### 1. 정기적 업데이트
```bash
# 자동 업데이트 스크립트 실행
node scripts/nibr/autoUpdateLegalStatus.js
```

### 2. 크론 작업 설정
```bash
# 매일 오전 2시에 자동 업데이트
0 2 * * * cd /path/to/project && node scripts/nibr/autoUpdateLegalStatus.js
```

### 3. 웹훅 설정 (선택)
법률 개정사항 발생 시 자동 알림:
- 법제처 RSS 피드 구독
- 각 부처 고시사항 모니터링

## 데이터 처리 흐름

```mermaid
graph TD
    A[법률 개정사항 확인] --> B{개정사항 있음?}
    B -->|예| C[해당 법률 데이터 재수집]
    B -->|아니오| D[정기적 전체 업데이트]
    C --> E[MCP 서버 호출]
    D --> E
    E --> F[데이터 파싱 및 표준화]
    F --> G[데이터베이스 업데이트]
    G --> H[업데이트 로그 기록]
    H --> I[통계 보고서 생성]
```

## 에러 처리

### 1. API 호출 실패
- 재시도 로직 (최대 3회)
- 백오프 전략 (1초, 5초, 15초)
- 폴백 데이터 사용

### 2. 데이터 파싱 오류
- 로그 기록 및 알림
- 부분 데이터 처리
- 수동 검토 필요 표시

### 3. 데이터베이스 연결 오류
- 재시도 로직
- 롤백 메커니즘
- 백업 데이터 사용

## 성능 최적화

### 1. 캐싱
- API 응답 캐싱 (24시간)
- 파싱 결과 캐싱
- 데이터베이스 쿼리 캐싱

### 2. 배치 처리
- 대량 데이터 배치 업데이트
- 병렬 처리
- 메모리 관리

### 3. 모니터링
- API 호출 모니터링
- 성능 메트릭 수집
- 알림 시스템

## 보안 고려사항

### 1. API 키 관리
- 환경 변수에 저장
- 주기적 키 갱신
- 접근 제한

### 2. 데이터 검증
- 입력 데이터 검증
- XSS 방지
- SQL 인젝션 방지

### 3. 접근 제어
- IP 화이트리스트
- rate limiting
- 인증 토큰

## 트러블슈팅

### 1. 서버 시작 실패
```bash
# 포트 충돌 확인
lsof -i :3000

# 의존성 재설치
npm install --force
```

### 2. API 호출 실패
```bash
# 네트워크 연결 확인
curl -I https://www.law.go.kr

# 인코딩 문제 확인
iconv -f EUC-KR -t UTF-8 input.xml
```

### 3. 데이터 파싱 오류
```bash
# XML 유효성 검사
xmllint --valid input.xml

# 디버깅 모드 실행
DEBUG=* npm run dev
```

## 기여 가이드

1. 이슈 생성 및 상세 설명
2. 브랜치 생성 및 개발
3. 테스트 코드 작성
4. 풀 리퀘스트 제출

## 라이선스

MIT License

## 연락처

- 이메일: team@scientific-name-validator.com
- 깃허브: https://github.com/scientific-name-validator
- 문서: https://docs.scientific-name-validator.com