import { ValidationResult } from "@/app/lib/types";
import { Validator, COLSearchResult, COLUsage } from "./types";
import {
  validateAndFormatDate,
  normalizeName,
  InputValidator,
  getClassificationScore,
  safeApiCall,
  classifyError,
  getUserFriendlyErrorMessage
} from "./utils";
import { globalAPILimiter } from "@/lib/global-api-limiter";
import { COL_API } from "@/app/config/external-apis";

// CoL API/웹사이트 URL 헬퍼
const getColApiUrl = (path: string) => `${COL_API.BASE_URL}/dataset/${COL_API.DATASET_ID}${path}`;
const getColWebUrl = (taxonId: string) => `https://www.catalogueoflife.org/data/taxon/${taxonId}`;

interface COLApiResponse {
  result: COLSearchResult[];
  total: number;
}

interface COLSynonymData {
  homotypic?: Array<{
    id: string;
    name?: {
      scientificName?: string;
      authorship?: string;
    };
  }>;
  heterotypic?: Array<{
    id: string;
    name?: {
      scientificName?: string;
      authorship?: string;
    };
  }>;
  result?: Array<{
    id: string;
    usage?: {
      name?: {
        scientificName?: string;
        authorship?: string;
      };
    };
    name?: {
      scientificName?: string;
      authorship?: string;
    };
    scientificName?: string;
  }>;
}

/**
 * ⚠️ 서버 전용 코드 - 클라이언트에서 사용 금지
 *
 * 이 파일은 반드시 서버사이드에서만 실행되어야 합니다.
 * 클라이언트에서는 validateNamesAPI()를 통해 서버 API를 호출하세요.
 *
 * @server-only
 */
export class COLValidator implements Validator {
  async validate(
    scientificName: string
  ): Promise<Partial<ValidationResult>> {
    const validation = InputValidator.validateScientificName(scientificName);
    const result: Partial<ValidationResult> = {
      original: scientificName,
      scientificName: validation.sanitized,
      col: { valid: false, link: '' } // col 객체 초기화
    };

    try {
      const colData = await this.searchCOL(validation.sanitized);
      
      if (!colData) {
        result.status = 'Not Found';
        result.col = { valid: false, link: '' };
        return result;
      }

      return this.processCOLResult(result, colData);

    } catch (error) {
      const appError = classifyError(error);
      const { message, suggestion } = getUserFriendlyErrorMessage(appError);
      
      if (process.env.NODE_ENV === 'development') {
        console.error("CoL API 처리 중 오류:", appError);
      }
      
      result.status = 'Error';
      result.col = { 
        valid: false,
        link: '',
        error: message,
        details: {
          status: "error",
          message: appError.message,
          suggestion: suggestion
        }
      };
      
      return result;
    }
  }

  private async searchCOL(scientificName: string): Promise<COLSearchResult | null> {
    const url = getColApiUrl('/nameusage/search');
    const params = new URLSearchParams({
      q: scientificName,
      limit: '20'
    });

    const fullUrl = `${url}?${params.toString()}`;

    try {
      // 글로벌 API Rate Limiter를 통해 요청 (다중 사용자 보호)
      const data = await globalAPILimiter.executeCOL(async () => {
        return await safeApiCall<COLApiResponse>(fullUrl, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'ScientificNameValidator/1.0'
          },
          timeout: 10000
        });
      });
      
      if (!data.result || !Array.isArray(data.result) || data.result.length === 0) {
        return null;
      }

