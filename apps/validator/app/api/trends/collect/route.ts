/**
 * 연구동향 수집 API
 *
 * POST /api/trends/collect
 */

import { NextRequest, NextResponse } from 'next/server';
import { collectBatch } from '@/app/services/trends/multi-source-collector';
import type { CollectRequest } from '@/app/types/trends';
import { checkRateLimit } from '@/app/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    // Rate Limiting (IP 기반)
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    const rateLimit = checkRateLimit(ip, 5, 60000); // 1분에 5회

    if (!rateLimit.allowed) {
      const resetInSeconds = Math.ceil((rateLimit.resetAt - Date.now()) / 1000);
      return NextResponse.json(
        {
          error: '요청 횟수 제한을 초과했습니다',
          message: `${resetInSeconds}초 후 다시 시도해주세요`,
          resetAt: rateLimit.resetAt,
        },
        {
          status: 429,
          headers: {
            'Retry-After': resetInSeconds.toString(),
            'X-RateLimit-Limit': '5',
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': rateLimit.resetAt.toString(),
          },
        }
      );
    }

    const body = (await request.json()) as CollectRequest;

    const { keywords, fromDate, limit = 25 } = body;

    if (!keywords || keywords.length === 0) {
      return NextResponse.json(
        { error: '키워드를 입력하세요' },
        { status: 400 }
      );
    }

    if (keywords.length > 10) {
      return NextResponse.json(
        { error: '키워드는 최대 10개까지 가능합니다' },
        { status: 400 }
      );
    }

    console.log(`[Trends] Collecting for keywords:`, keywords);

    // 수집 실행
    const results = await collectBatch(keywords, { fromDate, limit });

    // 통계
    const totalTrends = results.reduce((sum, r) => sum + r.trends.length, 0);
    const errors = results.filter((r) => r.error);

    console.log(`[Trends] Collected ${totalTrends} trends`);
    if (errors.length > 0) {
      console.error(`[Trends] ${errors.length} errors:`, errors);
    }

    return NextResponse.json(
      {
        success: true,
        results,
        stats: {
          totalKeywords: keywords.length,
          totalTrends,
          errors: errors.length,
        },
      },
      {
        headers: {
          'X-RateLimit-Limit': '5',
          'X-RateLimit-Remaining': rateLimit.remaining.toString(),
          'X-RateLimit-Reset': rateLimit.resetAt.toString(),
        },
      }
    );
  } catch (error) {
    console.error('[Trends] Collection error:', error);

    return NextResponse.json(
      {
        error: '수집 중 오류가 발생했습니다',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
