/**
 * API 응답 타입 정의
 */

import type { Keyword } from '@/app/db';

// 공통 에러 응답
export interface ApiError {
  error: string;
  details?: string;
}

// Keywords API
export type GetKeywordsResponse =
  | {
      success: true;
      keywords: Keyword[];
    }
  | ApiError;

export type PostKeywordResponse =
  | {
      success: true;
      keyword: Keyword;
    }
  | ApiError;

export type PatchKeywordResponse =
  | {
      success: true;
      keyword: Keyword;
    }
  | ApiError;

export type DeleteKeywordResponse =
  | {
      success: true;
      deleted: Keyword;
    }
  | ApiError;
