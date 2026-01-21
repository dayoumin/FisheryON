/**
 * 조직 키워드 관리 API
 *
 * GET /api/keywords/organization - 전체 조직 키워드 조회
 * POST /api/keywords/organization - 조직 키워드 추가 (관리자만)
 * DELETE /api/keywords/organization - 조직 키워드 삭제 (관리자만)
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/app/db/client';
import { organizationKeywords } from '@/app/db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { isAdminOrDev } from '@/app/lib/auth';

/**
 * GET: 활성화된 조직 키워드 목록 조회
 */
export async function GET() {
  try {
    const keywords = await db
      .select()
      .from(organizationKeywords)
      .where(eq(organizationKeywords.enabled, true))
      .orderBy(organizationKeywords.keyword);

    return NextResponse.json({
      success: true,
      keywords,
    });
  } catch (error) {
    console.error('[Organization Keywords] GET error:', error);
    return NextResponse.json(
      {
        error: '조직 키워드 조회 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * POST: 조직 키워드 추가 (관리자만)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { keyword, category, description, userId } = body;

    if (!keyword || typeof keyword !== 'string') {
      return NextResponse.json(
        { error: '키워드를 입력하세요' },
        { status: 400 }
      );
    }

    // 관리자 권한 체크 (개발 모드에서는 항상 허용)
    const hasPermission = await isAdminOrDev(userId);
    if (!hasPermission) {
      return NextResponse.json(
        { error: '관리자 권한이 필요합니다' },
        { status: 403 }
      );
    }

    // 중복 체크
    const existing = await db
      .select()
      .from(organizationKeywords)
      .where(eq(organizationKeywords.keyword, keyword.trim()));

    if (existing.length > 0) {
      return NextResponse.json(
        { error: '이미 존재하는 키워드입니다' },
        { status: 400 }
      );
    }

    // 키워드 추가
    const newKeyword = {
      id: randomUUID(),
      keyword: keyword.trim(),
      category: category || null,
      description: description || null,
      enabled: true,
      createdBy: userId || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await db.insert(organizationKeywords).values(newKeyword);

    return NextResponse.json({
      success: true,
      keyword: newKeyword,
    });
  } catch (error) {
    console.error('[Organization Keywords] POST error:', error);
    return NextResponse.json(
      {
        error: '조직 키워드 추가 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE: 조직 키워드 삭제 (관리자만)
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');

    if (!id) {
      return NextResponse.json(
        { error: '키워드 ID를 입력하세요' },
        { status: 400 }
      );
    }

    // 관리자 권한 체크 (개발 모드에서는 항상 허용)
    const hasPermission = await isAdminOrDev(userId);
    if (!hasPermission) {
      return NextResponse.json(
        { error: '관리자 권한이 필요합니다' },
        { status: 403 }
      );
    }

    await db
      .delete(organizationKeywords)
      .where(eq(organizationKeywords.id, id));

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error('[Organization Keywords] DELETE error:', error);
    return NextResponse.json(
      {
        error: '조직 키워드 삭제 실패',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