      // 정확한 매칭 찾기
      const exactMatch = this.findExactMatch(data.result, scientificName);
      return exactMatch;

    } catch (error) {
      throw error;
    }
  }

  private findExactMatch(results: COLSearchResult[], requestedName: string): COLSearchResult | null {
    const normalizedRequest = normalizeName(requestedName);
    
    // 임시 디버그 - Asellus aquaticus 확인
    if (requestedName.toLowerCase().includes('asellus aquaticus')) {
      console.error(`[DEBUG] CoL search results for "${requestedName}":`, results.length, 'results');
      results.forEach((item, index) => {
        console.error(`[DEBUG] Result ${index}:`, {
          scientificName: item.usage?.name?.scientificName,
          status: item.usage?.status,
          authorship: item.usage?.name?.authorship,
          id: item.id,
          rank: (item.usage as COLUsage & {rank?: string})?.rank
        });
      });
    }
    
    // 1차: 정확한 이름 매칭 + accepted 상태 우선
    const exactMatches = results.filter(item => 
      item.usage?.name?.scientificName && 
      normalizeName(item.usage.name.scientificName) === normalizedRequest
    );

    if (exactMatches.length > 0) {
      // 정확히 매칭되는 것 중에서 accepted 상태 우선
      const acceptedExact = exactMatches.find(item => 
        item.usage?.status?.toLowerCase().includes('accepted')
      );
      if (acceptedExact) return acceptedExact;
      
      // accepted가 없으면 첫 번째 정확한 매칭 반환
      return exactMatches[0];
    }

    // 2차: 속명과 아속명을 고려한 매칭 (예: Daphnia magna vs Daphnia (Ctenodaphnia) magna)
    const requestWithoutSubgenus = normalizedRequest.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    const subgenusMatches = results.filter(item => {
      if (!item.usage?.name?.scientificName) return false;
      const itemWithoutSubgenus = normalizeName(item.usage.name.scientificName)
        .replace(/\s*\([^)]*\)\s*/g, ' ').trim();
      return itemWithoutSubgenus === requestWithoutSubgenus;
    });

    if (subgenusMatches.length > 0) {
      const acceptedSubgenus = subgenusMatches.find(item => 
        item.usage?.status?.toLowerCase().includes('accepted')
      );
      if (acceptedSubgenus) return acceptedSubgenus;
      return subgenusMatches[0];
    }

    // 3차: accepted 상태만 필터링
    const acceptedResults = results.filter(item => 
      item.usage?.status?.toLowerCase().includes('accepted')
    );

    if (acceptedResults.length === 1) return acceptedResults[0];

    // 4차: 분류 정보 완성도로 선택
    if (acceptedResults.length > 1) {
      return acceptedResults.reduce((best, current) => {
        const bestScore = getClassificationScore(best.classification || []);
        const currentScore = getClassificationScore(current.classification || []);
        return currentScore > bestScore ? current : best;
      });
    }

    // 5차: synonym 중에서 accepted name이 있는 것 선택
    const synonymWithAccepted = results.find(item => 
      item.usage?.status?.toLowerCase().includes('synonym') && 
      item.usage?.accepted
    );

    return synonymWithAccepted || results[0];
  }

  private async processCOLResult(
    result: Partial<ValidationResult>,
    colData: COLSearchResult
  ): Promise<Partial<ValidationResult>> {
    const usage = colData.usage;
    if (!usage) {
      result.status = '결과 없음';
      return Promise.resolve(result);
    }

    const returnedSciName = usage.name?.scientificName || '';
    const requestedSciName = result.scientificName || '';
    const isExactMatch = normalizeName(returnedSciName) === normalizeName(requestedSciName);
    
    const usageStatus = usage.status || '';
    const isValidStatus = usageStatus.toLowerCase().includes('accepted') || 
                         (usageStatus.toLowerCase().includes('synonym') && usage.accepted);
    const isValid = isValidStatus && isExactMatch;

    result.col = {
      valid: isValid || false,
      link: '',
      id: colData.id,
      synonyms: []
    };
    
    // URL 및 소스 설정
    this.setUrlAndSource(result, colData);

    if (isValid) {
      // synonym인 경우 현재 유효한 학명 정보 제공
      if (usageStatus.toLowerCase().includes('synonym') && usage.accepted) {
        result.status = 'Accepted (Synonym)';
        result.isValid = true;
        result.acceptedName = usage.accepted.name?.scientificName || result.scientificName;
        
        // accepted 필드에서 직접 authorship 가져오기
        const acceptedAuthorship = usage.accepted.name?.authorship;
        console.log('[DEBUG] Synonym detected, accepted authorship from response:', acceptedAuthorship);
        
        if (acceptedAuthorship) {
          result.authority = { 
            name: acceptedAuthorship.replace(/^[(]|[)]$/g, '').trim()
          };
        }
        
        // accepted 필드에서 날짜 정보 가져오기
        if (usage.accepted.scrutinizerDate || usage.accepted.modified || usage.accepted.created) {
          this.setUpdateDate(result, usage.accepted as COLUsage);
        }
        
        // 추가 정보가 필요한 경우에만 상세 API 호출
        const acceptedId = usage.acceptedName?.id || usage.accepted?.id;
        if (acceptedId && !acceptedAuthorship) {
          console.log('[DEBUG] Fetching additional details for accepted ID:', acceptedId);
          
          const acceptedDetails = await this.fetchAcceptedNameDetails(acceptedId);
          console.log('[DEBUG] Accepted name details:', JSON.stringify(acceptedDetails, null, 2));
          
          if (acceptedDetails && acceptedDetails.usage) {
            // authorship이 없었다면 상세 정보에서 가져오기
            if (!acceptedAuthorship) {
              const authorship = acceptedDetails.usage.name?.authorship || '';
              console.log('[DEBUG] Accepted name authorship from details:', authorship);
              
              result.authority = { 
                name: authorship ? authorship.replace(/^[(]|[)]$/g, '').trim() : '-'
              };
            }
            
            // 날짜 정보가 없었다면 업데이트
            if (!result.lastModified) {
              this.setUpdateDate(result, acceptedDetails.usage);
            }
            
            // accepted name의 분류 정보로 업데이트
            if (acceptedDetails.classification) {
              this.setClassification(result, acceptedDetails.classification);
            }
            
            // accepted name의 이명 정보 가져오기
            if (acceptedDetails.id) {
              await this.fetchSynonyms(result, acceptedDetails.id);
            }
          }
        }
        
        // 이명 정보는 항상 가져오기 (accepted ID가 있는 경우)
        if (acceptedId) {
          await this.fetchSynonyms(result, acceptedId);
        } else {
          console.log('[DEBUG] No accepted ID found for fetching synonyms');
        }
      } else {
        result.status = 'Accepted';
        result.isValid = true;
        result.acceptedName = returnedSciName;
        
        // 권위자 정보 확인
        const authorship = usage.name?.authorship || '';
        
        // 임시 디버그 - Asellus aquaticus
        if (returnedSciName.toLowerCase().includes('asellus aquaticus')) {
          console.error('[DEBUG] Selected result:', {
            scientificName: returnedSciName,
            authorship: authorship,
            hasAuthorship: !!authorship,
            usageNameExists: !!usage.name,
            fullUsage: JSON.stringify(usage),
            id: colData.id
          });
        }
                        
        if (authorship && authorship.trim()) {
          // 괄호 제거하되 빈 문자열이 되지 않도록 처리
          const cleanedAuthorship = authorship.replace(/^\(|\)$/g, '').trim();
          result.authority = { 
            name: cleanedAuthorship || authorship.trim()
          };
        } else {
          // authorship이 없는 경우 기본값 설정
          result.authority = { name: '-' };
        }
        
        // 업데이트 날짜 처리
        this.setUpdateDate(result, usage);
        
        // 분류 정보 설정
        this.setClassification(result, colData.classification);
        
        // 이명 정보 가져오기
        if (colData.id) {
          await this.fetchSynonyms(result, colData.id);
        }
      }
      
    } else if (returnedSciName.toLowerCase().includes(requestedSciName.toLowerCase()) || 
               requestedSciName.toLowerCase().includes(returnedSciName.toLowerCase())) {
      result.status = 'Partial Match';
      result.isValid = false;
      result.acceptedName = returnedSciName;
      
      // synonym인 경우 accepted name의 정보 가져오기
      const acceptedId = usage.acceptedName?.id || usage.accepted?.id;
      if (usageStatus.toLowerCase().includes('synonym') && acceptedId) {
        const acceptedDetails = await this.fetchAcceptedNameDetails(acceptedId);
        if (acceptedDetails && acceptedDetails.usage) {
          result.acceptedName = acceptedDetails.usage.name?.scientificName || returnedSciName;
          result.authority = { 
            name: acceptedDetails.usage.name?.authorship?.replace(/^[(]|[)]$/g, '').trim() || '-' 
          };
          this.setUpdateDate(result, acceptedDetails.usage);
          // accepted name의 분류 정보
          if (acceptedDetails.classification) {
            this.setClassification(result, acceptedDetails.classification);
          }
        }
      } else {
        // accepted name이 없으면 현재 정보 사용
        result.authority = { 
          name: usage.name?.authorship?.replace(/^[(]|[)]$/g, '').trim() || '-' 
        };
        this.setUpdateDate(result, usage);
        // 현재 학명의 분류 정보
        this.setClassification(result, colData.classification);
      }
    } else {
      result.status = 'No Match';
      result.isValid = false;
      result.acceptedName = returnedSciName;
      
      // synonym인 경우 accepted name의 정보 가져오기
      const acceptedId = usage.acceptedName?.id || usage.accepted?.id;
      if (usageStatus.toLowerCase().includes('synonym') && acceptedId) {
        const acceptedDetails = await this.fetchAcceptedNameDetails(acceptedId);
        if (acceptedDetails && acceptedDetails.usage) {
          result.acceptedName = acceptedDetails.usage.name?.scientificName || returnedSciName;
          result.authority = { 
            name: acceptedDetails.usage.name?.authorship?.replace(/^[(]|[)]$/g, '').trim() || '-' 
          };
          this.setUpdateDate(result, acceptedDetails.usage);
          // accepted name의 분류 정보
          if (acceptedDetails.classification) {
            this.setClassification(result, acceptedDetails.classification);
          }
        }
      } else {
        // accepted name이 없으면 현재 정보 사용
        result.authority = { 
          name: usage.name?.authorship?.replace(/^[(]|[)]$/g, '').trim() || '-' 
        };
        this.setUpdateDate(result, usage);
        // 현재 학명의 분류 정보
        this.setClassification(result, colData.classification);
      }
    }

    return result;
  }

  private async fetchAcceptedNameDetails(acceptedId: string): Promise<COLSearchResult | null> {
    const url = getColApiUrl(`/taxon/${acceptedId}`);

    console.log('[DEBUG] Fetching accepted name from:', url);

    try {
      // 서버사이드에서만 실행
      if (typeof window !== 'undefined') {
        throw new Error('CoL API는 서버를 통해서만 호출 가능합니다');
      }

      const data = await safeApiCall<Record<string, unknown>>(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'ScientificNameValidator/1.0'
        },
        timeout: 10000
      });

      console.log('[DEBUG] Accepted name API response:', JSON.stringify(data, null, 2));

      if (!data) return null;

      // Transform the taxon response to match COLSearchResult structure
      return {
        id: acceptedId,
        ...data
      } as unknown as COLSearchResult;
    } catch (error) {
      console.error('Failed to fetch accepted name details:', error);
      return null;
    }
  }

  private async fetchSynonyms(result: Partial<ValidationResult>, taxonId: string): Promise<void> {
    try {
      const url = getColApiUrl(`/taxon/${taxonId}/synonyms`);
      
      console.log('[DEBUG] Fetching CoL synonyms from:', url);
      
      // 서버사이드에서만 실행
      if (typeof window !== 'undefined') {
        throw new Error('CoL API는 서버를 통해서만 호출 가능합니다');
      }

      const synonymsData = await safeApiCall<COLSynonymData>(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'ScientificNameValidator/1.0'
        },
        timeout: 10000
      });
      
      console.log('[DEBUG] CoL synonyms response:', JSON.stringify(synonymsData, null, 2));
      
      if (synonymsData) {
        const synonyms: Array<{ name: string; link: string }> = [];
        
        // homotypic synonyms 처리
        if (synonymsData.homotypic && Array.isArray(synonymsData.homotypic)) {
          synonymsData.homotypic.forEach((syn) => {
            const scientificName = syn.name?.scientificName || '-';
            const authorship = syn.name?.authorship || '';
            
            synonyms.push({
              name: authorship ? `${scientificName} ${authorship}` : scientificName,
              link: getColWebUrl(syn.id)
            });
          });
        }
        
        // heterotypic synonyms 처리
        if (synonymsData.heterotypic && Array.isArray(synonymsData.heterotypic)) {
          synonymsData.heterotypic.forEach((syn) => {
            const scientificName = syn.name?.scientificName || '-';
            const authorship = syn.name?.authorship || '';
            
            synonyms.push({
              name: authorship ? `${scientificName} ${authorship}` : scientificName,
              link: getColWebUrl(syn.id)
            });
          });
        }
        
        // result 배열이 있는 경우 (구버전 API 호환성)
        if (synonymsData.result && Array.isArray(synonymsData.result)) {
          synonymsData.result.forEach((syn) => {
            const scientificName = syn.usage?.name?.scientificName || 
                                  syn.name?.scientificName || 
                                  syn.scientificName || 
                                  '-';
            const authorship = syn.usage?.name?.authorship || syn.name?.authorship || '';
            
            synonyms.push({
              name: authorship ? `${scientificName} ${authorship}` : scientificName,
              link: getColWebUrl(syn.id)
            });
          });
        }
        
        if (result.col) {
          result.col.synonyms = synonyms;
        }
        console.log('[DEBUG] Total synonyms found:', synonyms.length);
      }
    } catch (error) {
      console.error('CoL synonyms 가져오기 실패:', error);
    }
  }

  private setUrlAndSource(result: Partial<ValidationResult>, colData: COLSearchResult): void {
    if (!result.col) return;

    const usage = colData.usage;

    // CoL 페이지 링크는 항상 포함
    const colUrl = getColWebUrl(colData.id);

    // 원본 소스 링크 (있는 경우)
    const sourceUrl = usage?.link;
    let linkSource = 'COL';

    if (sourceUrl) {
      if (sourceUrl.includes('marinespecies.org')) {
        linkSource = 'WoRMS';
      } else if (sourceUrl.includes('mycobank.org')) {
        linkSource = 'MycoBank';
      } else if (sourceUrl.includes('indexfungorum.org')) {
        linkSource = 'Index Fungorum';
      } else if (sourceUrl.includes('ipni.org')) {
        linkSource = 'IPNI';
      } else if (sourceUrl.includes('itis.gov')) {
        linkSource = 'ITIS';
      } else if (sourceUrl.includes('fishbase.org')) {
        linkSource = 'FishBase';
      } else if (sourceUrl.includes('gbif.org')) {
        linkSource = 'GBIF';
      } else if (sourceUrl.includes('lpsn.dsmz.de')) {
        linkSource = 'LPSN';
      }
    }

    // 기존 호환성 유지하면서 새 필드 추가
    result.col.link = colUrl;              // 메인 링크는 CoL 페이지
    result.col.url = sourceUrl || colUrl;  // 기존 코드 호환성
    result.col.colUrl = colUrl;            // CoL 직접 링크 추가
    result.col.sourceUrl = sourceUrl;      // 원본 DB 링크
    result.col.linkSource = linkSource;
  }

  private setClassification(result: Partial<ValidationResult>, classification?: Array<{ name: string; rank: string }>): void {
    if (!result.col) return;
    if (!classification || !Array.isArray(classification)) return;

    const findBestRank = (rank: string): string | undefined => {
      const candidates = classification.filter(c => c.rank === rank);
      if (candidates.length === 0) return undefined;
      if (candidates.length === 1) return candidates[0].name;

      // 여러 개인 경우 우선순위 지정
      const preferred = candidates.find(c => {
        const name = c.name;
        return (
          rank === 'kingdom' && ['Animalia', 'Plantae', 'Fungi'].includes(name) ||
          rank === 'phylum' && name === 'Chordata' ||
          rank === 'class' && name === 'Mammalia' ||
          rank === 'order' && name === 'Primates' ||
          rank === 'family' && name === 'Hominidae'
        );
      });

      return preferred ? preferred.name : candidates[candidates.length - 1].name;
    };

    result.col.kingdom = findBestRank('kingdom');
    result.col.phylum = findBestRank('phylum');
    result.col.class = findBestRank('class');
    result.col.order = findBestRank('order');
    result.col.family = findBestRank('family');
    result.col.genus = findBestRank('genus');

    // 공통 필드에도 설정
    result.kingdom = result.col.kingdom;
    result.phylum = result.col.phylum;
    result.class = result.col.class;
    result.order = result.col.order;
    result.family = result.col.family;
    result.genus = result.col.genus;
  }

  private setUpdateDate(result: Partial<ValidationResult>, usage: COLUsage): void {
    if (!result.col) return;

    let updatedAt = null;
    let dateSource = null;

    // 우선순위대로 날짜 확인
    if (usage.scrutinizerDate) {
      updatedAt = usage.scrutinizerDate;
      dateSource = "전문가 검토";
    } else if (usage.modified) {
      updatedAt = usage.modified;
      dateSource = "수정일";
    } else if (usage.created) {
      updatedAt = usage.created;
      dateSource = "생성일";
    }

    if (updatedAt) {
      // ISO 날짜 형식 처리
      if (typeof updatedAt === 'string' && updatedAt.match(/^\d{4}-\d{2}-\d{2}$/)) {
        result.col.updatedAt = validateAndFormatDate(updatedAt + 'T00:00:00');
      } else {
        result.col.updatedAt = validateAndFormatDate(updatedAt);
      }

      if (dateSource) {
        result.col.dateSource = dateSource;
      }

      result.lastModified = result.col.updatedAt;
    }
  }

  isSupported(): boolean {
    return true;
  }
}