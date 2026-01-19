'use client';

import * as Sentry from "@sentry/nextjs";
import { useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";

export default function Error({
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
        error_boundary: 'page',
        digest: error.digest,
      },
    });
  }, [error]);

  return (
    <div className="min-h-[400px] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border rounded-lg shadow-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <AlertCircle className="h-6 w-6 text-red-500" />
          <h2 className="text-xl font-semibold">오류가 발생했습니다</h2>
        </div>
        
        <p className="text-gray-600 mb-6">
          요청을 처리하는 중에 문제가 발생했습니다. 
          {error.message.includes('LPSN') && 
            ' LPSN 데이터베이스 접근 중 오류가 발생했을 수 있습니다.'}
        </p>

        {process.env.NODE_ENV === 'development' && (
          <details className="mb-4 text-sm">
            <summary className="cursor-pointer text-gray-500 hover:text-gray-700">
              오류 정보 보기
            </summary>
            <pre className="mt-2 p-3 bg-gray-50 rounded text-xs overflow-x-auto">
              {error.message}
            </pre>
          </details>
        )}

        <div className="flex gap-2">
          <Button onClick={reset} size="sm">
            다시 시도
          </Button>
          <Button 
            onClick={() => window.location.reload()} 
            variant="outline"
            size="sm"
          >
            페이지 새로고침
          </Button>
        </div>
      </div>
    </div>
  );
}