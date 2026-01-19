'use client';

import * as Sentry from "@sentry/nextjs";
import { useEffect } from 'react';
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Sentry에 에러 전송
    Sentry.captureException(error, {
      tags: {
        error_boundary: 'global',
        digest: error.digest,
      },
    });
  }, [error]);

  return (
    <html>
      <body>
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-6">
            <h2 className="text-2xl font-bold text-red-600 mb-4">
              예상치 못한 오류가 발생했습니다
            </h2>
            <p className="text-gray-600 mb-4">
              죄송합니다. 문제가 발생했습니다. 오류는 자동으로 보고되었습니다.
            </p>
            {process.env.NODE_ENV === 'development' && (
              <details className="mb-4">
                <summary className="cursor-pointer text-sm text-gray-500">
                  오류 상세 정보 (개발 모드)
                </summary>
                <pre className="mt-2 text-xs bg-gray-100 p-2 rounded overflow-auto">
                  {error.message}
                  {error.stack}
                </pre>
              </details>
            )}
            <div className="flex gap-2">
              <Button onClick={reset} variant="default">
                다시 시도
              </Button>
              <Button 
                onClick={() => window.location.href = '/'}
                variant="outline"
              >
                홈으로 이동
              </Button>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}