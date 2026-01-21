/**
 * 키워드 개별 관리 API
 *
 * PATCH /api/keywords/[id] - 키워드 수정 (enabled 토글)
 * DELETE /api/keywords/[id] - 키워드 삭제
 */

import { NextRequest, NextResponse } from 'next/server';
import { db, keywords } from '@/app/db';
import { eq, and } from 'drizzle-orm';

// TODO: Supabase Auth 연동 후 실제 user ID 사용
const TEMP_USER_ID = 'temp-user-001';

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * PATCH /api/keywords/[id]
 * 키워드 활성화/비활성화 토글
 */
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const { enabled } = body;

    if (typeof enabled !== 'boolean') {
      return NextResponse.json(
        { error: 'enabled 값이 필요합니다' },
        { status: 400 }
      );
    }

    // 권한 확인 + 업데이트
    const result = await db
      .update(keywords)
      .set({ enabled })
      .where(and(eq(keywords.id, id), eq(keywords.userId, TEMP_USER_ID)))
      .returning();

    if (result.length === 0) {
      return NextResponse.json(
        { error: '키워드를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      keyword: result[0],
    });
  } catch (error) {
    console.error('[Keywords] PATCH error:', error);

    return NextResponse.json(
      {
        error: '키워드 수정 중 오류가 발생했습니다',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/keywords/[id]
 * 키워드 삭제
 */
export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    // 권한 확인 + 삭제
    const result = await db
      .delete(keywords)
      .where(and(eq(keywords.id, id), eq(keywords.userId, TEMP_USER_ID)))
      .returning();

    if (result.length === 0) {
      return NextResponse.json(
        { error: '키워드를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      deleted: result[0],
    });
  } catch (error) {
    console.error('[Keywords] DELETE error:', error);

    return NextResponse.json(
      {
        error: '키워드 삭제 중 오류가 발생했습니다',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
