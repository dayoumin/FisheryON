/**
 * 이메일 구독 관리 API
 *
 * GET /api/subscriptions - 내 구독 조회
 * POST /api/subscriptions - 구독 생성/수정
 * DELETE /api/subscriptions - 구독 취소
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/app/db/client';
import { emailSubscriptions } from '@/app/db/schema';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';

/**
 * GET: 내 구독 조회
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: 'userId is required' },
        { status: 400 }
      );
    }

    const subscriptions = await db
      .select()
      .from(emailSubscriptions)
      .where(eq(emailSubscriptions.userId, userId));

    return NextResponse.json({
      success: true,
      subscriptions,
    });
  } catch (error) {
    console.error('[Subscriptions] GET error:', error);
    return NextResponse.json(
      {
        error: '구독 조회 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * POST: 구독 생성/수정
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, email, frequency = 'weekly', customKeywords = [] } = body;

    if (!userId || !email) {
      return NextResponse.json(
        { error: 'userId and email are required' },
        { status: 400 }
      );
    }

    // 유효성 검사
    if (!['daily', 'weekly'].includes(frequency)) {
      return NextResponse.json(
        { error: 'frequency must be "daily" or "weekly"' },
        { status: 400 }
      );
    }

    if (!Array.isArray(customKeywords)) {
      return NextResponse.json(
        { error: 'customKeywords must be an array' },
        { status: 400 }
      );
    }

    // 기존 구독 확인
    const existing = await db
      .select()
      .from(emailSubscriptions)
      .where(eq(emailSubscriptions.email, email));

    const now = new Date().toISOString();

    if (existing.length > 0) {
      // 업데이트
      const updated = await db
        .update(emailSubscriptions)
        .set({
          frequency,
          customKeywords: JSON.stringify(customKeywords),
          enabled: true,
          updatedAt: now,
        })
        .where(eq(emailSubscriptions.id, existing[0].id))
        .returning();

      return NextResponse.json({
        success: true,
        subscription: updated[0],
        action: 'updated',
      });
    } else {
      // 신규 생성
      const newSubscription = {
        id: randomUUID(),
        userId,
        email,
        frequency,
        enabled: true,
        customKeywords: JSON.stringify(customKeywords),
        lastSentAt: null,
        createdAt: now,
        updatedAt: now,
      };

      const inserted = await db
        .insert(emailSubscriptions)
        .values(newSubscription)
        .returning();

      return NextResponse.json({
        success: true,
        subscription: inserted[0],
        action: 'created',
      });
    }
  } catch (error) {
    console.error('[Subscriptions] POST error:', error);
    return NextResponse.json(
      {
        error: '구독 설정 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE: 구독 취소 (비활성화)
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const email = searchParams.get('email');

    if (!userId && !email) {
      return NextResponse.json(
        { error: 'userId or email is required' },
        { status: 400 }
      );
    }

    if (email) {
      // 이메일로 비활성화
      await db
        .update(emailSubscriptions)
        .set({ enabled: false, updatedAt: new Date().toISOString() })
        .where(eq(emailSubscriptions.email, email));
    } else if (userId) {
      // userId로 비활성화
      await db
        .update(emailSubscriptions)
        .set({ enabled: false, updatedAt: new Date().toISOString() })
        .where(eq(emailSubscriptions.userId, userId));
    }

    return NextResponse.json({
      success: true,
      message: '구독이 취소되었습니다',
    });
  } catch (error) {
    console.error('[Subscriptions] DELETE error:', error);
    return NextResponse.json(
      {
        error: '구독 취소 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
