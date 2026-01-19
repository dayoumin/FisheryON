/**
 * WoRMS 검증 결과 캐시 유틸리티
 * Supabase를 사용한 서버 사이드 캐싱
 */

import { createClient } from '@supabase/supabase-js';
import type { ValidationResult } from '@/app/lib/types';

// Supabase 클라이언트 (서버 사이드 전용)
// 쓰기 작업을 위해 Service Role Key 사용
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * 차등 TTL 설정 (초 단위)
 * 검증 결과 상태에 따라 캐시 유효 기간을 다르게 적용
 */
export const CACHE_TTL = {
  valid: 7 * 24 * 3600,      // 7일 (안정적)
  accepted: 7 * 24 * 3600,   // 7일
  synonym: 3 * 24 * 3600,    // 3일 (중간)
  unaccepted: 1 * 24 * 3600, // 1일 (변동 가능)
  not_found: 12 * 3600,      // 12시간 (새로 추가될 수 있음)
  error: 0                   // 에러는 캐싱 안 함
} as const;

/**
 * 검증 결과로부터 상태 추출
 */
function extractStatus(result: Partial<ValidationResult>): keyof typeof CACHE_TTL {
  if (result.status === '결과 없음' || result.status === 'Not Found') {
    return 'not_found';
  }

  if (result.worms?.error || result.status === 'error') {
    return 'error';
  }

  // WoRMS 상태 기반 분류
  if (result.status === 'accepted' || result.worms?.valid) {
    return 'valid';
  }

  // 추가 상태 분류 (필요시)
  // 실제 WoRMS 응답에 따라 조정 필요
  return 'valid'; // 기본값
}

/**
 * 학명 정규화 (캐시 키 생성용)
 */
function normalizeScientificName(name: string): string {
  return name.toLowerCase().trim();
}

/**
 * 캐시에서 검증 결과 조회
 */
export async function getCachedWormsResult(
  scientificName: string
): Promise<Partial<ValidationResult> | null> {
  try {
    const normalized = normalizeScientificName(scientificName);

    const { data, error } = await supabase
      .from('worms_cache')
      .select('result, expires_at, hit_count')
      .eq('scientific_name', normalized)
      .single();

    if (error || !data) {
      return null;
    }

    // 만료 체크
    if (new Date(data.expires_at) < new Date()) {
      // 만료된 캐시 삭제 (백그라운드)
      supabase
        .from('worms_cache')
        .delete()
        .eq('scientific_name', normalized)
        .then(() => {
          console.log(`[WormsCache] Expired cache deleted: ${scientificName}`);
        });

      return null;
    }

    // Hit count 증가 (백그라운드)
    supabase
      .from('worms_cache')
      .update({
        hit_count: data.hit_count + 1,
        last_accessed_at: new Date().toISOString()
      })
      .eq('scientific_name', normalized)
      .then(() => {
        console.log(`[WormsCache] Cache hit for: ${scientificName} (${data.hit_count + 1} hits)`);
      });

    return data.result as Partial<ValidationResult>;
  } catch (error) {
    console.error('[WormsCache] Error getting cache:', error);
    return null;
  }
}

/**
 * 검증 결과를 캐시에 저장
 */
export async function setCachedWormsResult(
  scientificName: string,
  result: Partial<ValidationResult>
): Promise<void> {
  try {
    const normalized = normalizeScientificName(scientificName);
    const status = extractStatus(result);
    const ttl = CACHE_TTL[status];

    // 에러는 캐싱하지 않음
    if (ttl === 0) {
      console.log(`[WormsCache] Not caching error result: ${scientificName}`);
      return;
    }

    const expiresAt = new Date(Date.now() + ttl * 1000);

    const { error } = await supabase
      .from('worms_cache')
      .upsert({
        scientific_name: normalized,
        result: result,
        status: status,
        expires_at: expiresAt.toISOString(),
        cached_at: new Date().toISOString(),
        hit_count: 0,
        last_accessed_at: new Date().toISOString()
      }, {
        onConflict: 'scientific_name'
      });

    if (error) {
      console.error('[WormsCache] Error setting cache:', error);
      return;
    }

    console.log(`[WormsCache] Cached result for: ${scientificName} (TTL: ${ttl}s, status: ${status})`);
  } catch (error) {
    console.error('[WormsCache] Error setting cache:', error);
  }
}

/**
 * 만료된 캐시 정리 (수동 호출용)
 */
export async function cleanupExpiredCache(): Promise<number> {
  try {
    const { data, error } = await supabase
      .rpc('cleanup_expired_worms_cache');

    if (error) {
      console.error('[WormsCache] Error cleaning up cache:', error);
      return 0;
    }

    console.log(`[WormsCache] Cleaned up ${data} expired entries`);
    return data || 0;
  } catch (error) {
    console.error('[WormsCache] Error cleaning up cache:', error);
    return 0;
  }
}

/**
 * 캐시 통계 조회
 */
export async function getCacheStats(): Promise<{
  total: number;
  byStatus: Record<string, number>;
  avgHitCount: number;
}> {
  try {
    const { data, error } = await supabase
      .from('worms_cache')
      .select('status, hit_count');

    if (error || !data) {
      return { total: 0, byStatus: {}, avgHitCount: 0 };
    }

    const byStatus: Record<string, number> = {};
    let totalHits = 0;

    data.forEach(row => {
      byStatus[row.status] = (byStatus[row.status] || 0) + 1;
      totalHits += row.hit_count;
    });

    return {
      total: data.length,
      byStatus,
      avgHitCount: data.length > 0 ? totalHits / data.length : 0
    };
  } catch (error) {
    console.error('[WormsCache] Error getting stats:', error);
    return { total: 0, byStatus: {}, avgHitCount: 0 };
  }
}
