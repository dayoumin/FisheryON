/**
 * Cloudflare Cron: 매일 자동 연구동향 수집 및 이메일 전송
 *
 * 설정: wrangler.toml에 추가
 * [triggers]
 * crons = ["0 9 * * *"]  # 매일 오전 9시 (KST)
 *
 * GET /api/cron/daily-trends
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/app/db/client';
import { emailSubscriptions } from '@/app/db/schema';
import { eq } from 'drizzle-orm';
import { collectBatch } from '@/app/services/trends/multi-source-collector';
import { sendTrendsEmail } from '@/app/lib/email';
import type { TrendEmailData } from '@/app/lib/email';

export const runtime = 'edge';

/**
 * Cloudflare Cron에서 호출
 */
export async function GET(request: NextRequest) {
  try {
    // Cron Secret 검증 (보안)
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    console.log('[Cron] Starting daily trends collection and email...');

    // 1. 활성 구독자 조회 (daily frequency)
    const activeSubscriptions = await db
      .select()
      .from(emailSubscriptions)
      .where(eq(emailSubscriptions.enabled, true));

    const dailySubscriptions = activeSubscriptions.filter(
      (sub) => sub.frequency === 'daily'
    );

    if (dailySubscriptions.length === 0) {
      console.log('[Cron] No daily subscriptions found');
      return NextResponse.json({
        success: true,
        message: 'No daily subscriptions',
        processed: 0,
      });
    }

    console.log(`[Cron] Found ${dailySubscriptions.length} daily subscriptions`);

    // 2. 각 구독자별로 동향 수집 및 이메일 전송
    const results = await Promise.allSettled(
      dailySubscriptions.map(async (sub) => {
        try {
          // 키워드 파싱
          const keywords = sub.customKeywords
            ? JSON.parse(sub.customKeywords)
            : [];

          if (keywords.length === 0) {
            console.log(`[Cron] No keywords for ${sub.email}`);
            return { email: sub.email, status: 'skipped', reason: 'no keywords' };
          }

          // 최근 1일 동향 수집
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const fromDate = yesterday.toISOString().split('T')[0];

          const collectResults = await collectBatch(keywords, {
            fromDate,
            limit: 10,
          });

          // 모든 결과 병합
          const allTrends = collectResults.flatMap((r) => r.trends);

          // 이메일 데이터 생성
          const emailData: TrendEmailData = {
            to: sub.email,
            trends: allTrends.map((t) => ({
              title: t.title,
              url: t.url,
              authors: t.authors,
              journal: t.journal,
              publicationYear: t.publicationYear,
              matchedKeywords: t.matchedKeywords,
            })),
            keywords,
            frequency: 'daily',
          };

          // 이메일 전송
          const sent = await sendTrendsEmail(emailData);

          if (sent) {
            // lastSentAt 업데이트
            await db
              .update(emailSubscriptions)
              .set({ lastSentAt: new Date().toISOString() })
              .where(eq(emailSubscriptions.id, sub.id));

            console.log(`[Cron] Email sent to ${sub.email} (${allTrends.length} trends)`);
            return { email: sub.email, status: 'sent', trends: allTrends.length };
          } else {
            console.error(`[Cron] Failed to send email to ${sub.email}`);
            return { email: sub.email, status: 'failed', reason: 'email send failed' };
          }
        } catch (error) {
          console.error(`[Cron] Error processing ${sub.email}:`, error);
          return {
            email: sub.email,
            status: 'error',
            reason: error instanceof Error ? error.message : 'unknown',
          };
        }
      })
    );

    // 3. 결과 집계
    const processed = results.length;
    const successful = results.filter(
      (r) => r.status === 'fulfilled' && r.value.status === 'sent'
    ).length;
    const failed = results.filter(
      (r) => r.status === 'rejected' || (r.status === 'fulfilled' && r.value.status !== 'sent')
    ).length;

    console.log(`[Cron] Completed: ${successful} sent, ${failed} failed`);

    return NextResponse.json({
      success: true,
      processed,
      successful,
      failed,
      results: results.map((r) =>
        r.status === 'fulfilled' ? r.value : { status: 'error' }
      ),
    });
  } catch (error) {
    console.error('[Cron] Daily trends error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * 수동 테스트용 (POST)
 */
export async function POST(request: NextRequest) {
  // 개발 환경에서만 허용
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  }

  return GET(request);
}
