export const dynamic = 'force-static';

import { type NextRequest } from "next/server"
import { performValidation } from "@/app/services/validationService"
import { rateLimiter } from "@/lib/rate-limiter"
import { getFileValidationDelay } from "@/app/constants"
import { globalAPILimiter } from "@/lib/global-api-limiter"


// Tauri 빌드 시 정적 내보내기 지원

interface StreamData {
  type: string;
  data?: unknown;
  message?: string;
  progress: { current: number; total: number };
  queueInfo?: {
    worms?: string | null;
    col?: string | null;
  };
}

function createStreamingResponse(iterator: AsyncGenerator<StreamData>) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async pull(controller) {
      const { value, done } = await iterator.next();
      if (done) {
        controller.close();
      } else {
        const jsonString = JSON.stringify(value);
        controller.enqueue(encoder.encode(`data: ${jsonString}\n\n`));
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const { names, databases } = await request.json()

    if (!names || !Array.isArray(names)) {
      return new Response(JSON.stringify({ error: "유효하지 않은 데이터입니다." }), { status: 400 })
    }

    // IP 주소 추출
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
               request.headers.get('x-real-ip') || 
               request.headers.get('cf-connecting-ip') || 
               'unknown';

    // DB별 rate limit 체크
    const selectedDatabases = databases || ["worms", "lpsn", "col"];
    for (const db of selectedDatabases) {
      const limitCheck = await rateLimiter.checkLimit(ip, db as 'worms' | 'col' | 'lpsn');
      if (!limitCheck.allowed) {
        return new Response(
          JSON.stringify({ 
            error: limitCheck.reason,
            type: 'RATE_LIMIT_EXCEEDED',
            database: db
          }),
          { 
            status: 429,
            headers: {
              'Content-Type': 'application/json',
              'Retry-After': '60',
            }
          }
        );
      }
    }

    // Rate limit 통과 시 요청 시작 기록
    for (const db of selectedDatabases) {
      rateLimiter.startRequest(ip, db as 'worms' | 'col' | 'lpsn');
    }

    const trimmedNames = names.filter((name): name is string => typeof name === "string" && !!name.trim())

    // DB별/개수별 동적 지연 시간 계산
    const totalCount = trimmedNames.length;
    const delayTimes = selectedDatabases.map((db: string) => getFileValidationDelay(db, totalCount));
    const maxDelay = Math.max(...delayTimes); // 가장 긴 지연 시간 사용

    const validationIterator = (async function* () {
      try {
        for (let i = 0; i < trimmedNames.length; i++) {
          const name = trimmedNames[i];

          // 큐 상태 정보 수집 (사용자에게 표시)
          const queueInfo: { worms?: string | null; col?: string | null } = {};
          if (selectedDatabases.includes('worms')) {
            queueInfo.worms = globalAPILimiter.getQueueMessage('worms');
          }
          if (selectedDatabases.includes('col')) {
            queueInfo.col = globalAPILimiter.getQueueMessage('col');
          }

          try {
            const result = await performValidation(
              name,
              selectedDatabases
            );
            yield {
              type: 'result',
              data: result,
              progress: { current: i + 1, total: trimmedNames.length },
              queueInfo
            };
          } catch (error) {
              const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류';
              yield {
                type: 'error',
                message: `"${name}" 검증 중 오류: ${errorMessage}`,
                progress: { current: i + 1, total: trimmedNames.length },
                queueInfo
              };
          }
          // DB별/개수별 동적 지연 적용 (사용자별 지연)
          if (i < trimmedNames.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, maxDelay));
          }
        }
      } catch (streamError) {
        console.error('Streaming error:', streamError);
        throw streamError;
      } finally {
        // 요청 완료 후 동시 요청 수 감소
        for (let i = 0; i < selectedDatabases.length; i++) {
          rateLimiter.endRequest(ip);
        }
      }
    })();

    return createStreamingResponse(validationIterator);

  } catch (error) {
    console.error("File validation streaming error:", error)
    const errorMessage = error instanceof Error ? error.message : "파일 검증 스트리밍 중 서버 오류가 발생했습니다.";
    return new Response(JSON.stringify({ error: errorMessage }), { status: 500 })
  }
}
