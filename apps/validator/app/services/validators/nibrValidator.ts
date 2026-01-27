import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

let supabaseInstance: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabaseInstance = createClient(supabaseUrl, supabaseKey);
} else {
  console.error('Supabase 환경 변수가 설정되지 않았습니다.');
}

// Supabase 클라이언트 반환 (null인 경우 에러 반환 가능)
function getSupabase(): SupabaseClient {
  if (!supabaseInstance) {
    throw new Error('Supabase 클라이언트가 초기화되지 않았습니다.');
  }
  return supabaseInstance;
}

export interface NibrSpecies {
    id: number;
    korean_name: string | null;
    scientific_name: string;
    english_name: string | null;
    kingdom: string | null;
    phylum: string | null;
    class: string | null;
    order: string | null;
    family: string | null;
    genus: string | null;
    author: string | null;
    year: number | null;
    status: string | null;
    endemic: boolean;
    protected: boolean;
    invasive: boolean;
    // 법률 관련 상태 정보
    export_restricted: boolean;    // 국외반출승인 대상
    endangered_species: boolean;   // 멸종위기종
    marine_protected: boolean;     // 해양보호생물
    wildlife_protection: boolean;  // 야생생물보호법 대상
    natural_monument: boolean;     // 천연기념물
    legal_status: string | null;   // 법적 지위 요약
    legal_references: string[] | null; // 관련 법률 참조
    source: string;
    created_at: string;
    updated_at: string;
}

export interface NibrSearchResult {
    species: NibrSpecies[];
    total: number;
    searchType: 'korean' | 'scientific' | 'english';
}

export class NibrValidator {
    /**
     * 정확 매칭 우선 정렬 헬퍼 함수
     * @private
     */
    private sortByExactMatch(
        data: NibrSpecies[],
        query: string,
        fallbackField: 'korean_name' | 'scientific_name' | 'english_name' = 'korean_name'
    ): NibrSpecies[] {
        const queryLower = query.toLowerCase().trim();

        return (data || []).sort((a, b) => {
            // 정확 매칭 체크 (대소문자 무시)
            const aKoreanMatch = a.korean_name?.toLowerCase().trim() === queryLower;
            const bKoreanMatch = b.korean_name?.toLowerCase().trim() === queryLower;
            const aScientificMatch = a.scientific_name?.toLowerCase().trim() === queryLower;
            const bScientificMatch = b.scientific_name?.toLowerCase().trim() === queryLower;
            const aEnglishMatch = a.english_name?.toLowerCase().trim() === queryLower;
            const bEnglishMatch = b.english_name?.toLowerCase().trim() === queryLower;

            const aExactMatch = aKoreanMatch || aScientificMatch || aEnglishMatch;
            const bExactMatch = bKoreanMatch || bScientificMatch || bEnglishMatch;

            // 정확 매칭이 있으면 우선
            if (aExactMatch && !bExactMatch) return -1;
            if (!aExactMatch && bExactMatch) return 1;

            // 둘 다 정확 매칭이거나 둘 다 아니면 fallback 필드로 정렬
            const aValue = a[fallbackField] || a.scientific_name || '';
            const bValue = b[fallbackField] || b.scientific_name || '';
            return aValue.localeCompare(bValue, 'ko-KR');
        });
    }

