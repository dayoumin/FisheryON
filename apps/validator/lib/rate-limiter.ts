// Rate Limiting 설정 및 관리
import { RATE_LIMIT_CONFIG } from '@/app/constants/rate-limits';

const RATE_LIMITS = RATE_LIMIT_CONFIG;
const DAY_IN_MS = 24 * 60 * 60 * 1000; // 86400000

type Database = 'worms' | 'col' | 'lpsn';

// 메모리 저장소 (프로덕션에서는 Redis 권장)
export class RateLimiter {
  private requests = new Map<string, {
    concurrent: number;
    daily: {
      worms: { count: number; resetAt: number };
      col: { count: number; resetAt: number };
      lpsn: { count: number; resetAt: number };
    };
  }>();
  
  private dailyTotal = {
    worms: { count: 0, date: new Date().toDateString() },
    col: { count: 0, date: new Date().toDateString() },
    lpsn: { count: 0, date: new Date().toDateString() }
  };

  // DB별 일일 사용량 체크 (날짜 변경 시 리셋)
  private checkDailyReset() {
    const today = new Date().toDateString();
    const databases: Database[] = ['worms', 'col', 'lpsn'];
    
    databases.forEach(db => {
      if (today !== this.dailyTotal[db].date) {
        this.dailyTotal[db] = { count: 0, date: today };
      }
    });
  }

  async checkLimit(ip: string, database: Database): Promise<{
    allowed: boolean;
    reason?: string;
    remaining?: {
      concurrent: number;
      userDaily: number;
      dbDaily: number;
    };
  }> {
    this.checkDailyReset();
    const now = Date.now();
    const dbLimit = RATE_LIMITS.DB_DAILY_LIMITS[database.toUpperCase() as keyof typeof RATE_LIMITS.DB_DAILY_LIMITS];
    
    // 디버깅용 로깅
    if (process.env.NODE_ENV === 'development') {
      console.log(`[RateLimiter] Checking ${database} limit for IP: ${ip.substring(0, 10)}...`);
      console.log(`[RateLimiter] ${database} daily total: ${this.dailyTotal[database].count}/${dbLimit}`);
    }
    
    // 전체 DB 사용량 알림 (80%, 95%만 - 정말 중요한 경우만)
    if (this.dailyTotal[database].count === Math.floor(dbLimit * 0.8)) {
      this.sendDiscordNotification(
        `⚠️ **${database.toUpperCase()} 전체 사용량 80% 도달**\n` +
        `사용량: ${this.dailyTotal[database].count.toLocaleString()}/${dbLimit.toLocaleString()}회\n` +
        `남은 한도: ${(dbLimit - this.dailyTotal[database].count).toLocaleString()}회\n` +
        `시간: ${new Date().toLocaleString('ko-KR')}`
      );
    } else if (this.dailyTotal[database].count === Math.floor(dbLimit * 0.95)) {
      this.sendDiscordNotification(
        `🚨 **${database.toUpperCase()} 전체 사용량 95% 도달 - 서비스 중단 임박**\n` +
        `사용량: ${this.dailyTotal[database].count.toLocaleString()}/${dbLimit.toLocaleString()}회\n` +
        `남은 한도: ${(dbLimit - this.dailyTotal[database].count).toLocaleString()}회만 남음!\n` +
        `시간: ${new Date().toLocaleString('ko-KR')}`
      );
    }

    // DB별 일일 총 한도 체크
    if (this.dailyTotal[database].count >= dbLimit) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      const resetTime = tomorrow.toLocaleString('ko-KR', {
        month: 'long',
        day: 'numeric',
        weekday: 'long'
      });

      // Discord 알림 전송
      this.sendDiscordNotification(
        `🚨 **${database.toUpperCase()} 일일 한도 초과 알림**\n` +
        `${database.toUpperCase()} 일일 제공량(${dbLimit.toLocaleString()}회)이 모두 소진되었습니다.\n` +
        `시간: ${new Date().toLocaleString('ko-KR')}\n` +
        `다음 리셋: ${resetTime}`
      );

      return {
        allowed: false,
        reason: RATE_LIMITS.MESSAGES.DB_DAILY(database.toUpperCase(), dbLimit)
      };
    }

