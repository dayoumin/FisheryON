/**
 * 연구동향 키워드 관리
 *
 * 조직 키워드 + 사용자 팔로잉 키워드 병합
 */

import { db } from '@/app/db/client';
import { organizationKeywords, trendKeywords } from '@/app/db/schema';
import { eq } from 'drizzle-orm';

export interface KeywordInfo {
  keyword: string;
  scope: 'organization' | 'user';
  category?: string;
  description?: string;
}

/**
 * 간단한 메모리 캐시
 */
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  return entry.data;
}

function setCache<T>(key: string, data: T, ttlMs: number = 60000): void {
  cache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
}

// 주기적으로 만료된 캐시 정리
setInterval(() => {
  const now = Date.now();
  const keysToDelete: string[] = [];

  cache.forEach((entry, key) => {
    if (now > entry.expiresAt) {
      keysToDelete.push(key);
    }
  });

  keysToDelete.forEach(key => cache.delete(key));
}, 60000); // 1분마다

/**
 * 조직 키워드 조회 (활성화된 것만)
 * 캐시: 5분
 */
export async function getOrganizationKeywords(): Promise<KeywordInfo[]> {
  const cacheKey = 'org_keywords';
  const cached = getCached<KeywordInfo[]>(cacheKey);
  if (cached) return cached;

  try {
    const keywords = await db
      .select()
      .from(organizationKeywords)
      .where(eq(organizationKeywords.enabled, true));

    const result = keywords.map((k) => ({
      keyword: k.keyword,
      scope: 'organization' as const,
      category: k.category || undefined,
      description: k.description || undefined,
    }));

    setCache(cacheKey, result, 300000); // 5분
    return result;
  } catch (error) {
    console.error('[Keyword Manager] Failed to fetch organization keywords:', error);
    return [];
  }
}

/**
 * 사용자 팔로잉 키워드 조회 (활성화된 것만)
 * 캐시: 2분 (사용자별)
 */
export async function getUserTrendKeywords(userId: string): Promise<KeywordInfo[]> {
  const cacheKey = `user_keywords:${userId}`;
  const cached = getCached<KeywordInfo[]>(cacheKey);
  if (cached) return cached;

  try {
    const keywords = await db
      .select()
      .from(trendKeywords)
      .where(
        eq(trendKeywords.userId, userId)
      );

    // enabled 필터링 (DB에 복합 where 추가 가능하지만 간단히 메모리 필터)
    const result = keywords
      .filter((k) => k.enabled)
      .map((k) => ({
        keyword: k.keyword,
        scope: 'user' as const,
      }));

    setCache(cacheKey, result, 120000); // 2분
    return result;
  } catch (error) {
    console.error('[Keyword Manager] Failed to fetch user keywords:', error);
    return [];
  }
}

/**
 * 조직 + 사용자 키워드 병합
 *
 * @param userId 사용자 ID (null이면 조직 키워드만)
 * @returns 중복 제거된 키워드 목록
 */
export async function getMergedKeywords(userId?: string | null): Promise<KeywordInfo[]> {
  const orgKeywords = await getOrganizationKeywords();

  if (!userId) {
    return orgKeywords;
  }

  const userKeywords = await getUserTrendKeywords(userId);

  // 중복 제거 (조직 키워드 우선)
  const orgKeywordSet = new Set(orgKeywords.map((k) => k.keyword.toLowerCase()));
  const uniqueUserKeywords = userKeywords.filter(
    (k) => !orgKeywordSet.has(k.keyword.toLowerCase())
  );

  return [...orgKeywords, ...uniqueUserKeywords];
}

/**
 * 키워드 문자열 배열만 반환 (동향 수집용)
 */
export async function getKeywordStrings(userId?: string | null): Promise<string[]> {
  const keywords = await getMergedKeywords(userId);
  return keywords.map((k) => k.keyword);
}

/**
 * 캐시 무효화 (키워드 추가/삭제 후 호출)
 */
export function invalidateKeywordCache(userId?: string): void {
  cache.delete('org_keywords');
  if (userId) {
    cache.delete(`user_keywords:${userId}`);
  }
}
