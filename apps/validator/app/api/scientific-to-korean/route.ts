export const dynamic = 'force-static';

import { NextRequest, NextResponse } from "next/server";
import koreanNamesData from "@/app/data/korean-names.json";

// 캐싱 방지 설정
export const revalidate = 0;

interface ScientificToKoreanRequest {
  scientificName: string;
}

interface ScientificToKoreanResponse {
  scientificName: string;
  koreanName: string | null;
  source: 'NIBR' | null;
  message?: string;
}

// 학명 → 국명 역매핑 생성 (메모리 최적화)
const scientificToKoreanMap = new Map<string, string>();

// 초기화: korean-names.json을 역매핑
Object.entries(koreanNamesData.mappings).forEach(([koreanName, scientificName]) => {
  // 대소문자 무시 검색을 위해 소문자로 저장
  scientificToKoreanMap.set(scientificName.toLowerCase(), koreanName);
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as ScientificToKoreanRequest;
    const scientificName = body.scientificName?.trim();

    if (!scientificName) {
      return NextResponse.json({
        error: "학명을 입력하세요.",
        scientificName: "",
        koreanName: null,
        source: null
      } as ScientificToKoreanResponse & { error: string }, { status: 400 });
    }

    // 학명 길이 제한
    if (scientificName.length > 200) {
      return NextResponse.json({
        error: "학명이 너무 깁니다. (최대 200자)",
        scientificName,
        koreanName: null,
        source: null
      } as ScientificToKoreanResponse & { error: string }, { status: 400 });
    }

    // 한글이 포함된 경우 거부 (국명 검색으로 안내) - 우선 검사
    if (/[ㄱ-ㅎ가-힣]/.test(scientificName)) {
      return NextResponse.json({
        error: "한글이 포함되어 있습니다. 국명으로 검색하려면 국영문 검색 탭을 이용하세요.",
        scientificName,
        koreanName: null,
        source: null
      } as ScientificToKoreanResponse & { error: string }, { status: 400 });
    }

    // 학명 형식 검증 (영문자, 공백, 마침표, 하이픈, 괄호만 허용)
    if (!/^[A-Za-z\s\.\-\(\)]+$/.test(scientificName)) {
      return NextResponse.json({
        error: "잘못된 학명 형식입니다. 영문자, 공백, 마침표, 하이픈, 괄호만 사용 가능합니다.",
        scientificName,
        koreanName: null,
        source: null
      } as ScientificToKoreanResponse & { error: string }, { status: 400 });
    }

    console.log(`[scientific-to-korean] 검색: "${scientificName}"`);

    // NIBR 데이터에서 검색
    const koreanName = scientificToKoreanMap.get(scientificName.toLowerCase());

    if (koreanName) {
      return NextResponse.json({
        scientificName,
        koreanName,
        source: 'NIBR'
      } as ScientificToKoreanResponse);
    }

    // 국명 없음 (국내 기록종 아님)
    return NextResponse.json({
      scientificName,
      koreanName: null,
      source: null,
      message: "국내 기록종이 아닙니다 (국명 정보 없음)"
    } as ScientificToKoreanResponse);

  } catch (error) {
    console.error("Scientific to Korean search error:", error);

    return NextResponse.json({
      error: "검색 중 오류가 발생했습니다.",
      scientificName: "",
      koreanName: null,
      source: null
    } as ScientificToKoreanResponse & { error: string }, { status: 500 });
  }
}

// GET 메서드도 지원 (간단한 쿼리용)
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const scientificName = searchParams.get('scientificName') || searchParams.get('name');

  if (!scientificName) {
    return NextResponse.json({
      error: "학명을 입력하세요.",
      scientificName: "",
      koreanName: null,
      source: null
    } as ScientificToKoreanResponse & { error: string }, { status: 400 });
  }

  // POST 메서드로 위임
  const postRequest = new NextRequest(request.url, {
    method: 'POST',
    body: JSON.stringify({ scientificName })
  });

  return POST(postRequest);
}
