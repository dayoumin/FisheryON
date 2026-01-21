/**
 * 키워드 관리 API
 *
 * GET /api/keywords - 내 키워드 목록
 * POST /api/keywords - 키워드 추가
 */

import { NextRequest, NextResponse } from 'next/server';
import { db, keywords, type NewKeyword } from '@/app/db';
import { eq, and, sql } from 'drizzle-orm';

// TODO: Supabase Auth 연동 후 실제 user ID 사용
const TEMP_USER_ID = 'temp-user-001';

/**
 * GET /api/keywords
 * 내 키워드 목록 조회
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function GET(request: NextRequest) {
  try {
    const userKeywords = await db
      .select()
      .from(keywords)
      .where(eq(keywords.userId, TEMP_USER_ID));

    return NextResponse.json({
      success: true,
      keywords: userKeywords,
    });
  } catch (error) {
    console.error('[Keywords] GET error:', error);

    return NextResponse.json(
      {
        error: '키워드 조회 중 오류가 발생했습니다',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/keywords
 * 키워드 추가
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { keyword } = body;

    if (!keyword || typeof keyword !== 'string') {
      return NextResponse.json(
        { error: '키워드를 입력하세요' },
        { status: 400 }
      );
    }

    const trimmed = keyword.trim();
    if (trimmed.length === 0) {
      return NextResponse.json(
        { error: '키워드를 입력하세요' },
        { status: 400 }
      );
    }

    if (trimmed.length > 100) {
      return NextResponse.json(
        { error: '키워드는 100자 이하로 입력하세요' },
        { status: 400 }
      );
    }

    // 중복 체크 (대소문자 구분 없이 unique index에서 처리)
    // unique index로 인해 DB에서 자동으로 중복 방지됨
    // 사용자에게 더 나은 에러 메시지를 위해 미리 체크
    const existing = await db
      .select()
      .from(keywords)
      .where(
        and(
          eq(keywords.userId, TEMP_USER_ID),
          sql`lower(${keywords.keyword}) = lower(${trimmed})`
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: '이미 추가된 키워드입니다' },
        { status: 400 }
      );
    }

    // 추가
    const newKeyword: NewKeyword = {
      id: crypto.randomUUID(),
      userId: TEMP_USER_ID,
      keyword: trimmed,
      enabled: true,
      createdAt: new Date().toISOString(),
    };

    await db.insert(keywords).values(newKeyword);

    return NextResponse.json({
      success: true,
      keyword: newKeyword,
    });
  } catch (error) {
    console.error('[Keywords] POST error:', error);

    return NextResponse.json(
      {
        error: '키워드 추가 중 오류가 발생했습니다',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