    // IP별 사용량 가져오기
    let userLimits = this.requests.get(ip);
    if (!userLimits) {
      userLimits = {
        concurrent: 0,
        daily: {
          worms: { count: 0, resetAt: now + DAY_IN_MS },
          col: { count: 0, resetAt: now + DAY_IN_MS },
          lpsn: { count: 0, resetAt: now + DAY_IN_MS }
        }
      };
      this.requests.set(ip, userLimits);
    }

    // 시간 경과 시 리셋
    if (now > userLimits.daily[database].resetAt) {
      userLimits.daily[database] = { count: 0, resetAt: now + DAY_IN_MS };
    }

    // 동시 요청 체크
    if (userLimits.concurrent >= RATE_LIMITS.CONCURRENT_REQUESTS) {
      console.log(`[RateLimiter] Concurrent limit exceeded for ${ip.substring(0, 10)}... (${userLimits.concurrent}/${RATE_LIMITS.CONCURRENT_REQUESTS})`);
      return {
        allowed: false,
        reason: RATE_LIMITS.MESSAGES.CONCURRENT
      };
    }

    // 사용자별 DB별 일일 한도 체크 (1,000회)
    if (userLimits.daily[database].count >= RATE_LIMITS.USER_DAILY_LIMIT_PER_DB) {
      const resetTime = new Date(userLimits.daily[database].resetAt).toLocaleString('ko-KR');
      return {
        allowed: false,
        reason: RATE_LIMITS.MESSAGES.USER_DB_DAILY(database.toUpperCase()) + ` ${resetTime} 이후에 다시 이용 가능합니다.`
      };
    }

    // 과도한 사용은 로그만 남기고 Discord 알림은 제거 (관리자 페이지에서 확인)
    if (userLimits.daily[database].count === 1500 || userLimits.daily[database].count === 2500) {
      console.log(`[RateLimiter] Heavy usage detected - IP: ${this.getIPBasicInfo(ip)}, DB: ${database}, Count: ${userLimits.daily[database].count}`);
    }