    /**
     * 한국명으로 학명 검색 (최적화)
     * 정확 매칭 우선 → 부분 매칭 (순차 검색)
     */
    async searchByKoreanName(koreanName: string): Promise<NibrSearchResult> {
        try {
            // 1차: 정확 매칭 (초고속)
            const exactResult = await getSupabase()
                .from('nibr_species')
                .select('*', { count: 'exact' })
                .eq('korean_name', koreanName)
                .limit(1);

            if (exactResult.error) {
                console.error('NIBR 정확 매칭 오류:', exactResult.error);
            }

            // 정확 매칭이 있으면 관련 항목만 소수 추가
            if (exactResult.data && exactResult.data.length > 0) {
                const relatedResult = await getSupabase()
                    .from('nibr_species')
                    .select('*')
                    .ilike('korean_name', `%${koreanName}%`)
                    .neq('korean_name', koreanName)  // 정확 매칭 제외 (중복 방지)
                    .limit(9);

                const allData = [...exactResult.data, ...(relatedResult.data || [])];

                return {
                    species: this.sortByExactMatch(allData, koreanName, 'korean_name'),
                    total: exactResult.count || 0,
                    searchType: 'korean'
                };
            }

            // 2차: 부분 매칭만 (1차 실패 시)
            const partialResult = await getSupabase()
                .from('nibr_species')
                .select('*', { count: 'exact' })
                .ilike('korean_name', `%${koreanName}%`)
                .limit(50);

            if (partialResult.error) {
                console.error('NIBR 부분 매칭 오류:', partialResult.error);
                return { species: [], total: 0, searchType: 'korean' };
            }

            return {
                species: this.sortByExactMatch(partialResult.data || [], koreanName, 'korean_name'),
                total: partialResult.count || 0,
                searchType: 'korean'
            };
        } catch (error) {
            console.error('NIBR 검색 실패:', error);
            return { species: [], total: 0, searchType: 'korean' };
        }
    }

    /**
     * 학명으로 한국명 검색
     */
    async searchByScientificName(scientificName: string): Promise<NibrSearchResult> {
        try {
            // 정확한 매칭 우선
            let { data, error, count } = await getSupabase()
                .from('nibr_species')
                .select('*', { count: 'exact' })
                .eq('scientific_name', scientificName);

            // 정확한 매칭이 없으면 부분 매칭
            if (!data || data.length === 0) {
                const partialResult = await getSupabase()
                    .from('nibr_species')
                    .select('*', { count: 'exact' })
                    .ilike('scientific_name', `%${scientificName}%`)
                    .limit(100);

                data = partialResult.data;
                error = partialResult.error;
                count = partialResult.count;
            }

            if (error) {
                console.error('NIBR 검색 오류:', error);
                return { species: [], total: 0, searchType: 'scientific' };
            }

            return {
                species: data || [],
                total: count || 0,
                searchType: 'scientific'
            };
        } catch (error) {
            console.error('NIBR 검색 실패:', error);
            return { species: [], total: 0, searchType: 'scientific' };
        }
    }

    /**
     * 영명으로 검색 (최적화)
     * 정확 매칭 우선 → 부분 매칭 (순차 검색)
     */
    async searchByEnglishName(englishName: string): Promise<NibrSearchResult> {
        try {
            // 1차: 정확 매칭 (초고속)
            const exactResult = await getSupabase()
                .from('nibr_species')
                .select('*', { count: 'exact' })
                .eq('english_name', englishName)
                .limit(1);

            if (exactResult.error) {
                console.error('NIBR 정확 매칭 오류:', exactResult.error);
            }

            // 정확 매칭이 있으면 관련 항목만 소수 추가
            if (exactResult.data && exactResult.data.length > 0) {
                const relatedResult = await getSupabase()
                    .from('nibr_species')
                    .select('*')
                    .ilike('english_name', `%${englishName}%`)
                    .neq('english_name', englishName)  // 정확 매칭 제외
                    .limit(9);

                const allData = [...exactResult.data, ...(relatedResult.data || [])];

                return {
                    species: this.sortByExactMatch(allData, englishName, 'english_name'),
                    total: exactResult.count || 0,
                    searchType: 'english'
                };
            }

            // 2차: 부분 매칭만 (1차 실패 시)
            const partialResult = await getSupabase()
                .from('nibr_species')
                .select('*', { count: 'exact' })
                .ilike('english_name', `%${englishName}%`)
                .limit(50);

            if (partialResult.error) {
                console.error('NIBR 부분 매칭 오류:', partialResult.error);
                return { species: [], total: 0, searchType: 'english' };
            }

            return {
                species: this.sortByExactMatch(partialResult.data || [], englishName, 'english_name'),
                total: partialResult.count || 0,
                searchType: 'english'
            };
        } catch (error) {
            console.error('NIBR 검색 실패:', error);
            return { species: [], total: 0, searchType: 'english' };
        }
    }

