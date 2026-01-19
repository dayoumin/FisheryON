export const dynamic = 'force-static';

import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { rateLimiter } from '@/lib/rate-limiter';

// Tauri 빌드 시 정적 내보내기 지원

// 월간 사용량 추적 (메모리 기반 - 실제로는 DB 사용 권장)
// const monthlyUsage = new Map<string, number>(); // TODO: 향후 구현 시 사용

export async function GET() {
  // 관리자 권한 체크 (간단한 토큰 방식)
  const headersList = await headers();
  const adminToken = headersList.get('x-admin-token');

  if (adminToken !== process.env.ADMIN_TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 현재 통계 가져오기
  const stats = rateLimiter.getStats();

  // Discord로 일일 리포트 전송
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (webhookUrl) {
    const report = generateDailyReport(stats);
    await sendDiscordReport(webhookUrl, report);
  }

  return NextResponse.json({
    success: true,
    stats,
    timestamp: new Date().toISOString()
  });
}

interface DbStats {
  dailyTotal: number;
  dailyLimit: number;
  activeUsers: number;
  topUsers?: Array<{ ip: string; concurrent: number; daily: number }>;
}

interface Stats {
  databases: Record<string, DbStats>;
}

interface HeavyUser {
  ip: string;
  total: number;
}

function generateDailyReport(stats: Stats): string {
  let report = `📊 **일일 사용량 리포트**\n`;
  report += `시간: ${new Date().toLocaleString('ko-KR')}\n\n`;

  // DB별 통계
  for (const [db, data] of Object.entries(stats.databases)) {
    const dbData = data;
    const usagePercent = ((dbData.dailyTotal / dbData.dailyLimit) * 100).toFixed(1);

    report += `**${db.toUpperCase()}**\n`;
    report += `• 사용량: ${dbData.dailyTotal.toLocaleString()}/${dbData.dailyLimit.toLocaleString()}회 (${usagePercent}%)\n`;
    report += `• 활성 사용자: ${dbData.activeUsers}명\n`;

    // 상위 사용자
    if (dbData.topUsers && dbData.topUsers.length > 0) {
      report += `• 상위 사용자:\n`;
      dbData.topUsers.slice(0, 3).forEach((user, index) => {
        report += `  ${index + 1}. ${user.ip.substring(0, 10)}... - ${user.daily}회\n`;
      });
    }
    report += '\n';
  }

  // 과도한 사용자 알림
  const heavyUsers = findHeavyUsers(stats);
  if (heavyUsers.length > 0) {
    report += `⚠️ **과도한 사용자 (2,000회/일 초과)**\n`;
    heavyUsers.forEach((user) => {
      report += `• ${user.ip.substring(0, 10)}... - ${user.total}회\n`;
    });
  }

  return report;
}

function findHeavyUsers(stats: Stats): HeavyUser[] {
  const userTotals = new Map<string, number>();

  // 모든 DB의 사용자별 사용량 합산
  for (const data of Object.values(stats.databases)) {
    const dbData = data;
    if (dbData.topUsers) {
      for (const user of dbData.topUsers) {
        const current = userTotals.get(user.ip) || 0;
        userTotals.set(user.ip, current + user.daily);
      }
    }
  }

  // 2,000회 이상 사용자 필터링
  return Array.from(userTotals.entries())
    .filter(([, total]) => total >= 2000)
    .map(([ip, total]) => ({ ip, total }))
    .sort((a, b) => b.total - a.total);
}

async function sendDiscordReport(webhookUrl: string, report: string) {
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: report,
        username: '사용량 리포트봇'
      })
    });
  } catch (error) {
    console.error('Discord 리포트 전송 실패:', error);
  }
}

// 월간 리포트 (매월 1일 실행 권장)
export async function POST() {
  const headersList = await headers();
  const adminToken = headersList.get('x-admin-token');

  if (adminToken !== process.env.ADMIN_TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    return NextResponse.json({ error: 'Discord webhook not configured' }, { status: 500 });
  }

  // 월간 리포트 생성 및 전송
  const report = `📅 **월간 사용량 리포트**\n` +
    `기간: ${new Date().toLocaleString('ko-KR', { month: 'long' })}\n` +
    `생성 시간: ${new Date().toLocaleString('ko-KR')}\n\n` +
    `⚠️ 월간 통계는 별도 데이터베이스 구축이 필요합니다.\n` +
    `현재는 일일 통계만 제공됩니다.`;

  await sendDiscordReport(webhookUrl, report);

  return NextResponse.json({
    success: true,
    message: 'Monthly report sent to Discord'
  });
}