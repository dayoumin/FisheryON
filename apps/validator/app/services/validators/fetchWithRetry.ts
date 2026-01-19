/**
 * 429 에러 처리 및 재시도 로직을 포함한 fetch 유틸리티
 */

interface RetryOptions {
  maxRetries?: number;
  initialDelay?: number;
  maxDelay?: number;
  onRetry?: (attempt: number, delay: number) => void;
}

export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retryOptions: RetryOptions = {}
): Promise<Response> {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 60000,
    onRetry
  } = retryOptions;

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);

      // 429 Too Many Requests 처리
      if (response.status === 429) {
        if (attempt === maxRetries) {
          throw new Error(`Rate limit exceeded after ${maxRetries} attempts`);
        }

        // Retry-After 헤더 확인
        const retryAfter = response.headers.get('Retry-After');
        let delay: number;

        if (retryAfter) {
          // 초 단위 또는 HTTP-date 형식 처리
          delay = isNaN(Number(retryAfter))
            ? new Date(retryAfter).getTime() - Date.now()
            : Number(retryAfter) * 1000;
        } else {
          // Exponential backoff
          delay = Math.min(initialDelay * Math.pow(2, attempt - 1), maxDelay);
        }

        console.log(`Rate limit hit. Waiting ${delay}ms before retry...`);
        onRetry?.(attempt, delay);

        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      // 5xx 서버 에러도 재시도
      if (response.status >= 500 && attempt < maxRetries) {
        const delay = Math.min(initialDelay * Math.pow(2, attempt - 1), maxDelay);
        console.log(`Server error ${response.status}. Retrying in ${delay}ms...`);
        onRetry?.(attempt, delay);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      return response;

    } catch (error) {
      lastError = error as Error;
      
      // 네트워크 에러 등도 재시도
      if (attempt < maxRetries) {
        const delay = Math.min(initialDelay * Math.pow(2, attempt - 1), maxDelay);
        console.log(`Request failed: ${lastError.message}. Retrying in ${delay}ms...`);
        onRetry?.(attempt, delay);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
    }
  }

  throw lastError || new Error('Request failed');
}

/**
 * 진행 상황을 추적하면서 배치 요청 처리
 */
export async function fetchBatchWithRetry<T>(
  items: T[],
  fetcher: (item: T) => Promise<Response>,
  options: {
    batchSize: number;
    delay: number;
    onProgress?: (completed: number, total: number) => void;
    onError?: (item: T, error: Error) => void;
  }
): Promise<{ successful: T[], failed: T[] }> {
  const successful: T[] = [];
  const failed: T[] = [];
  
  // 배치로 나누기
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += options.batchSize) {
    batches.push(items.slice(i, i + options.batchSize));
  }

  let completed = 0;

  for (const batch of batches) {
    // 배치 내에서 병렬 처리
    const promises = batch.map(async (item) => {
      try {
        await fetcher(item);
        successful.push(item);
      } catch (error) {
        console.error(`Failed to process item:`, error);
        failed.push(item);
        options.onError?.(item, error as Error);
      }
      
      completed++;
      options.onProgress?.(completed, items.length);
    });

    await Promise.all(promises);

    // 배치 간 지연
    if (batches.indexOf(batch) < batches.length - 1) {
      await new Promise(resolve => setTimeout(resolve, options.delay));
    }
  }

  return { successful, failed };
}