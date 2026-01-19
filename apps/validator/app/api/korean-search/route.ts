export const dynamic = 'force-static';

import { captureApiError } from "@/app/api/sentry-utils";
import { NibrValidator } from "@/app/services/validators/nibrValidator";
import { MbrisValidator } from "@/app/services/validators/mbrisValidator";
import { NextRequest, NextResponse } from "next/server";

// 캐싱 방지 설정
export const revalidate = 0;

interface KoreanSearchRequest {
    query: string;
    searchType?: 'korean' | 'scientific' | 'english' | 'all';
    dataSource?: 'NIBR' | 'MBRIS';
    limit?: number;
}

export async function POST(request: NextRequest) {
    let query = '';
    let searchType: 'korean' | 'scientific' | 'english' | 'all' = 'all';
    let dataSource: 'NIBR' | 'MBRIS' = 'NIBR';

    try {
        const body = await request.json() as KoreanSearchRequest;
        query = body.query?.trim();
        searchType = body.searchType || 'all';
        dataSource = body.dataSource || 'NIBR';
        
        if (!query) {
            return NextResponse.json({ 
                error: "검색어를 입력하세요.",
                results: [],
                total: 0 
            }, { status: 400 });
        }
        
        // 검색어 길이 제한
        if (query.length > 100) {
            return NextResponse.json({
                error: "검색어가 너무 깁니다. (최대 100자)",
                results: [],
                total: 0
            }, { status: 400 });
        }

        // 검색어 형식 검증 (한글, 영문, 공백만 허용)
        if (!/^[가-힣a-zA-Z\s]+$/.test(query)) {
            return NextResponse.json({
                error: "잘못된 검색어 형식입니다. 한글, 영문자, 공백만 사용 가능합니다.",
                results: [],
                total: 0
            }, { status: 400 });
        }

        console.log(`[korean-search] 검색 요청: "${query}" (타입: ${searchType}, 소스: ${dataSource})`);

        // 데이터 소스에 따라 Validator 선택
        const validator = dataSource === 'MBRIS' ? new MbrisValidator() : new NibrValidator();
        let result;

        // 검색 타입에 따라 다른 메서드 호출
        switch (searchType) {
            case 'korean':
                result = await validator.searchByKoreanName(query);
                break;
            case 'scientific':
                result = await validator.searchByScientificName(query);
                break;
            case 'english':
                // MBRIS는 영어명 검색 미지원
                if (dataSource === 'MBRIS') {
                    result = await validator.searchAll(query);
                } else {
                    result = await (validator as NibrValidator).searchByEnglishName(query);
                }
                break;
            case 'all':
            default:
                result = await validator.searchAll(query);
                break;
        }
        
        console.log(`[korean-search] 검색 완료: ${result.total}개 결과 (소스: ${dataSource})`);

        // 응답 데이터 구성 (NIBR/MBRIS 스키마 차이 처리)
        const response = {
            query,
            searchType: result.searchType,
            total: result.total,
            dataSource,
            results: result.species.map(species => ({
                id: species.id,
                koreanName: species.korean_name,
                scientificName: species.scientific_name,
                englishName: 'english_name' in species ? species.english_name : null,
                taxonomy: {
                    kingdom: species.kingdom,
                    phylum: species.phylum,
                    class: species.class,
                    order: species.order,
                    family: species.family,
                    genus: species.genus
                },
                author: species.author,
                year: species.year,
                status: {
                    // NIBR 전용 필드
                    endemic: 'endemic' in species ? species.endemic : false,
                    protected: 'protected' in species ? species.protected : false,
                    invasive: 'invasive' in species ? species.invasive : false,
                    export_restricted: 'export_restricted' in species ? species.export_restricted : false,
                    endangered_species: 'endangered_species' in species ? species.endangered_species : false,
                    marine_protected: 'marine_protected' in species ? species.marine_protected : false,
                    wildlife_protection: 'wildlife_protection' in species ? species.wildlife_protection : false,
                    natural_monument: 'natural_monument' in species ? species.natural_monument : false,
                    legal_status: 'legal_status' in species ? species.legal_status : null,
                    legal_references: 'legal_references' in species ? species.legal_references : []
                }
            }))
        };
        
        return NextResponse.json(response);
        
    } catch (error) {
        console.error("Korean search error:", error);
        
        // Sentry로 에러 전송
        captureApiError(error, {
            endpoint: '/api/korean-search',
            method: 'POST',
            body: { query, searchType }
        });
        
        return NextResponse.json({ 
            error: "검색 중 오류가 발생했습니다.",
            results: [],
            total: 0 
        }, { status: 500 });
    }
}

// GET 메서드도 지원 (간단한 쿼리용)
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q') || searchParams.get('query');
    const searchType = searchParams.get('type') as 'korean' | 'scientific' | 'english' | 'all' | null;
    
    if (!query) {
        return NextResponse.json({ 
            error: "검색어를 입력하세요.",
            results: [],
            total: 0 
        }, { status: 400 });
    }
    
    // POST 메서드로 위임
    const postRequest = new NextRequest(request.url, {
        method: 'POST',
        body: JSON.stringify({ 
            query, 
            searchType: searchType || 'all' 
        })
    });
    
    return POST(postRequest);
}