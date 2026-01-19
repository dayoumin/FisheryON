/**
 * 간단한 로깅 유틸리티
 *
 * 환경에 따라 로그 출력을 제어할 수 있습니다.
 * - development: 모든 로그 출력
 * - production: error만 출력
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LoggerOptions {
  prefix?: string;
  enabled?: boolean;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

function getMinLevel(): LogLevel {
  if (process.env.NODE_ENV === 'production') {
    return 'warn';
  }
  return 'debug';
}

function shouldLog(level: LogLevel): boolean {
  const minLevel = getMinLevel();
  return LOG_LEVELS[level] >= LOG_LEVELS[minLevel];
}

function formatMessage(prefix: string | undefined, message: string): string {
  return prefix ? `[${prefix}] ${message}` : message;
}

export function createLogger(options: LoggerOptions = {}) {
  const { prefix, enabled = true } = options;

  return {
    debug(message: string, ...args: unknown[]) {
      if (enabled && shouldLog('debug')) {
        console.debug(formatMessage(prefix, message), ...args);
      }
    },

    info(message: string, ...args: unknown[]) {
      if (enabled && shouldLog('info')) {
        console.info(formatMessage(prefix, message), ...args);
      }
    },

    warn(message: string, ...args: unknown[]) {
      if (enabled && shouldLog('warn')) {
        console.warn(formatMessage(prefix, message), ...args);
      }
    },

    error(message: string, ...args: unknown[]) {
      if (enabled && shouldLog('error')) {
        console.error(formatMessage(prefix, message), ...args);
      }
    },
  };
}

// 기본 로거 인스턴스
export const logger = createLogger();

// 모듈별 로거 생성 함수
export function getLogger(prefix: string): ReturnType<typeof createLogger> {
  return createLogger({ prefix });
}
