#!/usr/bin/env node

/**
 * 프로덕션 로그 정리 스크립트
 * - 개발용 console.log를 환경별로 구분
 * - 에러 로그는 Sentry 연동으로 교체
 */

const fs = require('fs');
const path = require('path');
const glob = require('glob');

const projectRoot = path.join(__dirname, '..');
const appDir = path.join(projectRoot, 'app');

// console.log 패턴들
const patterns = {
  // 개발용 로그 (환경 구분 추가)
  debugLog: /console\.log\(/g,

  // 에러 로그 (Sentry 추가)
  errorLog: /console\.error\(/g,

  // 기타 로그
  warnLog: /console\.warn\(/g,
  infoLog: /console\.info\(/g,
};

// 제외할 파일들 (테스트, 스크립트 등)
const excludePatterns = [
  '**/test/**',
  '**/tests/**',
  '**/scripts/**',
  '**/*.test.*',
  '**/*.spec.*',
  '**/electron-main.js',
  '**/test-*.js'
];

function shouldExcludeFile(filePath) {
  return excludePatterns.some(pattern => {
    const globPattern = path.join(projectRoot, pattern);
    return glob.minimatch(filePath, globPattern);
  });
}

function processFile(filePath) {
  if (shouldExcludeFile(filePath)) {
    return false;
  }

  const content = fs.readFileSync(filePath, 'utf8');
  let modified = false;
  let newContent = content;

  // 1. 개발용 console.log를 환경 구분으로 변경
  const debugMatches = content.match(/console\.log\([^)]+\);?\s*$/gm);
  if (debugMatches) {
    debugMatches.forEach(match => {
      const indentation = match.match(/^(\s*)/)[1];
      const replacement = `${indentation}if (process.env.NODE_ENV === 'development') {\n${indentation}  ${match.trim()}\n${indentation}}`;

      // 이미 환경 조건이 있는지 확인
      const beforeMatch = content.substring(0, content.indexOf(match));
      if (!beforeMatch.includes("process.env.NODE_ENV === 'development'")) {
        newContent = newContent.replace(match, replacement);
        modified = true;
      }
    });
  }

  // 2. console.error에 Sentry 추가 (API 파일만)
  if (filePath.includes('/api/') && content.includes('console.error(')) {
    const errorMatches = content.match(/console\.error\([^)]+\);?\s*$/gm);
    if (errorMatches) {
      // captureApiError import 확인
      if (!content.includes('captureApiError')) {
        const importLine = 'import { captureApiError } from "@/app/api/sentry-utils"';
        if (!content.includes(importLine)) {
          newContent = newContent.replace(
            /^import .+$/m,
            (match) => `${match}\n${importLine}`
          );
          modified = true;
        }
      }

      errorMatches.forEach(match => {
        const nextLine = `\n    captureApiError(error, '${path.basename(filePath, '.ts')}');`;
        if (!content.includes(nextLine.trim())) {
          newContent = newContent.replace(match, match + nextLine);
          modified = true;
        }
      });
    }
  }

  if (modified) {
    fs.writeFileSync(filePath, newContent, 'utf8');
    console.log(`✅ Updated: ${path.relative(projectRoot, filePath)}`);
    return true;
  }

  return false;
}

function main() {
  console.log('🧹 프로덕션 로그 정리 시작...\n');

  // TypeScript 파일들 찾기
  const tsFiles = glob.sync('**/*.{ts,tsx}', {
    cwd: appDir,
    absolute: true,
    ignore: ['**/*.d.ts']
  });

  let processedCount = 0;

  tsFiles.forEach(filePath => {
    if (processFile(filePath)) {
      processedCount++;
    }
  });

  console.log(`\n🎉 완료: ${processedCount}개 파일 처리됨`);
  console.log('\n📋 추가 확인사항:');
  console.log('1. 수동으로 확인이 필요한 복잡한 로그들');
  console.log('2. 비즈니스 로직에 필요한 로그들');
  console.log('3. 에러 처리 로직 검토');
}

if (require.main === module) {
  main();
}

module.exports = { processFile };