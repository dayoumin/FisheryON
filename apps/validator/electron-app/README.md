# 학명 검증기 데스크톱 버전

## 설치 방법

1. 이 폴더를 프로젝트 밖으로 이동:
   ```
   D:\Projects\scientific-name-validator\electron-app 
   → D:\Projects\scientific-name-validator-desktop
   ```

2. 의존성 설치:
   ```bash
   cd D:\Projects\scientific-name-validator-desktop
   npm install
   ```

3. 실행:
   ```bash
   npm start
   ```

## 빌드

```bash
# Windows
npm run build-win

# macOS  
npm run build-mac
```

## 주의사항

- 인터넷 연결 필요 (웹사이트 로드)
- Windows: `dist\` 폴더에 설치 파일 생성
- macOS: `dist\` 폴더에 .dmg 파일 생성