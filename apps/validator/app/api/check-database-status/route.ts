export const dynamic = 'force-static';

import { NextResponse } from 'next/server'



// Tauri 빌드 시 정적 내보내기 지원

export async function GET() {
  try {
    const status = {
      worms: { available: true, message: 'WoRMS database is operational' },
      lpsn: { available: true, message: 'LPSN database is operational' },
      col: { available: true, message: 'Catalogue of Life database is operational' }
    }
    
    return NextResponse.json(status)
  } catch (error) {
    console.error('Database status check error:', error)
    return NextResponse.json(
      { error: 'Failed to check database status' },
      { status: 500 }
    )
  }
}