/**
 * 최초기록 검색 유틸리티
 */

// 429 에러 처리 및 재시도 로직
interface RetryOptions {
  maxRetries?: number;
  initialDelay?: number;
  maxDelay?: number;
  onRetry?: (attempt: number, delay: number) => void;
}

export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retryOptions: RetryOptions = {}
): Promise<Response> {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 60000,
    onRetry
  } = retryOptions;

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);

      // 429 Too Many Requests 처리
      if (response.status === 429) {
        if (attempt === maxRetries) {
          throw new Error('요청이 너무 많습니다. 잠시 후 다시 시도해주세요.');
        }

        const retryAfter = response.headers.get('Retry-After');
        let delay: number;

        if (retryAfter) {
          delay = isNaN(Number(retryAfter))
            ? new Date(retryAfter).getTime() - Date.now()
            : Number(retryAfter) * 1000;
        } else {
          delay = Math.min(initialDelay * Math.pow(2, attempt - 1), maxDelay);
        }

        onRetry?.(attempt, delay);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      // 5xx 서버 에러도 재시도
      if (response.status >= 500 && attempt < maxRetries) {
        const delay = Math.min(initialDelay * Math.pow(2, attempt - 1), maxDelay);
        onRetry?.(attempt, delay);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      return response;
    } catch (error) {
      lastError = error as Error;

      if (attempt < maxRetries) {
        const delay = Math.min(initialDelay * Math.pow(2, attempt - 1), maxDelay);
        onRetry?.(attempt, delay);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
    }
  }

  throw lastError || new Error('요청에 실패했습니다');
}

export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 학명 입력 검증
export interface ValidationResult {
  isValid: boolean;
  sanitized: string;
  warnings: string[];
}

export class InputValidator {
  static validateScientificName(name: string): ValidationResult {
    const warnings: string[] = [];
    let sanitized = name.trim();

    if (!sanitized || sanitized.length < 2) {
      return { isValid: false, sanitized, warnings: ['학명이 너무 짧습니다'] };
    }

    // 특수문자 제거
    const allowedSpecialChars = /[^a-zA-Z\s\-.'()×]/g;
    if (allowedSpecialChars.test(sanitized)) {
      warnings.push('특수문자가 제거되었습니다');
      sanitized = sanitized.replace(allowedSpecialChars, '');
    }

    sanitized = sanitized.replace(/\s+/g, ' ');

    const parts = sanitized.split(' ');

    // 속명만 입력한 경우
    if (parts.length === 1) {
      const originalGenus = parts[0];
      parts[0] = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).toLowerCase();
      if (originalGenus !== parts[0]) {
        warnings.push(`속명 자동 수정: ${originalGenus} → ${parts[0]}`);
      }
      sanitized = parts[0];
      return { isValid: true, sanitized, warnings };
    }

    // 속명 + 종소명
    if (parts.length >= 2) {
      if (parts[0]) {
        const originalGenus = parts[0];
        parts[0] = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).toLowerCase();
        if (originalGenus !== parts[0]) {
          warnings.push(`속명 자동 수정: ${originalGenus} → ${parts[0]}`);
        }
      }

      if (parts[1]) {
        const originalSpecies = parts[1];
        parts[1] = parts[1].toLowerCase();
        if (originalSpecies !== parts[1]) {
          warnings.push(`종소명 자동 수정: ${originalSpecies} → ${parts[1]}`);
        }
      }

      // 아종명 처리
      const rankIndicators = ['subsp.', 'var.', 'f.', 'nothosubsp.', 'nothovar.'];
      for (let i = 2; i < parts.length; i++) {
        if (!rankIndicators.includes(parts[i])) {
          parts[i] = parts[i].toLowerCase();
        }
      }

      sanitized = parts.join(' ');
    }

    return { isValid: parts.length >= 1, sanitized, warnings };
  }
}
