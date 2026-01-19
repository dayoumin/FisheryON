export const dynamic = 'force-static';

import { NextRequest, NextResponse } from 'next/server';
// Tauri 빌드 시 정적 내보내기 지원

// import { analyticsCollector } from '@/lib/analytics-collector'; // 메모리 버전 (deprecated)
import { analyticsDB } from '@/lib/analytics-db'; // DB 버전

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || 'month';

    // 유효한 기간 체크
    const validPeriods = ['day', 'week', 'month', 'quarter', 'year'];
    if (!validPeriods.includes(period)) {
      return NextResponse.json(
        { error: 'Invalid period. Use: day, week, month, quarter, or year' },
        { status: 400 }
      );
    }

    // 트렌드 데이터 가져오기 (DB에서)
    const trends = await analyticsDB.analyzeTrends(period as 'day' | 'week' | 'month' | 'quarter' | 'year');

    return NextResponse.json({
      period,
      data: trends,
      generated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Trends API error:', error);
    return NextResponse.json(
      { error: 'Failed to generate trends' },
      { status: 500 }
    );
  }
}