    // 모든 체크 통과
    return {
      allowed: true,
      remaining: {
        concurrent: RATE_LIMITS.CONCURRENT_REQUESTS - userLimits.concurrent,
        userDaily: RATE_LIMITS.USER_DAILY_LIMIT_PER_DB - userLimits.daily[database].count,
        dbDaily: dbLimit - this.dailyTotal[database].count
      }
    };
  }

  // 요청 시작 시 호출
  startRequest(ip: string, database: Database) {
    const userLimits = this.requests.get(ip)!;
    userLimits.concurrent++;
    userLimits.daily[database].count++;
    this.dailyTotal[database].count++;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`[RateLimiter] ${database} request started for ${ip.substring(0, 10)}... (concurrent: ${userLimits.concurrent})`);
    }
  }

  // 요청 완료 시 호출
  endRequest(ip: string) {
    const userLimits = this.requests.get(ip);
    if (userLimits && userLimits.concurrent > 0) {
      userLimits.concurrent--;
      
      if (process.env.NODE_ENV === 'development') {
        console.log(`[RateLimiter] Request ended for ${ip.substring(0, 10)}... (concurrent: ${userLimits.concurrent})`);
      }
    }
  }

  // 현재 상태 조회 (관리자용)
  getStats() {
    const now = Date.now();
    const databases: Database[] = ['worms', 'col', 'lpsn'];
    const stats: {
      databases: Record<Database, {
        dailyTotal: number;
        dailyLimit: number;
        activeUsers: number;
        topUsers: Array<{
          ip: string;
          concurrent: number;
          daily: number;
        }>;
      }>;
    } = {
      databases: {
        worms: { dailyTotal: 0, dailyLimit: RATE_LIMITS.DB_DAILY_LIMITS.WORMS, activeUsers: 0, topUsers: [] },
        lpsn: { dailyTotal: 0, dailyLimit: RATE_LIMITS.DB_DAILY_LIMITS.LPSN, activeUsers: 0, topUsers: [] },
        col: { dailyTotal: 0, dailyLimit: RATE_LIMITS.DB_DAILY_LIMITS.COL, activeUsers: 0, topUsers: [] }
      }
    };

    databases.forEach(db => {
      const activeUsers = Array.from(this.requests.entries())
        .filter(([, limits]) => limits.daily[db].count > 0 && limits.daily[db].resetAt > now)
        .map(([ip, limits]) => ({
          ip: ip.substring(0, 6) + '***',
          concurrent: limits.concurrent,
          daily: limits.daily[db].count
        }));

      stats.databases[db] = {
        dailyTotal: this.dailyTotal[db].count,
        dailyLimit: RATE_LIMITS.DB_DAILY_LIMITS[db.toUpperCase() as keyof typeof RATE_LIMITS.DB_DAILY_LIMITS],
        activeUsers: activeUsers.length,
        topUsers: activeUsers.sort((a, b) => b.daily - a.daily).slice(0, 5)
      };
    });

    return stats;
  }

  // 메모리 정리 (1시간마다 실행)
  cleanup() {
    const now = Date.now();
    const entries = Array.from(this.requests.entries());
    for (const [ip, limits] of entries) {
      // 모든 DB의 리셋 시간이 24시간 지났는지 확인
      const allExpired = limits.daily.worms.resetAt < now - DAY_IN_MS &&
                        limits.daily.col.resetAt < now - DAY_IN_MS &&
                        limits.daily.lpsn.resetAt < now - DAY_IN_MS;
      
      if (allExpired) {
        this.requests.delete(ip);
      }
    }
  }

  // IP 기본 정보 포맷팅
  private getIPBasicInfo(ip: string): string {
    // IPv4 vs IPv6 구분
    const isIPv6 = ip.includes(':');

    if (isIPv6) {
      // IPv6는 앞 3블록만 표시
      const blocks = ip.split(':').slice(0, 3);
      return `${blocks.join(':')}:***`;
    } else {
      // IPv4는 앞 2옥텟만 표시
      const octets = ip.split('.');
      if (octets.length === 4) {
        return `${octets[0]}.${octets[1]}.***.***`;
      }
    }

    // 기본: 앞 10글자만 표시
    return ip.substring(0, 10) + '***';
  }

  // 사용 패턴 분석 (향후 사용 예정)
  // private analyzeUsagePattern(ip: string): string {
  //   const userLimits = this.requests.get(ip);
  //   if (!userLimits) return '알 수 없음';

  //   const totalDaily = userLimits.daily.worms.count +
  //                     userLimits.daily.col.count +
  //                     userLimits.daily.lpsn.count;

  //   if (totalDaily < 50) return '일반 사용자';
  //   if (totalDaily < 500) return '활발한 연구자';
  //   if (totalDaily < 1500) return '대량 처리 사용자';
  //   return '매우 활발한 사용자';
  // }

  // Discord 알림 전송
  private async sendDiscordNotification(message: string) {
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
    if (!webhookUrl) return;

    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: message,
          username: '학명 검증기 알림봇'
        })
      });
    } catch (error) {
      console.error('Discord 알림 전송 실패:', error);
    }
  }
}

// 싱글톤 인스턴스
export const rateLimiter = new RateLimiter();

// 정리 작업 스케줄링
if (typeof window === 'undefined') {
  setInterval(() => rateLimiter.cleanup(), 3600000); // 1시간마다
}