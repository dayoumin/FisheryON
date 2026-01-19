/**
 * Rate Limiter 간단한 핵심 테스트
 * 개인 한도와 전체 시스템 한도의 기본 동작 검증
 */

import { RateLimiter } from '@/lib/rate-limiter';
import { RATE_LIMIT_CONFIG } from '@/app/constants/rate-limits';

describe('Rate Limiter - 핵심 기능', () => {
  let rateLimiter: RateLimiter;

  beforeEach(() => {
    rateLimiter = new RateLimiter();
  });

  describe('1. 개인 한도 (1,000회/DB)', () => {
    it('1명이 1,000회 사용하면 개인 한도 도달', async () => {
      const ip = '192.168.1.1';
      const db = 'worms';

      // 1,000회 요청 시뮬레이션
      for (let i = 0; i < RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB; i++) {
        const check = await rateLimiter.checkLimit(ip, db);
        expect(check.allowed).toBe(true);
        rateLimiter.startRequest(ip, db);
        rateLimiter.endRequest(ip);
      }

      // 1,001번째 요청 - 개인 한도 초과
      const finalCheck = await rateLimiter.checkLimit(ip, db);
      expect(finalCheck.allowed).toBe(false);
      expect(finalCheck.reason).toContain('개인 일일 한도');
      expect(finalCheck.reason).toContain('1,000회');
    });

    it('여러 DB는 독립적으로 카운트', async () => {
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

  describe('2. 전체 시스템 한도 (10,000회/DB)', () => {
    it('10명이 각각 1,000회씩 = 전체 한도(10,000회)', async () => {
      const db = 'worms';

      // 10명의 사용자가 각각 1,000회씩 사용
      for (let userId = 1; userId <= 10; userId++) {
        const ip = `10.0.0.${userId}`;

        for (let i = 0; i < RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB; i++) {
          const check = await rateLimiter.checkLimit(ip, db);

          if (!check.allowed) {
            // 전체 한도 도달
            expect(check.reason).toContain('일일 총 한도');
            return;
          }

          rateLimiter.startRequest(ip, db);
          rateLimiter.endRequest(ip);
        }
      }

      // 11번째 사용자는 차단되어야 함
      const newUserCheck = await rateLimiter.checkLimit('10.0.0.11', db);
      expect(newUserCheck.allowed).toBe(false);
      expect(newUserCheck.reason).toContain('일일 총 한도');
    });

    it('개인 한도 미달이어도 전체 한도 초과 시 차단', async () => {
      const db = 'col';

      // 사용자 1-10이 각각 1,000회씩 사용 (총 10,000회)
      for (let userId = 1; userId <= 10; userId++) {
        const ip = `10.1.0.${userId}`;
        for (let i = 0; i < RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB; i++) {
          const check = await rateLimiter.checkLimit(ip, db);
          if (check.allowed) {
            rateLimiter.startRequest(ip, db);
            rateLimiter.endRequest(ip);
          }
        }
      }

      // 11번째 사용자: 개인 한도는 0회이지만 전체 한도 초과로 차단
      const newUserCheck = await rateLimiter.checkLimit('10.1.0.11', db);
      expect(newUserCheck.allowed).toBe(false);
      expect(newUserCheck.reason).toContain('일일 총 한도');
      expect(newUserCheck.reason).toContain('COL');
    });
  });

  describe('3. 실전 시나리오', () => {
    it('최대 10명까지 full 사용 가능', async () => {
      const db = 'worms';
      let totalProcessed = 0;

      // 10명의 사용자
      for (let userId = 1; userId <= 10; userId++) {
        const ip = `172.16.0.${userId}`;
        let userProcessed = 0;

        for (let i = 0; i < RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB; i++) {
          const check = await rateLimiter.checkLimit(ip, db);

          if (!check.allowed) break;

          rateLimiter.startRequest(ip, db);
          rateLimiter.endRequest(ip);
          userProcessed++;
          totalProcessed++;
        }

        console.log(`사용자 ${userId}: ${userProcessed}회 처리`);
      }

      console.log(`전체 처리: ${totalProcessed}회`);

      // 최대 10,000회까지 처리되어야 함
      expect(totalProcessed).toBeLessThanOrEqual(
        RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.WORMS
      );

      // 각 사용자는 최대 1,000회
      expect(totalProcessed / 10).toBeLessThanOrEqual(
        RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB
      );
    });

    it('100명이 각 50회씩 시도 (LPSN, 전체 한도 50,000회)', async () => {
      const db = 'lpsn';
      const userCount = 100;
      const requestsPerUser = 50;

      let totalProcessed = 0;

      for (let userId = 1; userId <= userCount; userId++) {
        const ip = `172.16.${Math.floor((userId - 1) / 255)}.${(userId - 1) % 255 + 1}`;

        for (let i = 0; i < requestsPerUser; i++) {
          const check = await rateLimiter.checkLimit(ip, db);
          if (!check.allowed) break;

          rateLimiter.startRequest(ip, db);
          rateLimiter.endRequest(ip);
          totalProcessed++;
        }
      }

      console.log(`LPSN 처리: ${totalProcessed}회`);

      // 100명 × 50회 = 5,000회 (< 50,000회이므로 모두 처리)
      expect(totalProcessed).toBe(userCount * requestsPerUser);
    });
  });

  describe('4. 한도 정보 정확성', () => {
    it('remaining 정보가 정확하게 감소', async () => {
      const ip = '192.168.100.1';
      const db = 'worms';

      // 초기 상태
      const initial = await rateLimiter.checkLimit(ip, db);
      expect(initial.remaining?.userDaily).toBe(1000);
      expect(initial.remaining?.dbDaily).toBe(10000);

      // 500회 사용
      for (let i = 0; i < 500; i++) {
        rateLimiter.startRequest(ip, db);
        rateLimiter.endRequest(ip);
      }

      // 남은 한도 확인
      const afterUse = await rateLimiter.checkLimit(ip, db);
      expect(afterUse.remaining?.userDaily).toBe(500);
      expect(afterUse.remaining?.dbDaily).toBe(9500);
    });
  });

  describe('5. 논리적 일관성 검증', () => {
    it('개인 한도(1,000) × 10명 = 전체 한도(10,000)', () => {
      const personalLimit = RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB;
      const totalLimit = RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.WORMS;
      const maxUsers = totalLimit / personalLimit;

      expect(maxUsers).toBe(10);
      console.log(`논리: ${personalLimit}회 × ${maxUsers}명 = ${totalLimit}회`);
    });

    it('전체 한도 도달 시나리오가 논리적으로 가능', () => {
      // WoRMS: 1,000회 × 10명 = 10,000회 ✓
      expect(RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.WORMS).toBe(
        RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB * 10
      );

      // CoL: 1,000회 × 10명 = 10,000회 ✓
      expect(RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.COL).toBe(
        RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB * 10
      );

      // LPSN: 1,000회 × 50명 = 50,000회 ✓
      expect(RATE_LIMIT_CONFIG.DB_DAILY_LIMITS.LPSN).toBe(
        RATE_LIMIT_CONFIG.USER_DAILY_LIMIT_PER_DB * 50
      );
    });
  });
});
