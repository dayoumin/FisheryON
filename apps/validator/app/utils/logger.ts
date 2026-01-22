/**
 * 환경별 로그 레벨 제어
 *
 * 개발 환경: 모든 로그 출력
 * 프로덕션: error만 출력
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const getMinLogLevel = (): number => {
  if (process.env.NODE_ENV === 'production') {
    return LOG_LEVELS.error;
  }
  return LOG_LEVELS.debug;
};

const shouldLog = (level: LogLevel): boolean => {
  return LOG_LEVELS[level] >= getMinLogLevel();
};

export const logger = {
  debug: (message: string, ...args: unknown[]) => {
    if (shouldLog('debug')) {
      console.debug(`[DEBUG] ${message}`, ...args);
    }
  },

  info: (message: string, ...args: unknown[]) => {
    if (shouldLog('info')) {
      console.info(`[INFO] ${message}`, ...args);
    }
  },

  warn: (message: string, ...args: unknown[]) => {
    if (shouldLog('warn')) {
      console.warn(`[WARN] ${message}`, ...args);
    }
  },

  error: (message: string, ...args: unknown[]) => {
    if (shouldLog('error')) {
      console.error(`[ERROR] ${message}`, ...args);
    }
  },
};

export default logger;
