/**
 * 초록 분석 API
 *
 * POST /api/first-record/analyze
 * - OpenRouter LLM을 사용하여 논문 초록 분석
 * - 최초기록 후보 여부 판별
 */

import { NextRequest, NextResponse } from 'next/server';
import { createOpenRouterClient } from '@/app/services/first-record/llm';
import type { AbstractAnalysisRequest, AbstractAnalysisResult } from '@/app/services/first-record/llm';

interface RequestBody {
  items: Array<{
    id: string;
    title: string;
    abstract: string | null;
    year: number | null;
  }>;
  scientificName: string;
  synonyms: string[];
  model?: string;
}

interface AnalysisResultWithId extends AbstractAnalysisResult {
  itemId: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: RequestBody = await request.json();
    const { items, scientificName, synonyms, model } = body;

    // 환경변수에서 API 키 읽기
    const openRouterApiKey = process.env.OPENROUTER_API_KEY;

    // 유효성 검사
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: '분석할 문헌이 없습니다.' },
        { status: 400 }
      );
    }

    if (!scientificName) {
      return NextResponse.json(
        { error: '학명이 필요합니다.' },
        { status: 400 }
      );
    }

    if (!openRouterApiKey) {
      return NextResponse.json(
        { error: 'OPENROUTER_API_KEY 환경변수가 설정되지 않았습니다.' },
        { status: 500 }
      );
    }

    // 초록이 있는 항목만 필터링
    const analyzableItems = items.filter(item => item.abstract && item.abstract.trim().length > 0);

    if (analyzableItems.length === 0) {
      return NextResponse.json({
        success: true,
        results: [],
        summary: {
          total: items.length,
          analyzed: 0,
          candidates: 0,
          skipped: items.length,
        },
        message: '분석할 수 있는 초록이 없습니다.',
      });
    }

    console.log(`[Analyze API] Analyzing ${analyzableItems.length}/${items.length} items with abstracts`);

    // OpenRouter 클라이언트 생성
    const client = createOpenRouterClient({
      provider: 'openrouter',
      apiKey: openRouterApiKey,
      model: model || 'anthropic/claude-3.5-sonnet',
    });

    // 분석 요청 생성
    const requests: AbstractAnalysisRequest[] = analyzableItems.map(item => ({
      title: item.title,
      abstract: item.abstract,
      year: item.year,
      scientificName,
      synonyms,
    }));

    // 일괄 분석 실행
    const analysisResults = await client.analyzeAbstracts(requests, (index, total) => {
      console.log(`[Analyze API] Progress: ${index + 1}/${total}`);
    });

    // 결과에 ID 매핑
    const resultsWithIds: AnalysisResultWithId[] = analysisResults.map((result, index) => ({
      ...result,
      itemId: analyzableItems[index].id,
    }));

    // 후보 수 계산
    const candidates = resultsWithIds.filter(r => r.isCandidate === true);

    console.log(`[Analyze API] Analysis complete. Candidates: ${candidates.length}/${analyzableItems.length}`);

    return NextResponse.json({
      success: true,
      results: resultsWithIds,
      summary: {
        total: items.length,
        analyzed: analyzableItems.length,
        candidates: candidates.length,
        skipped: items.length - analyzableItems.length,
      },
    });

  } catch (error) {
    console.error('[Analyze API] Error:', error);

    // Rate limit 에러 처리
    if (error instanceof Error && error.message.includes('429')) {
      return NextResponse.json(
        { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : '분석 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
