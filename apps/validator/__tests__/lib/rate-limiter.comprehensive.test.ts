/**
 * Rate Limiter 종합 테스트
 * 개인 한도와 전체 시스템 한도의 상호작용 검증
 */

import { RateLimiter } from '@/lib/rate-limiter';
import { RATE_LIMIT_CONFIG } from '@/app/constants/rate-limits';

describe('Rate Limiter - 개인 한도 vs 전체 한도', () => {
  let rateLimiter: RateLimiter;

  beforeEach(() => {
    rateLimiter = new RateLimiter();
  });

  describe('개인 한도 (USER_DAILY_LIMIT_PER_DB)', () => {
    it('1명이 1,000회 사용하면 개인 한도 도달', async () => {
      const ip = '192.168.1.1';
      const db = 'worms';

      // 1,000회 요청 시뮬레이션
      for (let i = 0; i < RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB; i++) {
        const check = await rateLimiter.checkLimit(ip, db);
        expect(check.allowed).toBe(true);
        rateLimiter.startRequest(ip, db);
        rateLimiter.endRequest(ip); // 동시 요청 수 감소
      }

      // 1,001번째 요청 - 개인 한도 초과
      const finalCheck = await rateLimiter.checkLimit(ip, db);
      expect(finalCheck.allowed).toBe(false);
      expect(finalCheck.reason).toContain('개인 일일 한도');
      expect(finalCheck.reason).toContain('1,000회');
    });

    it('여러 DB는 독립적으로 카운트됨', async () => {
      const ip = '192.168.1.2';

      // WoRMS 1,000회
      for (let i = 0; i < RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB; i++) {
        const check = await rateLimiter.checkLimit(ip, 'worms');
        expect(check.allowed).toBe(true);
        rateLimiter.startRequest(ip, 'worms');
        rateLimiter.endRequest(ip);
      }

      // WoRMS 초과 확인
      const wormsCheck = await rateLimiter.checkLimit(ip, 'worms');
      expect(wormsCheck.allowed).toBe(false);

      // CoL은 여전히 사용 가능
      const colCheck = await rateLimiter.checkLimit(ip, 'col');
      expect(colCheck.allowed).toBe(true);
    });
  });

  describe('전체 시스템 한도 (DB_DAILY_LIMITS)', () => {
    it('10명이 각각 1,000회씩 사용하면 전체 한도(10,000회) 도달', async () => {
      const db = 'worms';
      const userCount = 10;

      // 10명의 사용자가 각각 1,000회씩 사용
      for (let userId = 1; userId <= userCount; userId++) {
        const ip = `192.168.1.${userId}`;

        for (let i = 0; i < RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB; i++) {
          const check = await rateLimiter.checkLimit(ip, db);

          if (!check.allowed) {
            // 전체 한도 도달
            expect(check.reason).toContain('일일 총 한도');
            expect(check.reason).toContain('10,000');
            return; // 테스트 성공
          }

          rateLimiter.startRequest(ip, db);
          rateLimiter.endRequest(ip);
        }
      }

      // 11번째 사용자는 차단되어야 함
      const newUserIp = '192.168.1.11';
      const newUserCheck = await rateLimiter.checkLimit(newUserIp, db);
      expect(newUserCheck.allowed).toBe(false);
      expect(newUserCheck.reason).toContain('일일 총 한도');
    });

    it('개인 한도 미달이어도 전체 한도 초과 시 차단', async () => {
      const db = 'worms';

      // 사용자 1-10이 각각 1,000회씩 사용 (총 10,000회)
      for (let userId = 1; userId <= 10; userId++) {
        const ip = `192.168.2.${userId}`;
        for (let i = 0; i < RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB; i++) {
          const check = await rateLimiter.checkLimit(ip, db);
          if (check.allowed) {
            rateLimiter.startRequest(ip, db);
          }
        }
      }

      // 11번째 사용자: 개인 한도는 0회이지만 전체 한도 초과로 차단
      const newUserIp = '192.168.2.11';
      const check = await rateLimiter.checkLimit(newUserIp, db);

      expect(check.allowed).toBe(false);
      expect(check.reason).toContain('일일 총 한도');
      expect(check.reason).toContain('WoRMS');
    });
  });

  describe('실제 사용 시나리오', () => {
    it('5명이 균등하게 사용 (각 2,000회 요청 시도)', async () => {
      const db = 'col';
      const userCount = 5;

      const results = {
        totalProcessed: 0,
        userProcessed: [] as number[],
        blockedByPersonalLimit: 0,
        blockedByTotalLimit: 0,
      };

      for (let userId = 1; userId <= userCount; userId++) {
        const ip = `10.0.0.${userId}`;
        let processed = 0;

        // 각 사용자가 2,000회 시도
        for (let i = 0; i < 2000; i++) {
          const check = await rateLimiter.checkLimit(ip, db);

          if (!check.allowed) {
            if (check.reason?.includes('개인')) {
              results.blockedByPersonalLimit++;
            } else if (check.reason?.includes('총')) {
              results.blockedByTotalLimit++;
            }
            break;
          }

          rateLimiter.startRequest(ip, db);
          processed++;
          results.totalProcessed++;
        }

        results.userProcessed.push(processed);
      }

      // 검증
      console.log('테스트 결과:', results);

      // 전체 처리량은 10,000회를 초과할 수 없음
      expect(results.totalProcessed).toBeLessThanOrEqual(
        RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.COL
      );

      // 각 사용자는 최대 1,000회까지만 처리
      results.userProcessed.forEach(count => {
        expect(count).toBeLessThanOrEqual(
          RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB
        );
      });
    });

    it('대량 사용자 시나리오: 100명이 각 50회씩 시도', async () => {
      const db = 'lpsn';
      const userCount = 100;
      const requestsPerUser = 50;

      let totalProcessed = 0;
      let blockedUsers = 0;

      for (let userId = 1; userId <= userCount; userId++) {
        const ip = `172.16.${Math.floor((userId - 1) / 255)}.${(userId - 1) % 255 + 1}`;

        for (let i = 0; i < requestsPerUser; i++) {
          const check = await rateLimiter.checkLimit(ip, db);

          if (!check.allowed) {
            blockedUsers++;
            break;
          }

          rateLimiter.startRequest(ip, db);
          totalProcessed++;
        }
      }

      console.log(`처리: ${totalProcessed}회, 차단된 사용자: ${blockedUsers}명`);

      // LPSN 전체 한도는 50,000회
      expect(totalProcessed).toBeLessThanOrEqual(
        RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.LPSN
      );

      // 모든 사용자가 처리될 수 있어야 함 (100명 × 50회 = 5,000회 < 50,000회)
      expect(totalProcessed).toBe(userCount * requestsPerUser);
      expect(blockedUsers).toBe(0);
    });
  });

  describe('한도 정보 정확성', () => {
    it('remaining 정보가 정확하게 감소', async () => {
      const ip = '192.168.100.1';
      const db = 'worms';

      // 초기 상태
      const initial = await rateLimiter.checkLimit(ip, db);
      expect(initial.allowed).toBe(true);
      expect(initial.remaining?.userDaily).toBe(1000);
      expect(initial.remaining?.dbDaily).toBe(10000);

      // 500회 사용
      for (let i = 0; i < 500; i++) {
        rateLimiter.startRequest(ip, db);
      }

      // 남은 한도 확인
      const afterUse = await rateLimiter.checkLimit(ip, db);
      expect(afterUse.allowed).toBe(true);
      expect(afterUse.remaining?.userDaily).toBe(500);
      expect(afterUse.remaining?.dbDaily).toBe(9500);
    });
  });

  describe('에지 케이스', () => {
    it('정확히 한도에 도달한 경우', async () => {
      const ip = '10.10.10.10';
      const db = 'worms';
      const limit = RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB;

      // 정확히 1,000회
      for (let i = 0; i < limit; i++) {
        const check = await rateLimiter.checkLimit(ip, db);
        expect(check.allowed).toBe(true);
        rateLimiter.startRequest(ip, db);
      }

      // 1,000번째까지는 OK, 1,001번째부터 차단
      const check = await rateLimiter.checkLimit(ip, db);
      expect(check.allowed).toBe(false);
    });

    it('동시에 여러 DB 사용 시 각각 카운트', async () => {
      const ip = '10.20.30.40';

      // WoRMS 500회
      for (let i = 0; i < 500; i++) {
        rateLimiter.startRequest(ip, 'worms');
      }

      // CoL 300회
      for (let i = 0; i < 300; i++) {
        rateLimiter.startRequest(ip, 'col');
      }

      // LPSN 200회
      for (let i = 0; i < 200; i++) {
        rateLimiter.startRequest(ip, 'lpsn');
      }

      // 각 DB별 남은 한도 확인
      const wormsCheck = await rateLimiter.checkLimit(ip, 'worms');
      expect(wormsCheck.remaining?.userDaily).toBe(500);

      const colCheck = await rateLimiter.checkLimit(ip, 'col');
      expect(colCheck.remaining?.userDaily).toBe(700);

      const lpsnCheck = await rateLimiter.checkLimit(ip, 'lpsn');
      expect(lpsnCheck.remaining?.userDaily).toBe(800);
    });
  });
});
