/**
 * 문헌 검색 API
 *
 * POST /api/first-record/literature
 * - OpenAlex (영문 논문)
 * - RISS (한국 논문) - API Key 필요
 */

import { NextRequest, NextResponse } from 'next/server';
import { searchOpenAlexBySynonyms } from '@/app/services/first-record/openalex';
import { searchRissBySynonyms } from '@/app/services/first-record/riss';

interface SearchOptions {
  yearFrom?: number;
  yearTo?: number;
  includeKoreaKeyword?: boolean;
  maxResultsPerSource?: number;
}

interface RequestBody {
  synonyms: string[];
  options?: SearchOptions;
  rissApiKey?: string;
}

// 통합 문헌 아이템 타입
interface LiteratureItem {
  id: string;
  source: 'openalex' | 'riss';
  title: string;
  titleEng?: string;
  authors: string[];
  year: number | null;
  journal?: string;
  abstract?: string;
  abstractEng?: string;
  url: string;
  pdfUrl?: string;
  doi?: string;
  citedByCount?: number;
  searchedName: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: RequestBody = await request.json();
    const { synonyms, options = {}, rissApiKey } = body;

    if (!synonyms || !Array.isArray(synonyms) || synonyms.length === 0) {
      return NextResponse.json(
        { error: '검색할 학명을 입력해주세요.' },
        { status: 400 }
      );
    }

    const { yearFrom, yearTo, includeKoreaKeyword = true, maxResultsPerSource = 10 } = options;

    const results: LiteratureItem[] = [];
    const errors: Array<{ source: string; error: string }> = [];

    // 1. OpenAlex 검색 (영문 논문)
    try {
      console.log('[Literature API] Searching OpenAlex...');
      const openAlexResults = await searchOpenAlexBySynonyms(synonyms, {
        yearFrom,
        yearTo,
        includeKoreaKeyword,
        maxResultsPerSynonym: Math.ceil(maxResultsPerSource / synonyms.length),
      });

      for (const item of openAlexResults) {
        results.push({
          id: item.id,
          source: 'openalex',
          title: item.title,
          authors: item.authors,
          year: item.year,
          journal: item.journal,
          abstract: item.abstract,
          url: item.url,
          pdfUrl: item.pdfUrl,
          doi: item.doi,
          citedByCount: item.citedByCount,
          searchedName: item.searchedName,
        });
      }

      console.log(`[Literature API] OpenAlex: ${openAlexResults.length} results`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'OpenAlex 검색 실패';
      console.error('[Literature API] OpenAlex error:', errorMsg);
      errors.push({ source: 'openalex', error: errorMsg });
    }

    // 2. RISS 검색 (한국 논문) - API Key가 있을 때만
    if (rissApiKey) {
      try {
        console.log('[Literature API] Searching RISS...');
        const rissResults = await searchRissBySynonyms(synonyms, {
          apiKey: rissApiKey,
          yearFrom,
          yearTo,
          maxResultsPerSynonym: Math.ceil(maxResultsPerSource / synonyms.length),
        });

        for (const item of rissResults) {
          results.push({
            id: item.id,
            source: 'riss',
            title: item.title,
            titleEng: item.titleEng,
            authors: item.authors,
            year: item.year,
            journal: item.journal,
            abstract: item.abstract,
            abstractEng: item.abstractEng,
            url: item.url,
            searchedName: item.searchedName,
          });
        }

        console.log(`[Literature API] RISS: ${rissResults.length} results`);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'RISS 검색 실패';
        console.error('[Literature API] RISS error:', errorMsg);
        errors.push({ source: 'riss', error: errorMsg });
      }
    } else {
      console.log('[Literature API] RISS skipped (no API key)');
    }

    // 연도순 정렬 (오래된 것 먼저)
    results.sort((a, b) => (a.year || 9999) - (b.year || 9999));

    return NextResponse.json({
      success: true,
      totalFound: results.length,
      items: results,
      sources: {
        openalex: results.filter(r => r.source === 'openalex').length,
        riss: results.filter(r => r.source === 'riss').length,
      },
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
