// 배치 처리 및 동적 지연 시간 유틸리티

export interface BatchConfig {
  delay: number; // 밀리초
  batchSize: number;
  maxRetries: number;
  estimatedTime: number; // 분 단위
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  recommendations: string[];
  warnings: string[];
}

export interface ProcessingResult {
  success: boolean;
  processed: number;
  failed: number;
  errors: string[];
  actualTime: number; // 실제 소요 시간 (밀리초)
}

/**
 * 파일 크기와 데이터베이스에 따른 동적 배치 설정 계산
 */
export function calculateBatchConfig(
  itemCount: number,
  database: string,
  hasApiCredentials: boolean = false
): BatchConfig {
  // LPSN 데이터베이스 처리
  if (database === 'lpsn') {
    if (itemCount <= 50) {
      return {
        delay: 1000,
        batchSize: 10,
        maxRetries: 3,
        estimatedTime: Math.ceil(itemCount * 1.5 / 60),
        riskLevel: 'low',
        recommendations: [
          '웹 스크래핑으로 안전하게 처리',
          '1초 지연으로 서버 부담 최소화'
        ],
        warnings: []
      };
    } else if (itemCount <= 200) {
      if (hasApiCredentials) {
        return {
          delay: 500,
          batchSize: 20,
          maxRetries: 5,
          estimatedTime: Math.ceil(itemCount * 0.5 / 60),
          riskLevel: 'low',
          recommendations: [
            'LPSN API로 빠르고 안전한 처리',
            '차단 위험 없음'
          ],
          warnings: []
        };
      } else {
        return {
          delay: 3000,
          batchSize: 5,
          maxRetries: 3,
          estimatedTime: Math.ceil(itemCount * 3.5 / 60),
          riskLevel: 'medium',
          recommendations: [
            'LPSN API 계정 사용 강력 권장',
            '3초 지연으로 보수적 처리'
          ],
          warnings: ['웹 스크래핑 시 차단 위험 증가']
        };
      }
    } else if (itemCount <= 1000) {
      if (hasApiCredentials) {
        return {
          delay: 200,
          batchSize: 50,
          maxRetries: 5,
          estimatedTime: Math.ceil(itemCount * 0.3 / 60),
          riskLevel: 'medium',
          recommendations: [
            'LPSN API로 안전한 대량 처리',
            '필요시 배치 분할 처리'
          ],
          warnings: ['처리 시간이 다소 소요됨']
        };
      } else {
        return {
          delay: 10000,
          batchSize: 3,
          maxRetries: 3,
          estimatedTime: Math.ceil(itemCount * 10.5 / 60),
          riskLevel: 'high',
          recommendations: [
            'LPSN API 계정 필수',
            '200개씩 5번 분할 처리 권장',
            '10초 지연으로 차단 위험 최소화'
          ],
          warnings: [
            '웹 스크래핑은 차단 위험 매우 높음',
            '처리 시간이 매우 오래 걸림'
          ]
        };
      }
    } else {
      return {
        delay: 15000,
        batchSize: 1,
        maxRetries: 2,
        estimatedTime: Math.ceil(itemCount * 15.5 / 60),
        riskLevel: 'critical',
        recommendations: [
          '기관/연구용 API 계정 필수',
          '며칠에 걸쳐 분할 처리',
          '네트워크 관리자와 상의'
        ],
        warnings: [
          '일반 계정으로는 처리 불가능',
          '웹 스크래핑 시 즉시 차단 위험',
          '서버에 과부하 발생 가능'
        ]
      };
    }
  }

  // WoRMS나 다른 데이터베이스 처리 (상대적으로 관대함)
  if (itemCount <= 100) {
    return {
      delay: 1000,
      batchSize: 10,
      maxRetries: 3,
      estimatedTime: Math.ceil(itemCount * 1.2 / 60),
      riskLevel: 'low',
      recommendations: ['표준 속도로 안전하게 처리'],
      warnings: []
    };
  } else if (itemCount <= 500) {
    return {
      delay: 2000,
      batchSize: 10,
      maxRetries: 3,
      estimatedTime: Math.ceil(itemCount * 2.2 / 60),
      riskLevel: 'medium',
      recommendations: ['2초 지연으로 안전한 처리'],
      warnings: ['처리 시간이 다소 소요됨']
    };
  } else {
    return {
      delay: 3000,
      batchSize: 5,
      maxRetries: 3,
      estimatedTime: Math.ceil(itemCount * 3.2 / 60),
      riskLevel: 'high',
      recommendations: [
        '3초 지연으로 보수적 처리',
        '배치 분할 고려'
      ],
      warnings: ['긴 처리 시간 예상']
    };
  }
}

