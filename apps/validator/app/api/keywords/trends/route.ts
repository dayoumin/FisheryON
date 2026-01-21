/**
 * 사용자 연구동향 팔로잉 키워드 관리 API
 *
 * GET /api/keywords/trends?userId=xxx - 사용자 팔로잉 키워드 조회
 * POST /api/keywords/trends - 팔로잉 키워드 추가
 * DELETE /api/keywords/trends?id=xxx - 팔로잉 키워드 삭제
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/app/db/client';
import { trendKeywords } from '@/app/db/schema';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';

/**
 * GET: 사용자 팔로잉 키워드 목록 조회
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: '사용자 ID를 입력하세요' },
        { status: 400 }
      );
    }

    const keywords = await db
      .select()
      .from(trendKeywords)
      .where(eq(trendKeywords.userId, userId))
      .orderBy(trendKeywords.createdAt);

    return NextResponse.json({
      success: true,
      keywords,
    });
  } catch (error) {
    console.error('[Trend Keywords] GET error:', error);
    return NextResponse.json(
      {
        error: '팔로잉 키워드 조회 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * POST: 팔로잉 키워드 추가
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, keyword } = body;

    if (!userId || !keyword) {
      return NextResponse.json(
        { error: '사용자 ID와 키워드를 입력하세요' },
        { status: 400 }
      );
    }

    // 중복 체크
    const existing = await db
      .select()
      .from(trendKeywords)
      .where(
        and(
          eq(trendKeywords.userId, userId),
          eq(trendKeywords.keyword, keyword.trim())
        )
      );

    if (existing.length > 0) {
      return NextResponse.json(
        { error: '이미 팔로잉 중인 키워드입니다' },
        { status: 400 }
      );
    }

    // 키워드 추가
    const newKeyword = {
      id: randomUUID(),
      userId,
      keyword: keyword.trim(),
      enabled: true,
      createdAt: new Date().toISOString(),
    };

    await db.insert(trendKeywords).values(newKeyword);

    return NextResponse.json({
      success: true,
      keyword: newKeyword,
    });
  } catch (error) {
    console.error('[Trend Keywords] POST error:', error);
    return NextResponse.json(
      {
        error: '팔로잉 키워드 추가 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE: 팔로잉 키워드 삭제
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');

    if (!id || !userId) {
      return NextResponse.json(
        { error: '키워드 ID와 사용자 ID를 입력하세요' },
        { status: 400 }
      );
    }

    // 소유자 확인 후 삭제
    await db
      .delete(trendKeywords)
      .where(
        and(eq(trendKeywords.id, id), eq(trendKeywords.userId, userId))
      );

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error('[Trend Keywords] DELETE error:', error);
    return NextResponse.json(
      {
        error: '팔로잉 키워드 삭제 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
