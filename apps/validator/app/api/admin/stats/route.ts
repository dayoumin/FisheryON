export const dynamic = 'force-static';

import { NextResponse } from 'next/server';
import { rateLimiter } from '@/lib/rate-limiter';

// Tauri 빌드 시 정적 내보내기 지원

export async function GET() {
  try {
    // Rate limiter에서 현재 통계 가져오기
    const stats = rateLimiter.getStats();

    // 추가 처리: 과도한 사용자 식별
    const heavyUsers = identifyHeavyUsers(stats);

    return NextResponse.json({
      ...stats,
      heavyUsers,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Failed to get stats:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve statistics' },
      { status: 500 }
    );
  }
}

interface UserStats {
  ip: string;
  worms: number;
  col: number;
  lpsn: number;
  total: number;
}

interface TopUser {
  ip: string;
  concurrent: number;
  daily: number;
}

interface DbData {
  topUsers?: TopUser[];
  dailyTotal?: number;
  dailyLimit?: number;
  activeUsers?: number;
}

interface Stats {
  databases: Record<string, DbData>;
}

function identifyHeavyUsers(stats: Stats): UserStats[] {
  const userMap = new Map<string, UserStats>();

  // 각 DB의 상위 사용자 데이터 수집
  ['worms', 'col', 'lpsn'].forEach(db => {
    const dbData = stats.databases[db];
    if (dbData && dbData.topUsers) {
      dbData.topUsers.forEach((user: TopUser) => {
        if (!userMap.has(user.ip)) {
          userMap.set(user.ip, {
            ip: user.ip,
            worms: 0,
            col: 0,
            lpsn: 0,
            total: 0
          });
        }
        const userData = userMap.get(user.ip);
        if (userData) {
          userData[db as 'worms' | 'col' | 'lpsn'] = user.daily;
          userData.total += user.daily;
        }
      });
    }
  });

  // 2,000회 이상 사용자만 필터링하고 정렬
  return Array.from(userMap.values())
    .filter(user => user.total >= 2000)
    .sort((a, b) => b.total - a.total);
}