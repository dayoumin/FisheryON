/**
 * 문헌 검색 API
 *
 * POST /api/first-record/literature
 * - OpenAlex (영문 논문)
 * - GBIF (표본 기록)
 * - OBIS (해양생물 출현)
 * - RISS (한국 논문) - API Key 필요
 */

import { NextRequest, NextResponse } from 'next/server';
import { searchLiterature, getAvailableSources } from '@/app/services/first-record/literature';
import type { CollectorOptions } from '@/app/services/first-record/literature';

interface RequestBody {
  synonyms: string[];
  options?: CollectorOptions;
}

export async function POST(request: NextRequest) {
  try {
    const body: RequestBody = await request.json();
    const { synonyms, options = {} } = body;

    if (!synonyms || !Array.isArray(synonyms) || synonyms.length === 0) {
      return NextResponse.json(
        { error: '검색할 학명을 입력해주세요.' },
        { status: 400 }
      );
    }

    // 유효명 (첫번째)과 이명들 (나머지) 분리
    const [validName, ...synonymList] = synonyms;

    // 소스 선택 (기본: 사용 가능한 모든 소스)
    const selectedSources = options.sources || getAvailableSources();

    // Session ID 생성 (진행 상황 추적용)
    const sessionId = crypto.randomUUID();

    console.log(`[Literature API] Searching: ${validName} with ${synonymList.length} synonyms`);
    console.log(`[Literature API] Sources: ${selectedSources.join(', ')}`);
    console.log(`[Literature API] Session ID: ${sessionId}`);

    // 통합 검색
    const { items, errors } = await searchLiterature(validName, synonymList, {
      ...options,
      sources: selectedSources,
      sessionId,
    });

    // 소스별 결과 카운트
    const sourceCounts: Record<string, number> = {};
    for (const source of selectedSources) {
      sourceCounts[source] = items.filter(item => item.source === source).length;
    }

    console.log(`[Literature API] Total results: ${items.length}`);
    console.log(`[Literature API] Source counts:`, sourceCounts);

    return NextResponse.json({
      success: true,
      sessionId, // 프론트엔드에서 진행 상황 조회용
      totalFound: items.length,
      items,
      sources: sourceCounts,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('[Literature API] Error:', error);

    if (error instanceof Error && error.message.includes('429')) {
      return NextResponse.json(
        { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

/**
 * GET: 사용 가능한 문헌 소스 조회
 */
export async function GET() {
  const availableSources = getAvailableSources();

  return NextResponse.json({
    success: true,
    sources: availableSources,
  });
}
