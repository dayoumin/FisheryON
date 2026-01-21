/**
 * 문헌 검색 진행 상황 조회 API
 *
 * GET /api/first-record/literature/progress/[sessionId]
 */

import { NextRequest, NextResponse } from 'next/server';
import { progressStore } from '@/app/services/first-record/literature/progress-store';

interface RouteContext {
  params: Promise<{
    sessionId: string;
  }>;
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { sessionId } = await context.params;

    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID가 필요합니다.' },
        { status: 400 }
      );
    }

    // 진행 상황 조회
    const progress = progressStore.get(sessionId);

    if (!progress) {
      return NextResponse.json(
        { error: '진행 상황을 찾을 수 없습니다. 세션이 만료되었을 수 있습니다.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      progress,
    });
  } catch (error) {
    console.error('[Progress API] Error:', error);

    return NextResponse.json(
      { error: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
