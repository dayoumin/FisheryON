export const dynamic = 'force-static';

import { type NextRequest, NextResponse } from "next/server"
import { performValidation } from "@/app/services/validationService"
import { MANUAL_INPUT_LIMIT } from "@/app/constants"
import { captureApiError } from "@/app/api/sentry-utils"
import { rateLimiter } from "@/lib/rate-limiter"
// import { analyticsCollector } from "@/lib/analytics-collector" // 메모리 버전 (deprecated)
import { analyticsDB } from "@/lib/analytics-db" // DB 버전
import type { Database } from "@/lib/types"

// 캐싱 방지 설정 (실시간 검색 보장)
export const revalidate = 0

interface ValidateNamesRequest {
  names: string[];
  databases: string[];
}

export async function POST(request: NextRequest) {
  let names: string[] = [];
  let databases: string[] = [];
  
  // IP 주소 추출
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
             request.headers.get('x-real-ip') || 
             request.headers.get('cf-connecting-ip') || // Cloudflare
             'unknown';
  
  // 개발 환경에서만 디버깅 로깅
  if (process.env.NODE_ENV === 'development') {
    console.log('[validate-names] Request received:', {
      ip,
      timestamp: new Date().toISOString()
    });
  }
  
  try {
    const body = await request.json() as ValidateNamesRequest;
    names = body.names;
    databases = body.databases;

    if (!names || !Array.isArray(names)) {
      return NextResponse.json({ error: "유효하지 않은 데이터입니다." }, { status: 400 })
    }

    if (names.length > MANUAL_INPUT_LIMIT) {
      return NextResponse.json({ error: `직접 입력은 최대 ${MANUAL_INPUT_LIMIT}개까지 가능합니다.` }, { status: 400 })
    }

    // Filter out any empty or invalid names before processing
    const trimmedNames = names.filter((name): name is string => typeof name === "string" && !!name.trim())

    // DB별 rate limit 체크
    const selectedDatabases = databases || ["worms", "lpsn", "col"];
    for (const db of selectedDatabases) {
      const limitCheck = await rateLimiter.checkLimit(ip, db as 'worms' | 'col' | 'lpsn');
      if (!limitCheck.allowed) {
        return NextResponse.json(
          { 
            error: limitCheck.reason,
            type: 'RATE_LIMIT_EXCEEDED',
            database: db
          },
          { 
            status: 429,
            headers: {
              'Content-Type': 'application/json',
              'Retry-After': '60',
            }
          }
        );
      }
    }

    // Rate limit 통과 시 요청 시작 기록
    for (const db of selectedDatabases) {
      rateLimiter.startRequest(ip, db as 'worms' | 'col' | 'lpsn');
    }

    // 입력 순서 유지를 위해 순차 처리로 변경
    const results = [];
    if (process.env.NODE_ENV === 'development') {
      console.log(`[validate-names] Processing ${trimmedNames.length} names`);
    }
    
    try {
      for (const name of trimmedNames) {
          const result = await performValidation(name, selectedDatabases);
          results.push(result);

          // 통계 수집 (DB 저장)
          for (const db of selectedDatabases) {
            analyticsDB.recordSearch({
              scientificName: name,
              database: db as Database,
              isValid: result.isValid,
              result: result,
              ip: ip,
              searchType: 'manual'
            }).catch(err => console.error('Analytics DB error:', err));
          }
      }
    } catch (error) {
      console.error('Validation processing error:', error);
      captureApiError(error, {
        endpoint: '/api/validate-names',
        method: 'POST',
        stage: 'processing'
      });
      throw error;
    } finally {
      // 요청 완료 후 동시 요청 수 감소
      for (let i = 0; i < selectedDatabases.length; i++) {
        rateLimiter.endRequest(ip);
      }
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`[validate-names] Completed processing, returning ${results.length} results`);
    }
    
    // Rate limit 정보 가져오기
    interface RateLimitData {
      concurrent: number;
      userDaily: number;
      dbDaily: number;
    }
    const rateLimitInfo: Record<string, RateLimitData | number> = {};
    for (const db of selectedDatabases) {
      const limitCheck = await rateLimiter.checkLimit(ip, db as 'worms' | 'col' | 'lpsn');
      if (limitCheck.remaining) {
        rateLimitInfo[db] = limitCheck.remaining;
      }
    }
    
    const response = NextResponse.json({ results })
    
    // 캐싱 방지 헤더 추가
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate')
    response.headers.set('Pragma', 'no-cache')
    response.headers.set('Expires', '0')
    response.headers.set('Content-Type', 'application/json; charset=utf-8')
    
    // Rate limit 정보 헤더에 추가
    response.headers.set('X-RateLimit-Info', JSON.stringify(rateLimitInfo));
    
    return response
  } catch (error) {
    console.error("Direct validation error:", error);
    captureApiError(error, {
      endpoint: '/api/validate-names',
      method: 'POST',
      body: {
        namesCount: Array.isArray(names) ? names.length : 0,
        databases: databases || []
      }
    });
    
    return NextResponse.json({ error: "직접 검증 중 오류가 발생했습니다." }, { status: 500 })
  }
}
