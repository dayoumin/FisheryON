/**
 * 영구 검증 캐시
 * localStorage를 사용하여 브라우저 재시작 후에도 유지되며, 중복 API 호출을 방지합니다.
 */

interface CachedResult<T = unknown> {
  data: T;
  timestamp: number;
}

class PersistentCache {
  private readonly TTL = 24 * 60 * 60 * 1000; // 24시간 TTL
  private readonly CACHE_PREFIX = 'species_validation_';

  /**
   * 캐시 키 생성
   */
  private getCacheKey(scientificName: string, database: string): string {
    return `${this.CACHE_PREFIX}${scientificName.toLowerCase().trim()}-${database}`;
  }

  /**
   * localStorage에서 결과 조회
   */
  get<T = unknown>(scientificName: string, database: string): T | null {
    if (typeof window === 'undefined') return null; // SSR 환경에서는 사용 안함
    
    const key = this.getCacheKey(scientificName, database);
    
    try {
      const cached = localStorage.getItem(key);
      if (!cached) return null;

      const parsedCache: CachedResult<T> = JSON.parse(cached);

      // TTL 체크
      if (Date.now() - parsedCache.timestamp > this.TTL) {
        localStorage.removeItem(key);
        return null;
      }

      if (process.env.NODE_ENV === 'development') {
        console.log(`[PersistentCache] Cache hit for: ${scientificName} (${database})`);
      }
      return parsedCache.data;
    } catch (error) {
      console.error('[PersistentCache] Error reading cache:', error);
      return null;
    }
  }

  /**
   * 결과를 localStorage에 저장
   */
  set<T = unknown>(scientificName: string, database: string, data: T): void {
    if (typeof window === 'undefined') return; // SSR 환경에서는 사용 안함
    
    const key = this.getCacheKey(scientificName, database);
    const cachedResult: CachedResult<T> = {
      data,
      timestamp: Date.now()
    };

    try {
      localStorage.setItem(key, JSON.stringify(cachedResult));
      if (process.env.NODE_ENV === 'development') {
        console.log(`[PersistentCache] Cached result for: ${scientificName} (${database})`);
      }
    } catch (error) {
      console.error('[PersistentCache] Error saving cache:', error);
      // localStorage 용량 초과 시 오래된 캐시 정리
      this.cleanup();
    }
  }

  /**
   * 만료된 캐시 정리
   */
  private cleanup(): void {
    if (typeof window === 'undefined') return;
    
    try {
      const keysToRemove: string[] = [];
      const now = Date.now();

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.CACHE_PREFIX)) {
          try {
            const cached = localStorage.getItem(key);
            if (cached) {
              const parsedCache: CachedResult<unknown> = JSON.parse(cached);
              if (now - parsedCache.timestamp > this.TTL) {
                keysToRemove.push(key);
              }
            }
          } catch {
            keysToRemove.push(key); // 파싱 실패한 항목도 제거
          }
        }
      }

      keysToRemove.forEach(key => localStorage.removeItem(key));
      if (process.env.NODE_ENV === 'development') {
        console.log(`[PersistentCache] Cleaned up ${keysToRemove.length} expired entries`);
      }
    } catch (error) {
      console.error('[PersistentCache] Error during cleanup:', error);
    }
  }

  /**
   * 모든 캐시 클리어
   */
  clear(): void {
    if (typeof window === 'undefined') return;
    
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.CACHE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key));
      if (process.env.NODE_ENV === 'development') {
        console.log('[PersistentCache] Cache cleared');
      }
    } catch (error) {
      console.error('[PersistentCache] Error clearing cache:', error);
    }
  }

  /**
   * 특정 항목의 캐시 삭제
   */
  remove(scientificName: string, database: string): void {
    if (typeof window === 'undefined') return;
    
    const key = this.getCacheKey(scientificName, database);
    localStorage.removeItem(key);
    console.log(`[PersistentCache] Removed cache for: ${scientificName} (${database})`);
  }

  /**
   * 캐시 상태 조회
   */
  getStats(): { size: number; keys: string[] } {
    if (typeof window === 'undefined') return { size: 0, keys: [] };
    
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.CACHE_PREFIX)) {
          keys.push(key);
        }
      }
      return { size: keys.length, keys };
    } catch (error) {
      console.error('[PersistentCache] Error getting stats:', error);
      return { size: 0, keys: [] };
    }
  }
}

// 싱글톤 인스턴스
export const sessionCache = new PersistentCache();