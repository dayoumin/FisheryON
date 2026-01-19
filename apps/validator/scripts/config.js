/**
 * CoL 버전 체크 시스템 설정 파일
 * 환경별 설정과 하드코딩된 값들을 중앙집중식으로 관리
 */

// 환경 변수에서 설정 로드
const config = {
  // API 설정
  col: {
    apiUrl: process.env.COL_API_URL || 'https://api.catalogueoflife.org/dataset/3LR',
    timeout: parseInt(process.env.COL_API_TIMEOUT_MS || '10000'),
    retryAttempts: parseInt(process.env.COL_API_RETRY_ATTEMPTS || '3'),
    retryDelay: parseInt(process.env.COL_API_RETRY_DELAY_MS || '1000')
  },

  // 알림 설정
  notification: {
    apiUrl: process.env.NOTIFICATION_API_URL || (
      process.env.NODE_ENV === 'production'
        ? 'https://species-checker.vercel.app'
        : 'http://localhost:3000'
    ),
    discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL,
    timeout: parseInt(process.env.NOTIFICATION_TIMEOUT_MS || '5000')
  },

  // 파일 경로 설정
  files: {
    versionFile: process.env.COL_VERSION_FILE || 'col-version.json',
    sourceDataFile: process.env.COL_SOURCE_FILE || 'col-species-names.txt',
    indexFile: process.env.COL_INDEX_FILE || 'public/data/col-typo-index.json'
  },

  // 로깅 설정
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    enableStructuredLogs: process.env.ENABLE_STRUCTURED_LOGS === 'true'
  },

  // 성능 설정
  performance: {
    enableCache: process.env.ENABLE_CACHE !== 'false',
    cacheTimeoutMs: parseInt(process.env.CACHE_TIMEOUT_MS || '300000'), // 5분
    maxConcurrentRequests: parseInt(process.env.MAX_CONCURRENT_REQUESTS || '3')
  },

  // 보안 설정
  security: {
    maxTitleLength: parseInt(process.env.MAX_TITLE_LENGTH || '256'),
    maxMessageLength: parseInt(process.env.MAX_MESSAGE_LENGTH || '2000'),
    allowedFileUrlProtocols: (process.env.ALLOWED_PROTOCOLS || 'http:,https:').split(','),
    rateLimitPerMinute: parseInt(process.env.RATE_LIMIT_PER_MINUTE || '10')
  }
};

// 설정 검증 함수
function validateConfig() {
  const errors = [];

  // 필수 설정 검증
  if (!config.col.apiUrl) {
    errors.push('COL_API_URL is required');
  }

  if (config.col.timeout < 1000) {
    errors.push('COL_API_TIMEOUT_MS must be at least 1000ms');
  }

  if (config.col.retryAttempts < 1 || config.col.retryAttempts > 10) {
    errors.push('COL_API_RETRY_ATTEMPTS must be between 1 and 10');
  }

  // URL 형식 검증
  try {
    new URL(config.col.apiUrl);
  } catch {
    errors.push('COL_API_URL must be a valid URL');
  }

  try {
    new URL(config.notification.apiUrl);
  } catch {
    errors.push('NOTIFICATION_API_URL must be a valid URL');
  }

  if (config.notification.discordWebhookUrl) {
    try {
      const url = new URL(config.notification.discordWebhookUrl);
      if (!url.hostname.includes('discord.com')) {
        errors.push('DISCORD_WEBHOOK_URL must be a Discord webhook URL');
      }
    } catch {
      errors.push('DISCORD_WEBHOOK_URL must be a valid URL');
    }
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }
}

// 개발 모드 설정 오버라이드
if (process.env.NODE_ENV === 'development') {
  config.logging.level = 'debug';
  config.logging.enableStructuredLogs = true;
  config.performance.enableCache = false;
}

// 설정 내보내기
module.exports = {
  config,
  validateConfig
};

// 모듈 로드 시 설정 자동 검증
if (require.main !== module) {
  try {
    validateConfig();
  } catch (error) {
    console.error('❌ Configuration Error:', error.message);
    process.exit(1);
  }
}