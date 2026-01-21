/**
 * LLM 연동 타입 정의
 */

// LLM 제공자
export type LLMProvider = 'openrouter';

// LLM 설정
export interface LLMConfig {
  provider: LLMProvider;
  model: string;
  apiKey: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

// 기본 설정값
export const DEFAULT_LLM_CONFIG = {
  temperature: 0.1,
  maxTokens: 2048,
  timeoutMs: 60000,
};

// 초록 분석 결과
export interface AbstractAnalysisResult {
  // 최초기록 후보 여부
  isCandidate: boolean | null;
  confidence: number; // 0-1

  // 탐지된 정보
  hasKoreaKeyword: boolean;
  hasFirstRecordKeyword: boolean;
  detectedLocality?: string;
  detectedYear?: number;

  // 근거
  relevantQuotes: string[];
  reasoning: string;

  // 메타데이터
  processedAt: Date;
  modelUsed: string;
}

// 분석 요청/응답 타입은 prompts.ts로 이동
