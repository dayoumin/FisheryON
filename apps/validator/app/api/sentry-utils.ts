import * as Sentry from "@sentry/nextjs";

interface ApiErrorContext {
  endpoint: string;
  method?: string;
  body?: unknown;
  query?: unknown;
  [key: string]: unknown;
}

export function captureApiError(
  error: unknown, 
  context: ApiErrorContext
) {
  const sentryContext: {
    tags: {
      api_endpoint: string;
      api_method: string;
      error_source?: string;
      api_type?: string;
    };
    extra: Record<string, unknown>;
  } = {
    tags: {
      api_endpoint: context.endpoint,
      api_method: context.method || 'unknown',
    },
    extra: {
      ...context,
      timestamp: new Date().toISOString(),
    },
  };

  // LPSN 관련 에러 특별 처리
  if (context.endpoint.includes('lpsn') || 
      (error instanceof Error && error.message.includes('LPSN'))) {
    sentryContext.tags.error_source = 'lpsn_scraping';
    sentryContext.tags.api_type = 'external';
  }

  // Error 객체가 아닌 경우 처리
  if (!(error instanceof Error)) {
    const syntheticError = new Error(String(error));
    syntheticError.name = 'APIError';
    Sentry.captureException(syntheticError, sentryContext);
  } else {
    Sentry.captureException(error, sentryContext);
  }
}

export function withSentry<T extends (...args: unknown[]) => unknown>(
  handler: T,
  endpoint: string
): T {
  return (async (...args: Parameters<T>) => {
    try {
      return await handler(...args);
    } catch (error) {
      const request = args[0] as { method?: string; url?: string } | undefined;
      captureApiError(error, {
        endpoint,
        method: request?.method,
        url: request?.url,
      });
      throw error;
    }
  }) as T;
}