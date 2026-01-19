import { NextResponse } from 'next/server'

export async function middleware() {
  // 현재는 모든 요청을 통과시킴
  // Rate limiting은 API 라우트 내부에서 DB별로 처리
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/api/validate-names/:path*',
    '/api/validate-names-file/:path*'
  ]
}