/**
 * Global API Rate Limiter 테스트
 *
 * 다중 사용자 환경에서 API 요청 큐가 올바르게 작동하는지 검증
 */

import { GlobalAPIRateLimiter } from '@/lib/global-api-limiter';

describe('GlobalAPIRateLimiter', () => {
  let limiter: GlobalAPIRateLimiter;

  beforeEach(() => {
    limiter = new GlobalAPIRateLimiter();
  });

  describe('기본 기능', () => {
    test('WoRMS API 요청이 순차적으로 처리된다', async () => {
      const results: number[] = [];
      const startTime = Date.now();

      // 3개의 요청을 동시에 보냄
      const promises = [
        limiter.executeWoRMS(async () => {
          results.push(1);
          return 'result1';
        }),
        limiter.executeWoRMS(async () => {
          results.push(2);
          return 'result2';
        }),
        limiter.executeWoRMS(async () => {
          results.push(3);
          return 'result3';
        })
      ];

      const responses = await Promise.all(promises);
      const elapsed = Date.now() - startTime;

      // 결과 검증
      expect(responses).toEqual(['result1', 'result2', 'result3']);
      expect(results).toEqual([1, 2, 3]); // 순서대로 처리됨

      // 최소 2초 소요 (1초 지연 × 2회)
      expect(elapsed).toBeGreaterThanOrEqual(2000);
    }, 10000);

    test('CoL API 요청이 순차적으로 처리된다', async () => {
      const results: number[] = [];
      const startTime = Date.now();

      const promises = [
        limiter.executeCOL(async () => {
          results.push(1);
          return 'result1';
        }),
        limiter.executeCOL(async () => {
          results.push(2);
          return 'result2';
        }),
        limiter.executeCOL(async () => {
          results.push(3);
          return 'result3';
        })
      ];

      const responses = await Promise.all(promises);
      const elapsed = Date.now() - startTime;

      expect(responses).toEqual(['result1', 'result2', 'result3']);
      expect(results).toEqual([1, 2, 3]);

      // 최소 1.6초 소요 (800ms 지연 × 2회)
      expect(elapsed).toBeGreaterThanOrEqual(1600);
    }, 10000);

    test('WoRMS와 CoL은 독립적으로 처리된다', async () => {
      const wormsResults: number[] = [];
      const colResults: number[] = [];

      // WoRMS 2개, CoL 2개 동시 요청
      const promises = [
        limiter.executeWoRMS(async () => {
          wormsResults.push(1);
          return 'worms1';
        }),
        limiter.executeCOL(async () => {
          colResults.push(1);
          return 'col1';
        }),
        limiter.executeWoRMS(async () => {
          wormsResults.push(2);
          return 'worms2';
        }),
        limiter.executeCOL(async () => {
          colResults.push(2);
          return 'col2';
        })
      ];

      await Promise.all(promises);

      // 각 API는 독립적으로 순차 처리
      expect(wormsResults).toEqual([1, 2]);
      expect(colResults).toEqual([1, 2]);
    }, 10000);
  });

  describe('에러 처리', () => {
    test('API 호출 실패 시 에러가 전파된다', async () => {
      await expect(
        limiter.executeWoRMS(async () => {
          throw new Error('API Error');
        })
      ).rejects.toThrow('API Error');
    });

    test('한 요청의 에러가 다른 요청에 영향을 주지 않는다', async () => {
      const promises = [
        limiter.executeWoRMS(async () => 'success1'),
        limiter.executeWoRMS(async () => {
          throw new Error('Failed');
        }),
        limiter.executeWoRMS(async () => 'success2')
      ];

      const results = await Promise.allSettled(promises);

      expect(results[0].status).toBe('fulfilled');
      expect((results[0] as PromiseFulfilledResult<string>).value).toBe('success1');

      expect(results[1].status).toBe('rejected');
      expect((results[1] as PromiseRejectedResult).reason.message).toBe('Failed');

      expect(results[2].status).toBe('fulfilled');
      expect((results[2] as PromiseFulfilledResult<string>).value).toBe('success2');
    }, 10000);
  });

  describe('DoS 방지', () => {
    test('큐 길이가 MAX_QUEUE_LENGTH를 초과하면 거부된다', async () => {
      // 1001개의 요청을 빠르게 추가 (MAX_QUEUE_LENGTH = 1000)
      const promises: Promise<string>[] = [];

      for (let i = 0; i < 1001; i++) {
        promises.push(
          limiter.executeWoRMS(async () => {
            await new Promise(resolve => setTimeout(resolve, 100));
            return `result${i}`;
          })
        );
      }

      const results = await Promise.allSettled(promises);

      // 일부 요청은 거부되어야 함
      const rejected = results.filter(r => r.status === 'rejected');
      expect(rejected.length).toBeGreaterThan(0);

      // 거부된 요청은 적절한 에러 메시지를 가져야 함
      const rejectedReason = (rejected[0] as PromiseRejectedResult).reason;
      expect(rejectedReason.message).toContain('서버가 현재 많은 요청을 처리 중입니다');
    }, 30000);
  });

  describe('통계 및 모니터링', () => {
    test('통계가 올바르게 수집된다', async () => {
      // 초기 상태
      let stats = limiter.getStats();
      expect(stats.worms.totalProcessed).toBe(0);
      expect(stats.worms.queueLength).toBe(0);

      // 3개 요청
      await Promise.all([
        limiter.executeWoRMS(async () => 'r1'),
        limiter.executeWoRMS(async () => 'r2'),
        limiter.executeWoRMS(async () => 'r3')
      ]);

      // 통계 확인
      stats = limiter.getStats();
      expect(stats.worms.totalProcessed).toBe(3);
      expect(stats.worms.queueLength).toBe(0); // 모두 처리됨
      expect(stats.worms.averageWaitTime).toBeGreaterThan(0);
    }, 10000);

    test('대기 시간을 올바르게 계산한다', async () => {
      // 큐에 10개 추가 (처리하지 않고)
      const promises: Promise<string>[] = [];
      for (let i = 0; i < 10; i++) {
        promises.push(
          limiter.executeWoRMS(async () => {
            await new Promise(resolve => setTimeout(resolve, 50));
            return `r${i}`;
          })
        );
      }

      // 큐가 쌓인 상태에서 대기 시간 확인
      await new Promise(resolve => setTimeout(resolve, 100));
      const waitTime = limiter.getEstimatedWaitTime('worms');

      // 남은 큐 × 1초 지연 (대략적으로)
      expect(waitTime).toBeGreaterThan(0);

      // 모든 요청 완료 대기
      await Promise.all(promises);
    }, 15000);

    test('큐 메시지가 적절하게 생성된다', async () => {
      // 큐가 비어있을 때
      expect(limiter.getQueueMessage('worms')).toBeNull();

      // 큐에 많은 요청이 있을 때
      const promises: Promise<string>[] = [];
      for (let i = 0; i < 50; i++) {
        promises.push(
          limiter.executeWoRMS(async () => {
            await new Promise(resolve => setTimeout(resolve, 50));
            return `r${i}`;
          })
        );
      }

      await new Promise(resolve => setTimeout(resolve, 100));
      const message = limiter.getQueueMessage('worms');

      if (message) {
        expect(message).toContain('WoRMS');
        expect(message).toContain('대기');
      }

      await Promise.all(promises);
    }, 30000);
  });

  describe('동시성 테스트', () => {
    test('다중 사용자 시뮬레이션 (10명, 각 5개 요청)', async () => {
      const userCount = 10;
      const requestsPerUser = 5;
      const totalRequests = userCount * requestsPerUser;

      const allPromises: Promise<string>[] = [];
      const processedOrder: number[] = [];

      // 10명의 사용자가 각각 5개씩 요청
      for (let userId = 0; userId < userCount; userId++) {
        for (let reqId = 0; reqId < requestsPerUser; reqId++) {
          const requestNum = userId * requestsPerUser + reqId;
          allPromises.push(
            limiter.executeWoRMS(async () => {
              processedOrder.push(requestNum);
              return `user${userId}-req${reqId}`;
            }, `user${userId}`)
          );
        }
      }

      const startTime = Date.now();
      const results = await Promise.all(allPromises);
      const elapsed = Date.now() - startTime;

      // 모든 요청이 성공
      expect(results.length).toBe(totalRequests);
      expect(processedOrder.length).toBe(totalRequests);

      // 순차 처리 확인 (첫 번째가 마지막보다 먼저 처리됨)
      expect(processedOrder[0]).toBeLessThan(processedOrder[processedOrder.length - 1]);

      // 최소 처리 시간 (49회 지연 × 1000ms)
      expect(elapsed).toBeGreaterThanOrEqual(49000);

      console.log(`\n[동시성 테스트] ${userCount}명 × ${requestsPerUser}개 = ${totalRequests}개 요청`);
      console.log(`처리 시간: ${(elapsed / 1000).toFixed(1)}초`);
      console.log(`초당 처리량: ${(totalRequests / (elapsed / 1000)).toFixed(2)}개/초`);
    }, 60000);

    test('WoRMS와 CoL 동시 처리 성능', async () => {
      const requestCount = 10;
      const wormsPromises: Promise<string>[] = [];
      const colPromises: Promise<string>[] = [];

      for (let i = 0; i < requestCount; i++) {
        wormsPromises.push(
          limiter.executeWoRMS(async () => `worms${i}`)
        );
        colPromises.push(
          limiter.executeCOL(async () => `col${i}`)
        );
      }

      const startTime = Date.now();

      const [wormsResults, colResults] = await Promise.all([
        Promise.all(wormsPromises),
        Promise.all(colPromises)
      ]);

      const elapsed = Date.now() - startTime;

      expect(wormsResults.length).toBe(requestCount);
      expect(colResults.length).toBe(requestCount);

      // 독립적으로 처리되므로 WoRMS만의 시간보다 약간 더 걸림
      // (WoRMS: 9초, CoL: 7.2초 → 약 9초 정도)
      expect(elapsed).toBeGreaterThanOrEqual(9000);
      expect(elapsed).toBeLessThan(12000);

      console.log(`\n[독립 처리] WoRMS ${requestCount}개 + CoL ${requestCount}개 동시 처리`);
      console.log(`처리 시간: ${(elapsed / 1000).toFixed(1)}초`);
    }, 20000);
  });

  describe('엣지 케이스', () => {
    test('빈 큐에서 통계 조회', () => {
      const stats = limiter.getStats();
      expect(stats.worms.queueLength).toBe(0);
      expect(stats.worms.processing).toBe(false);
      expect(stats.worms.totalProcessed).toBe(0);
      expect(stats.worms.averageWaitTime).toBe(0);
    });

    test('매우 빠른 API 호출도 지연이 적용된다', async () => {
      const startTime = Date.now();

      await Promise.all([
        limiter.executeWoRMS(async () => 'fast1'), // 즉시 반환
        limiter.executeWoRMS(async () => 'fast2')  // 즉시 반환
      ]);

      const elapsed = Date.now() - startTime;

      // API는 빠르지만 지연은 적용됨
      expect(elapsed).toBeGreaterThanOrEqual(1000);
    }, 5000);

    test('cleanup 메서드가 정상 작동한다', () => {
      limiter.cleanup();
      const stats = limiter.getStats();

      // cleanup 후에도 정상 작동
      expect(stats.worms).toBeDefined();
      expect(stats.col).toBeDefined();
    });
  });
});
