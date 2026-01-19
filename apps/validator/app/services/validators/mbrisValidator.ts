import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase 환경 변수가 설정되지 않았습니다. NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_ANON_KEY를 확인하세요.');
}

const supabase = createClient(supabaseUrl, supabaseKey);

export interface MbrisSpecies {
    id: number;
    korean_name: string | null;
    scientific_name: string;
    kingdom: string | null;
    kingdom_kr: string | null;
    phylum: string | null;
    phylum_kr: string | null;
    class: string | null;
    class_kr: string | null;
    order: string | null;
    order_kr: string | null;
    family: string | null;
    family_kr: string | null;
    genus: string | null;
    genus_kr: string | null;
    species: string | null;
    species_kr: string | null;
    author: string | null;
    year: number | null;
    record_type: string | null;  // 해양기록종/담수기록종
    category_major: string | null;
    category_minor: string | null;
    has_mabik: boolean;
    has_deposit: boolean;
    has_nifs: boolean;
    source: string;
    created_at: string;
    updated_at: string;
}

export interface MbrisSearchResult {
    species: MbrisSpecies[];
    total: number;
    searchType: 'korean' | 'scientific' | 'english';
}

export class MbrisValidator {
    /**
     * 정확 매칭 우선 정렬 헬퍼 함수
     * @private
     */
    private sortByExactMatch(
        data: MbrisSpecies[],
        query: string,
        fallbackField: 'korean_name' | 'scientific_name' = 'korean_name'
    ): MbrisSpecies[] {
        const queryLower = query.toLowerCase().trim();

        return (data || []).sort((a, b) => {
            // 정확 매칭 체크 (대소문자 무시)
            const aKoreanMatch = a.korean_name?.toLowerCase().trim() === queryLower;
            const bKoreanMatch = b.korean_name?.toLowerCase().trim() === queryLower;
            const aScientificMatch = a.scientific_name?.toLowerCase().trim() === queryLower;
            const bScientificMatch = b.scientific_name?.toLowerCase().trim() === queryLower;

            const aExactMatch = aKoreanMatch || aScientificMatch;
            const bExactMatch = bKoreanMatch || bScientificMatch;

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
    async searchByKoreanName(koreanName: string): Promise<MbrisSearchResult> {
        try {
            // 1차: 정확 매칭 (초고속)
            const exactResult = await supabase
                .from('mbris_species')
                .select('*', { count: 'exact' })
                .eq('korean_name', koreanName)
                .limit(1);

            if (exactResult.error) {
                console.error('MBRIS 정확 매칭 오류:', exactResult.error);
            }

            // 정확 매칭이 있으면 관련 항목만 소수 추가
            if (exactResult.data && exactResult.data.length > 0) {
                const relatedResult = await supabase
                    .from('mbris_species')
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
            const partialResult = await supabase
                .from('mbris_species')
                .select('*', { count: 'exact' })
                .ilike('korean_name', `%${koreanName}%`)
                .limit(50);

            if (partialResult.error) {
                console.error('MBRIS 부분 매칭 오류:', partialResult.error);
                return { species: [], total: 0, searchType: 'korean' };
            }

            return {
                species: this.sortByExactMatch(partialResult.data || [], koreanName, 'korean_name'),
                total: partialResult.count || 0,
                searchType: 'korean'
            };
        } catch (error) {
            console.error('MBRIS 검색 실패:', error);
            return { species: [], total: 0, searchType: 'korean' };
        }
    }

    /**
     * 학명으로 한국명 검색
     */
    async searchByScientificName(scientificName: string): Promise<MbrisSearchResult> {
        try {
            // 정확한 매칭 우선
            let { data, error, count } = await supabase
                .from('mbris_species')
                .select('*', { count: 'exact' })
                .eq('scientific_name', scientificName);

            // 정확한 매칭이 없으면 부분 매칭
            if (!data || data.length === 0) {
                const partialResult = await supabase
                    .from('mbris_species')
                    .select('*', { count: 'exact' })
                    .ilike('scientific_name', `%${scientificName}%`)
                    .limit(100);

                data = partialResult.data;
                error = partialResult.error;
                count = partialResult.count;
            }

            if (error) {
                console.error('MBRIS 검색 오류:', error);
                return { species: [], total: 0, searchType: 'scientific' };
            }

            return {
                species: data || [],
                total: count || 0,
                searchType: 'scientific'
            };
        } catch (error) {
            console.error('MBRIS 검색 실패:', error);
            return { species: [], total: 0, searchType: 'scientific' };
        }
    }

    /**
     * 속(genus)으로 검색
     */
    async searchByGenus(genus: string): Promise<MbrisSearchResult> {
        try {
            const { data, error, count } = await supabase
                .from('mbris_species')
                .select('*', { count: 'exact' })
                .eq('genus', genus)
                .order('scientific_name')
                .limit(200);

            if (error) {
                console.error('MBRIS 검색 오류:', error);
                return { species: [], total: 0, searchType: 'scientific' };
            }

            return {
                species: data || [],
                total: count || 0,
                searchType: 'scientific'
            };
        } catch (error) {
            console.error('MBRIS 검색 실패:', error);
            return { species: [], total: 0, searchType: 'scientific' };
        }
    }

    /**
     * 입력 타입 감지 (한글/학명)
     * @private
     */
    private detectInputType(query: string): 'korean' | 'scientific' {
        // 한글 포함 → 국명
        if (/[가-힣]/.test(query)) {
            return 'korean';
        }

        // 학명 형식 (예: Homo sapiens, Canis lupus)
        // 대문자로 시작 + 공백 + 소문자
        return 'scientific';
    }

    /**
     * 통합 검색 (최적화)
     * 입력 타입 자동 감지 → 최적화된 검색 실행
     */
    async searchAll(query: string): Promise<MbrisSearchResult> {
        try {
            // 1. 입력 타입 감지로 검색 범위 축소
            const inputType = this.detectInputType(query);

            // 2. 타입별 최적화된 검색 (순차 검색 전략 사용)
            switch (inputType) {
                case 'korean':
                    return await this.searchByKoreanName(query);

                case 'scientific':
                    return await this.searchByScientificName(query);

                default:
                    // Fallback: 기존 OR 검색 (도달하지 않음)
                    return await this.searchAllFields(query);
            }
        } catch (error) {
            console.error('MBRIS 통합 검색 실패:', error);
            return { species: [], total: 0, searchType: 'korean' };
        }
    }

    /**
     * 모든 필드 검색 (Fallback)
     * @private
     */
    private async searchAllFields(query: string): Promise<MbrisSearchResult> {
        try {
            const { data, error, count } = await supabase
                .from('mbris_species')
                .select('*', { count: 'exact' })
                .or(`korean_name.ilike.%${query}%,scientific_name.ilike.%${query}%`)
                .limit(50);

            if (error) {
                console.error('MBRIS 전체 필드 검색 오류:', error);
                return { species: [], total: 0, searchType: 'korean' };
            }

            return {
                species: this.sortByExactMatch(data || [], query, 'korean_name'),
                total: count || 0,
                searchType: 'korean'
            };
        } catch (error) {
            console.error('MBRIS 전체 필드 검색 실패:', error);
            return { species: [], total: 0, searchType: 'korean' };
        }
    }

    /**
     * 기록종 유형별 검색 (해양기록종/담수기록종)
     */
    async searchByRecordType(recordType: '해양기록종' | '담수기록종'): Promise<MbrisSearchResult> {
        try {
            const { data, error, count } = await supabase
                .from('mbris_species')
                .select('*', { count: 'exact' })
                .eq('record_type', recordType)
                .order('scientific_name')
                .limit(500);

            if (error) {
                console.error('MBRIS 기록종 유형별 검색 오류:', error);
                return { species: [], total: 0, searchType: 'scientific' };
            }

            return {
                species: data || [],
                total: count || 0,
                searchType: 'scientific'
            };
        } catch (error) {
            console.error('MBRIS 기록종 유형별 검색 실패:', error);
            return { species: [], total: 0, searchType: 'scientific' };
        }
    }
}
