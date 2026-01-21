/**
 * OpenRouter LLM 클라이언트
 *
 * 논문 초록 분석을 통한 최초기록 후보 판별
 */

import {
  LLMConfig,
  AbstractAnalysisResult,
  DEFAULT_LLM_CONFIG,
} from './types';
import {
  AbstractAnalysisRequest,
  buildAbstractAnalysisPrompt,
  parseAnalysisResponse,
} from './prompts';

/** OpenRouter API base URL */
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

/** 기본 타임아웃 (60초) */
const DEFAULT_TIMEOUT_MS = 60000;

/** 타임아웃 에러 */
class LLMTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`OpenRouter request timed out after ${timeoutMs}ms`);
    this.name = 'LLMTimeoutError';
  }
}

/**
 * OpenRouter LLM 클라이언트
 */
export class OpenRouterClient {
  private apiKey: string;
  private model: string;
  private temperature: number;
  private maxTokens: number;
  private timeoutMs: number;

  constructor(config: LLMConfig) {
    if (!config.apiKey) {
      throw new Error('OpenRouter API key is required');
    }

    this.apiKey = config.apiKey;
    this.model = config.model;
    this.temperature = config.temperature ?? DEFAULT_LLM_CONFIG.temperature;
    this.maxTokens = config.maxTokens ?? DEFAULT_LLM_CONFIG.maxTokens;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /**
   * 타임아웃이 적용된 fetch 요청
   */
  private async fetchWithTimeout(
    url: string,
    options: RequestInit
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      return response;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new LLMTimeoutError(this.timeoutMs);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * OpenRouter API 호출
   */
  private async generate(prompt: string): Promise<string> {
    const url = `${OPENROUTER_BASE_URL}/chat/completions`;

    const response = await this.fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
        'HTTP-Referer': 'https://fisheryon.local',
        'X-Title': 'FisheryON First Record Finder',
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: this.temperature,
        max_tokens: this.maxTokens,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  }

  /**
   * 초록 분석
   */
  async analyzeAbstract(request: AbstractAnalysisRequest): Promise<AbstractAnalysisResult> {
    const prompt = buildAbstractAnalysisPrompt(request);

    try {
      const response = await this.generate(prompt);
      const parsed = parseAnalysisResponse(response);

      return {
        isCandidate: parsed.isCandidate,
        confidence: parsed.confidence,
        hasKoreaKeyword: parsed.hasKoreaKeyword,
        hasFirstRecordKeyword: parsed.hasFirstRecordKeyword,
        detectedLocality: parsed.detectedLocality ?? undefined,
        relevantQuotes: parsed.relevantQuotes,
        reasoning: parsed.reasoning,
        processedAt: new Date(),
        modelUsed: this.model,
      };
    } catch (error) {
      console.error('[LLM] Abstract analysis failed:', error);
      throw error;
    }
  }

  /**
   * 여러 초록 일괄 분석
   */
  async analyzeAbstracts(
    requests: AbstractAnalysisRequest[],
    onProgress?: (index: number, total: number) => void
  ): Promise<AbstractAnalysisResult[]> {
    const results: AbstractAnalysisResult[] = [];

    for (let i = 0; i < requests.length; i++) {
      onProgress?.(i, requests.length);

      try {
        const result = await this.analyzeAbstract(requests[i]);
        results.push(result);
      } catch (error) {
        // 실패 시 기본 결과 추가
        results.push({
          isCandidate: null,
          confidence: 0,
          hasKoreaKeyword: false,
          hasFirstRecordKeyword: false,
          relevantQuotes: [],
          reasoning: error instanceof Error ? error.message : 'Analysis failed',
          processedAt: new Date(),
          modelUsed: this.model,
        });
      }

      // Rate limit 방지 (1초 대기)
      if (i < requests.length - 1) {
        await this.delay(1000);
      }
    }

    return results;
  }

  /**
   * 연결 테스트
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await this.generate('Say "OK" if you can read this.');
      return response.toLowerCase().includes('ok');
    } catch (error) {
      console.error('[LLM] Connection test failed:', error);
      return false;
    }
  }

  /**
   * 딜레이
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * OpenRouter 클라이언트 생성
 */
export function createOpenRouterClient(config: LLMConfig): OpenRouterClient {
  return new OpenRouterClient(config);
}

/**
 * 환경 변수에서 LLM 설정 로드
 */
export function loadLLMConfigFromEnv(): LLMConfig {
  return {
    provider: 'openrouter',
    model: process.env.OPENROUTER_MODEL || 'anthropic/claude-3.5-sonnet',
    apiKey: process.env.OPENROUTER_API_KEY || '',
    temperature: DEFAULT_LLM_CONFIG.temperature,
    maxTokens: DEFAULT_LLM_CONFIG.maxTokens,
    timeoutMs: DEFAULT_LLM_CONFIG.timeoutMs,
  };
}
