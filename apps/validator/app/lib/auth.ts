/**
 * 인증 및 권한 체크 유틸리티
 */

import { db } from '@/app/db/client';
import { users } from '@/app/db/schema';
import { eq } from 'drizzle-orm';

/**
 * 관리자 이메일 목록 (환경 변수 또는 하드코딩)
 * TODO: DB에 roles 테이블 추가하거나 Supabase Auth roles 사용
 */
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').filter(Boolean);

/**
 * 사용자 ID로 관리자 여부 확인
 */
export async function isAdmin(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;

  try {
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (user.length === 0) return false;

    // 이메일 기반 관리자 체크
    return ADMIN_EMAILS.includes(user[0].email);
  } catch (error) {
    console.error('[Auth] Admin check failed:', error);
    return false;
  }
}

/**
 * 임시: 개발 모드에서 항상 관리자로 처리
 */
export async function isAdminOrDev(userId: string | null | undefined): Promise<boolean> {
  // 개발 환경에서는 항상 true
  if (process.env.NODE_ENV === 'development') {
    return true;
  }

  return isAdmin(userId);
}
