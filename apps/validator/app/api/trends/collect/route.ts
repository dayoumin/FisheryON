/**
 * 연구동향 수집 API
 *
 * POST /api/trends/collect
 */

import { NextRequest, NextResponse } from 'next/server';
import { collectBatch } from '@/app/services/trends/openalex-collector';
import type { CollectRequest } from '@/app/types/trends';

export async function POST(request: NextRequest) {
  try {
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

    return NextResponse.json({
      success: true,
      results,
      stats: {
        totalKeywords: keywords.length,
        totalTrends,
        errors: errors.length,
      },
    });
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