/**
 * 배치 처리용 지연 함수
 */
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 진행률 콜백과 함께 배치 처리 실행
 */
export async function processBatch<T, R>(
  items: T[],
  processor: (item: T) => Promise<R>,
  config: BatchConfig,
  onProgress?: (processed: number, total: number, currentItem?: T) => void
): Promise<ProcessingResult> {
  const startTime = Date.now();
  const errors: string[] = [];
  let processed = 0;
  let failed = 0;

  // 배치로 분할
  const batches = [];
  for (let i = 0; i < items.length; i += config.batchSize) {
    batches.push(items.slice(i, i + config.batchSize));
  }

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
    const batch = batches[batchIndex];
    
    // 배치 내 병렬 처리
    const batchPromises = batch.map(async (item) => {
      let retries = 0;
      while (retries <= config.maxRetries) {
        try {
          onProgress?.(processed, items.length, item);
          const result = await processor(item);
          processed++;
          return result;
        } catch (error) {
          retries++;
          if (retries > config.maxRetries) {
            failed++;
            errors.push(`처리 실패: ${error instanceof Error ? error.message : '알 수 없는 오류'}`);
            return null;
          }
          // 재시도 전 짧은 지연
          await delay(config.delay / 2);
        }
      }
    });

    // 배치 실행
    await Promise.all(batchPromises);

    // 배치 간 지연 (마지막 배치가 아닌 경우)
    if (batchIndex < batches.length - 1) {
      await delay(config.delay);
    }
  }

  const actualTime = Date.now() - startTime;

  return {
    success: failed === 0,
    processed,
    failed,
    errors,
    actualTime
  };
}

/**
 * 사용자 친화적인 시간 포맷팅
 */
export function formatEstimatedTime(minutes: number): string {
  if (minutes < 1) {
    return '1분 미만';
  } else if (minutes < 60) {
    return `약 ${Math.ceil(minutes)}분`;
  } else {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.ceil(minutes % 60);
    if (remainingMinutes === 0) {
      return `약 ${hours}시간`;
    } else {
      return `약 ${hours}시간 ${remainingMinutes}분`;
    }
  }
}

/**
 * 진행률 퍼센테이지 계산
 */
export function calculateProgress(processed: number, total: number): number {
  if (total === 0) return 0;
  return Math.min(100, Math.round((processed / total) * 100));
}

/**
 * 남은 시간 추정
 */
export function estimateRemainingTime(
  processed: number,
  total: number,
  startTime: number
): string {
  if (processed === 0) return '계산 중...';
  
  const elapsed = Date.now() - startTime;
  const avgTimePerItem = elapsed / processed;
  const remaining = total - processed;
  const estimatedRemainingMs = remaining * avgTimePerItem;
  
  const remainingMinutes = estimatedRemainingMs / (1000 * 60);
  return formatEstimatedTime(remainingMinutes);
}

/**
 * 처리 속도 계산 (분당 처리 개수)
 */
export function calculateProcessingRate(
  processed: number,
  startTime: number
): number {
  const elapsedMinutes = (Date.now() - startTime) / (1000 * 60);
  if (elapsedMinutes === 0) return 0;
  return Math.round(processed / elapsedMinutes);
} 