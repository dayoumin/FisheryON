/**
 * Rate Limiting 유틸리티
 *
 * 메모리 기반 간단한 Rate Limiter
 * TODO: Redis로 교체 (프로덕션)
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const limits = new Map<string, RateLimitEntry>();

/**
 * Rate Limit 체크
 *
 * @param key 식별자 (IP, userId 등)
 * @param maxRequests 최대 요청 수
 * @param windowMs 시간 윈도우 (밀리초)
 * @returns 허용 여부
 */
export function checkRateLimit(
  key: string,
  maxRequests: number = 10,
  windowMs: number = 60000 // 1분
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = limits.get(key);

  // 첫 요청 또는 윈도우 만료
  if (!entry || now > entry.resetAt) {
    limits.set(key, {
      count: 1,
      resetAt: now + windowMs,
    });

    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetAt: now + windowMs,
    };
  }

  // 제한 초과
  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: entry.resetAt,
    };
  }

  // 카운트 증가
  entry.count++;
  limits.set(key, entry);

  return {
    allowed: true,
    remaining: maxRequests - entry.count,
    resetAt: entry.resetAt,
  };
}

/**
 * Rate Limit 리셋 (테스트용)
 */
export function resetRateLimit(key: string): void {
  limits.delete(key);
}

/**
 * 전체 Rate Limit 클리어 (테스트용)
 */
export function clearAllRateLimits(): void {
  limits.clear();
}

/**
 * 주기적으로 만료된 엔트리 정리 (메모리 누수 방지)
 */
setInterval(() => {
  const now = Date.now();
  const keysToDelete: string[] = [];

  limits.forEach((entry, key) => {
    if (now > entry.resetAt) {
      keysToDelete.push(key);
    }
  });

  keysToDelete.forEach(key => limits.delete(key));
}, 60000); // 1분마다