    /**
     * 속(genus)으로 검색
     */
    async searchByGenus(genus: string): Promise<NibrSearchResult> {
        try {
            const { data, error, count } = await getSupabase()
                .from('nibr_species')
                .select('*', { count: 'exact' })
                .eq('genus', genus)
                .order('scientific_name')
                .limit(200);

            if (error) {
                console.error('NIBR 검색 오류:', error);
                return { species: [], total: 0, searchType: 'scientific' };
            }

            return {
                species: data || [],
                total: count || 0,
                searchType: 'scientific'
            };
        } catch (error) {
            console.error('NIBR 검색 실패:', error);
            return { species: [], total: 0, searchType: 'scientific' };
        }
    }

    /**
     * 입력 타입 감지 (한글/학명/영문)
     * @private
     */
    private detectInputType(query: string): 'korean' | 'scientific' | 'english' {
        // 한글 포함 → 국명
        if (/[가-힣]/.test(query)) {
            return 'korean';
        }

        // 학명 형식 (예: Homo sapiens, Canis lupus)
        // 대문자로 시작 + 공백 + 소문자
        if (/^[A-Z][a-z]+(\s+[a-z]+)?/.test(query)) {
            return 'scientific';
        }

        // 그 외 영문 → 영명
        return 'english';
    }

    /**
     * 통합 검색 (최적화)
     * 입력 타입 자동 감지 → 최적화된 검색 실행
     */
    async searchAll(query: string): Promise<NibrSearchResult> {
        try {
            // 1. 입력 타입 감지로 검색 범위 축소
            const inputType = this.detectInputType(query);

            // 2. 타입별 최적화된 검색 (순차 검색 전략 사용)
            switch (inputType) {
                case 'korean':
                    return await this.searchByKoreanName(query);

                case 'scientific':
                    return await this.searchByScientificName(query);

                case 'english':
                    return await this.searchByEnglishName(query);

                default:
                    // Fallback: 기존 OR 검색 (도달하지 않음)
                    return await this.searchAllFields(query);
            }
        } catch (error) {
            console.error('NIBR 통합 검색 실패:', error);
            return { species: [], total: 0, searchType: 'korean' };
        }
    }

    /**
     * 모든 필드 검색 (Fallback)
     * @private
     */
    private async searchAllFields(query: string): Promise<NibrSearchResult> {
        try {
            const { data, error, count } = await getSupabase()
                .from('nibr_species')
                .select('*', { count: 'exact' })
                .or(`korean_name.ilike.%${query}%,scientific_name.ilike.%${query}%,english_name.ilike.%${query}%`)
                .limit(50);

            if (error) {
                console.error('NIBR 전체 필드 검색 오류:', error);
                return { species: [], total: 0, searchType: 'korean' };
            }

            return {
                species: this.sortByExactMatch(data || [], query, 'korean_name'),
                total: count || 0,
                searchType: 'korean'
            };
        } catch (error) {
            console.error('NIBR 전체 필드 검색 실패:', error);
            return { species: [], total: 0, searchType: 'korean' };
        }
    }

    /**
     * 특정 조건의 종 검색 (고유종, 보호종, 외래종)
     */
    async searchByStatus(status: 'endemic' | 'protected' | 'invasive'): Promise<NibrSearchResult> {
        try {
            const { data, error, count } = await getSupabase()
                .from('nibr_species')
                .select('*', { count: 'exact' })
                .eq(status, true)
                .order('scientific_name')
                .limit(500);

            if (error) {
                console.error('NIBR 상태별 검색 오류:', error);
                return { species: [], total: 0, searchType: 'scientific' };
            }

            return {
                species: data || [],
                total: count || 0,
                searchType: 'scientific'
            };
        } catch (error) {
            console.error('NIBR 상태별 검색 실패:', error);
            return { species: [], total: 0, searchType: 'scientific' };
        }
    }
}