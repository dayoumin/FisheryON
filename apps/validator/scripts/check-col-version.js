/**
 * CoL API 메타데이터 체크를 통한 버전 변경 감지 스크립트
 * 실시간으로 CoL 데이터 업데이트를 감지하고 Discord 알림 전송
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

// 설정 파일 로드
const { config, validateConfig } = require('./config');

// Node.js 호환성을 위한 fetch 폴리필
let fetch;
if (typeof globalThis.fetch === 'undefined') {
  try {
    // Node.js 18+ 또는 node-fetch 사용
    fetch = require('node-fetch');
  } catch (err) {
    console.error('❌ fetch 지원 불가: Node.js 18+ 또는 node-fetch 패키지 필요');
    process.exit(1);
  }
} else {
  fetch = globalThis.fetch;
}

// 구조화된 로깅 시스템
class Logger {
  static log(level, message, metadata = {}) {
    const timestamp = new Date().toISOString();

    if (config.logging.enableStructuredLogs) {
      console.log(JSON.stringify({
        timestamp,
        level,
        component: 'col-version-checker',
        message,
        ...metadata
      }));
    } else {
      const emoji = {
        debug: '🔍',
        info: '📋',
        warn: '⚠️',
        error: '❌'
      }[level] || '📋';

      console.log(`${emoji} ${message}`);
    }
  }

  static debug(message, metadata) { this.log('debug', message, metadata); }
  static info(message, metadata) { this.log('info', message, metadata); }
  static warn(message, metadata) { this.log('warn', message, metadata); }
  static error(message, metadata) { this.log('error', message, metadata); }
}

Logger.info('CoL 버전 체크 시작');

// 설정에서 파일 경로 가져오기
const versionFile = path.join(__dirname, '..', config.files.versionFile);

// 지수 백오프 재시도 로직
async function fetchWithRetry(url, options = {}, maxRetries = config.col.retryAttempts) {
  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      Logger.debug(`API 요청 시도 ${attempt}/${maxRetries}`, { url, attempt });

      // 타임아웃 설정
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), config.col.timeout);

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Species-Checker/1.0',
          'Accept': 'application/json'
        },
        ...options
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      Logger.debug('API 요청 성공', { url, attempt, status: response.status });
      return response;

    } catch (error) {
      lastError = error;

      Logger.warn(`API 요청 실패 (시도 ${attempt}/${maxRetries})`, {
        url,
        attempt,
        error: error.message,
        isTimeout: error.name === 'AbortError'
      });

      // 마지막 시도가 아니면 재시도
      if (attempt < maxRetries) {
        const delay = config.col.retryDelay * Math.pow(2, attempt - 1); // 지수 백오프
        Logger.debug(`${delay}ms 후 재시도`, { attempt, delay });
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

// CoL API에서 최신 메타데이터 가져오기
async function fetchColMetadata() {
  try {
    Logger.info('CoL API 메타데이터 요청 중', { url: config.col.apiUrl });

    const response = await fetchWithRetry(config.col.apiUrl);
    const metadata = await response.json();

    // 필수 필드 검증
    if (!metadata.modified || !metadata.version) {
      throw new Error('CoL API 응답에 필수 필드가 누락됨');
    }

    Logger.info('CoL API 응답 성공', {
      version: metadata.version,
      modified: metadata.modified,
      alias: metadata.alias
    });

    return {
      modified: metadata.modified,
      version: metadata.version,
      alias: metadata.alias || 'Unknown',
      title: metadata.title || 'Catalogue of Life',
      issued: metadata.issued,
      description: metadata.description
    };
  } catch (error) {
    if (error.name === 'AbortError') {
      Logger.error('CoL API 요청 타임아웃', { timeout: config.col.timeout });
    } else {
      Logger.error('CoL API 요청 실패', { error: error.message });
    }
    throw error;
  }
}

// 로컬 저장된 버전 정보 읽기 (비동기)
async function getStoredVersion() {
  try {
    if (fsSync.existsSync(versionFile)) {
      Logger.debug('버전 파일 읽기 중', { file: versionFile });
      const data = await fs.readFile(versionFile, 'utf8');
      const parsed = JSON.parse(data);

      Logger.info('저장된 버전 정보 로드', {
        version: parsed.version,
        modified: parsed.modified,
        lastChecked: parsed.lastChecked
      });

      return parsed;
    } else {
      Logger.info('저장된 버전 정보 없음 (첫 실행)');
      return null;
    }
  } catch (error) {
    Logger.error('저장된 버전 정보 읽기 실패', { error: error.message });
    return null;
  }
}

// 새 버전 정보 저장 (비동기)
async function saveVersion(metadata) {
  try {
    const versionData = {
      ...metadata,
      lastChecked: new Date().toISOString(),
      checkedBy: 'check-col-version.js'
    };

    Logger.debug('버전 정보 저장 중', { file: versionFile, version: metadata.version });
    await fs.writeFile(versionFile, JSON.stringify(versionData, null, 2));

    Logger.info('새 버전 정보 저장 완료', { version: metadata.version });
  } catch (error) {
    Logger.error('버전 정보 저장 실패', { error: error.message });
    throw error;
  }
}

// Discord 알림 전송 (재시도 로직 포함)
async function sendUpdateNotification(oldVersion, newVersion) {
  try {
    Logger.info('Discord 업데이트 알림 전송 중');

    const notificationData = {
      type: 'col_version_update',
      title: 'CoL 데이터베이스 업데이트 감지',
      message: `Catalogue of Life 데이터가 업데이트되었습니다.`,
      metadata: {
        oldVersion: oldVersion?.version || 'Unknown',
        newVersion: newVersion.version,
        oldModified: oldVersion?.modified || 'Unknown',
        newModified: newVersion.modified,
        alias: newVersion.alias,
        description: newVersion.description
      }
    };

    const notificationUrl = `${config.notification.apiUrl}/api/admin/notify`;

    const response = await fetchWithRetry(notificationUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(notificationData)
    }, 2); // Discord 알림은 2회만 재시도

    if (response.ok) {
      Logger.info('Discord 알림 전송 완료');
    } else {
      throw new Error(`서버 응답 오류: ${response.status}`);
    }
  } catch (error) {
    Logger.warn('Discord 알림 전송 실패', { error: error.message });
    // Discord 알림 실패는 전체 프로세스를 중단시키지 않음
  }
}

// 인덱스 재생성 트리거
async function triggerIndexUpdate() {
  try {
    console.log('🔄 CoL 인덱스 재생성 트리거...');

    // generate-col-typo-index.js 실행
    const { spawn } = require('child_process');

    return new Promise((resolve, reject) => {
      const process = spawn('node', [path.join(__dirname, 'generate-col-typo-index.js')], {
        stdio: 'inherit'
      });

      process.on('close', (code) => {
        if (code === 0) {
          console.log('✅ 인덱스 재생성 완료');
          resolve();
        } else {
          console.error(`❌ 인덱스 재생성 실패 (코드: ${code})`);
          reject(new Error(`Index generation failed with code ${code}`));
        }
      });
    });
  } catch (error) {
    console.error('❌ 인덱스 재생성 실패:', error.message);
    throw error;
  }
}

// 메인 로직
async function main() {
  try {
    // 1. 현재 CoL 메타데이터 가져오기
    const currentMetadata = await fetchColMetadata();
    console.log(`🔍 현재 CoL 버전: ${currentMetadata.version} (${currentMetadata.modified})`);

    // 2. 저장된 버전과 비교
    const storedVersion = await getStoredVersion();

    if (!storedVersion) {
      // 첫 실행 - 현재 버전 저장 (알림 없음)
      Logger.info('첫 실행: 현재 버전 정보 저장');
      await saveVersion(currentMetadata);
      Logger.info('초기 설정 완료 (알림 전송하지 않음)');
      return;
    }

    // 3. 버전 변경 확인
    const currentModified = new Date(currentMetadata.modified);
    const storedModified = new Date(storedVersion.modified);

    if (currentModified > storedModified) {
      console.log('🎉 CoL 데이터 업데이트 감지!');
      console.log(`   이전: ${storedVersion.version} (${storedVersion.modified})`);
      console.log(`   현재: ${currentMetadata.version} (${currentMetadata.modified})`);

      // 4. Discord 알림 전송
      await sendUpdateNotification(storedVersion, currentMetadata);

      // 5. 새 버전 정보 저장
      await saveVersion(currentMetadata);

      // 6. 인덱스 재생성 (선택사항)
      const shouldUpdateIndex = process.argv.includes('--update-index');
      if (shouldUpdateIndex) {
        await triggerIndexUpdate();
      } else {
        console.log('💡 인덱스 재생성을 원하면 --update-index 플래그 사용');
      }

      console.log('✅ 업데이트 처리 완료');
    } else {
      console.log('📋 변경사항 없음 - 최신 버전 유지 중');

      // 체크 시간만 업데이트
      const updatedVersion = { ...storedVersion, lastChecked: new Date().toISOString() };
      await saveVersion(updatedVersion);
    }

  } catch (error) {
    Logger.error('버전 체크 중 치명적 오류 발생', {
      error: error.message,
      stack: error.stack,
      type: error.constructor.name
    });

    // 에러 분류 및 복구 시도
    const errorContext = {
      isNetworkError: error.message.includes('fetch') || error.name === 'AbortError',
      isFileSystemError: error.message.includes('ENOENT') || error.message.includes('permission'),
      isParseError: error.message.includes('JSON') || error.message.includes('parse'),
      timestamp: new Date().toISOString(),
      version: process.version,
      platform: process.platform
    };

    // 복구 가능한 오류인지 확인
    const isRecoverable = errorContext.isNetworkError && !errorContext.isFileSystemError;

    // 오류 알림 전송 (재시도 로직 포함)
    try {
      const errorNotification = {
        type: 'system_error',
        title: 'CoL 버전 체크 시스템 오류',
        message: `CoL 버전 체크 중 오류가 발생했습니다: ${error.message}`,
        metadata: {
          errorType: error.constructor.name,
          isRecoverable: isRecoverable,
          errorContext: JSON.stringify(errorContext),
          nextRetryRecommendation: isRecoverable ? '5분 후 재시도 권장' : '수동 확인 필요'
        }
      };

      const notificationUrl = `${config.notification.apiUrl}/api/admin/notify`;
      await fetchWithRetry(notificationUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(errorNotification)
      }, 1); // 에러 알림은 1회만 시도

      Logger.info('에러 알림 전송 완료');
    } catch (notifyError) {
      Logger.error('에러 알림 전송 실패', { notifyError: notifyError.message });
    }

    // 복구 가능한 오류면 정상 종료, 아니면 오류 종료
    process.exit(isRecoverable ? 0 : 1);
  }
}

// 스크립트 실행
main();