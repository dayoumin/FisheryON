export const dynamic = 'force-static';

import { NextRequest, NextResponse } from 'next/server';

// Tauri 빌드 시 정적 내보내기 지원

export async function POST(request: NextRequest) {
  try {
    const { password } = await request.json();
    
    // 관리자 비밀번호 확인
    if (password === process.env.ADMIN_PASSWORD) {
      const response = NextResponse.json({ success: true });
      
      // 세션 쿠키 설정 (httpOnly로 보안 강화)
      response.cookies.set({
        name: 'admin_session',
        value: process.env.ADMIN_SESSION_TOKEN || 'admin-secret-session',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 60 * 60 * 24 // 24시간
      });
      
      return response;
    }
    
    // 잘못된 비밀번호 - 404로 응답
    return NextResponse.json(
      { error: "Not found" },
      { status: 404 }
    );
  } catch {
    return NextResponse.json(
      { error: "Not found" },
      { status: 404 }
    );
  }
}