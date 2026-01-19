import { ValidationResult } from "@/app/lib/types";
import { Validator, WoRMSRecord } from "./types";
import {
  validateAndFormatDate,
  normalizeName,
  InputValidator,
  classifyError,
  getUserFriendlyErrorMessage
} from "./utils";
import { validateWormsEnterprise } from "@/app/services/enterprise-verifier";
import { fetchWithRetry } from "./fetchWithRetry";
import { globalAPILimiter } from "@/lib/global-api-limiter";
import { getCachedWormsResult, setCachedWormsResult } from "@/lib/worms-cache";
import * as Sentry from "@sentry/nextjs";

export class WoRMSValidator implements Validator {
  async validate(
    scientificName: string,
    batchSize: number = 1
  ): Promise<Partial<ValidationResult>> {
    const validation = InputValidator.validateScientificName(scientificName);
    const result: Partial<ValidationResult> = {
      original: scientificName,
      scientificName: validation.sanitized
    };

    try {
      // 0. 서버 사이드 캐시 확인 (서버 사이드에서만)
      if (typeof window === 'undefined') {
        const cachedResult = await getCachedWormsResult(validation.sanitized);
        if (cachedResult) {
          console.log(`[WoRMS] Cache hit for: ${validation.sanitized}`);
          return { ...result, ...cachedResult, isCached: true };
        }
      }

      // 1. 기관 네트워크 환경 확인
      const isEnterpriseNetwork = false;

      if (isEnterpriseNetwork && batchSize > 100) {
        console.log('[WoRMS] 대량 처리 시 기관 네트워크 검증 사용');
        const enterpriseResult = await validateWormsEnterprise(result.scientificName || scientificName);
        if (enterpriseResult) {
          return { ...result, ...enterpriseResult };
        }
      }

      // 2. 일반 WoRMS API 호출
      const wormsResult = await this.callWormsAPI(validation.sanitized);

      if (!wormsResult) {
        result.status = 'Not Found';
        result.worms = { valid: false, link: "" };

        // Not Found 결과도 캐싱 (12시간)
        if (typeof window === 'undefined') {
          await setCachedWormsResult(validation.sanitized, result);
        }

        return result;
      }

      // 3. 결과 처리
      const finalResult = await this.processWormsResult(result, wormsResult);

      // 4. 성공한 결과 캐싱
      if (typeof window === 'undefined') {
        await setCachedWormsResult(validation.sanitized, finalResult);
      }

      return finalResult;

    } catch (error) {
      const appError = classifyError(error);
      const { message, suggestion } = getUserFriendlyErrorMessage(appError);
      
      // Sentry에 에러 전송
      Sentry.captureException(error, {
        tags: {
          error_source: 'worms_validator',
          scientific_name: scientificName,
          error_type: appError.type
        },
        extra: {
          original_error: error,
          classified_error: appError,
          user_message: message
        }
      });
      
      if (process.env.NODE_ENV === 'development') {
        console.error("WoRMS API 호출 오류:", appError);
      }
      
      result.worms = { 
        valid: false, 
        link: "",
        error: `${message} - ${suggestion}`
      };
      return result;
    }
  }

  private async callWormsAPI(scientificName: string): Promise<WoRMSRecord | null> {
    const encodedName = encodeURIComponent(scientificName);
    const url = `https://www.marinespecies.org/rest/AphiaRecordsByMatchNames?scientificnames[]=${encodedName}&marine_only=false`;

    try {
      // 글로벌 API Rate Limiter를 통해 요청 (다중 사용자 보호)
      const response = await globalAPILimiter.executeWoRMS(async () => {
        return await fetchWithRetry(url, {
          headers: { 'Accept': 'application/json' },
          signal: AbortSignal.timeout(10000)
        }, {
          maxRetries: 3,
          initialDelay: 1000,
          onRetry: (attempt, delay) => {
            console.log(`WoRMS API retry attempt ${attempt}, waiting ${delay}ms`);
          }
        });
      });

      // 204 No Content - 결과 없음
      if (response.status === 204) {
        return null;
      }

      if (!response.ok) {
        throw new Error(`WoRMS API error: ${response.status}`);
      }

      const text = await response.text();
      if (!text || text.trim() === '') {
        return null;
      }

      const data = JSON.parse(text);
      if (!Array.isArray(data) || !data[0] || !Array.isArray(data[0])) return null;

      const records = data[0] as WoRMSRecord[];
      
      // 정확한 매칭 찾기
      const exactMatch = records.find(r => 
        normalizeName(r.scientificname) === normalizeName(scientificName)
      );
      
      // 정확한 매칭이 없으면 null 반환 (엄격한 검증)
      // 이전에는 첫 번째 결과를 반환했지만, 이제는 정확히 일치하는 경우만 유효로 처리
      return exactMatch || null;
    } catch (error) {
      console.error('WoRMS API 호출 중 오류:', error);
      return null;
    }
  }

  private async processWormsResult(
    result: Partial<ValidationResult>,
    record: WoRMSRecord
  ): Promise<Partial<ValidationResult>> {
    const isAccepted = record.status === 'accepted';
    const aphiaId = isAccepted ? record.AphiaID : record.valid_AphiaID;
    const linkUrl = `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${aphiaId}`;
    
    result.worms = {
      valid: isAccepted,
      link: linkUrl,
      aphiaId: aphiaId?.toString(),
      synonyms: [],
    };
    
    // 비해양생물 여부 확인
    if (record.isMarine === 0 && (record.isFreshwater === 1 || record.isTerrestrial === 1 || record.isBrackish === 1)) {
      result.worms.isNonMarine = true;
    }

    // 이명 및 원기재명 정보 가져오기
    if (aphiaId) {
      await this.fetchSynonyms(result, aphiaId);
      await this.fetchSources(result, aphiaId);
    }

    if (record.modified) {
      result.lastModified = validateAndFormatDate(record.modified);
    }
    
    if (isAccepted) {
      result.isValid = true;
      result.status = "Accepted";
      // 이모티콘 제거 (기본 범위의 이모지 제거)
      result.acceptedName = record.scientificname?.replace(/[\u2600-\u26FF]|[\u2700-\u27BF]/g, '').trim();
      result.authority = { name: record.authority?.trim() || '-' };
      result.kingdom = record.kingdom;
      result.phylum = record.phylum;
      result.class = record.class;
      result.order = record.order;
      result.family = record.family;
      result.genus = record.genus;
      result.rank = record.rank;
    } else {
      result.status = `무효 (${record.status})`;
      result.isValid = false;
      if (record.valid_name) {
        // 이모티콘 제거 (기본 범위의 이모지 제거)
        const cleanValidName = record.valid_name.replace(/[\u2600-\u26FF]|[\u2700-\u27BF]/g, '').trim();
        result.acceptedName = cleanValidName;
        result.status += ` - 유효명: ${cleanValidName}`;
        
        // 동의어인 경우 유효 학명의 상세 정보를 가져옴
        if (record.valid_AphiaID) {
          const validRecord = await this.fetchValidRecordDetails(record.valid_AphiaID);
          if (validRecord) {
            result.authority = { name: validRecord.authority?.trim() || '-' };
            result.kingdom = validRecord.kingdom;
            result.phylum = validRecord.phylum;
            result.class = validRecord.class;
            result.order = validRecord.order;
            result.family = validRecord.family;
            result.genus = validRecord.genus;
            result.rank = validRecord.rank;
          }
        }
      }
    }

    return result;
  }

  private async fetchSynonyms(result: Partial<ValidationResult>, aphiaId: number): Promise<void> {
    try {
      const response = await fetchWithRetry(
        `https://www.marinespecies.org/rest/AphiaSynonymsByAphiaID/${aphiaId}`,
        { 
          headers: { 'Accept': 'application/json' },
          signal: AbortSignal.timeout(10000) 
        },
        {
          maxRetries: 2,
          initialDelay: 500,
          onRetry: (attempt, delay) => {
            console.log(`WoRMS Synonyms retry attempt ${attempt}, waiting ${delay}ms`);
          }
        }
      );
      
      if (response.status === 204 || !response.ok) {
        return;
      }

      const text = await response.text();
      if (!text || text.trim() === '') {
        return;
      }

      const synonymsData = JSON.parse(text);
      if (Array.isArray(synonymsData)) {
        synonymsData.forEach((syn: { AphiaID: number; scientificname: string; status: string }) => {
          const synonymLink = `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${syn.AphiaID}`;
          if (syn.status === 'basionym') {
            result.worms!.basionym = { name: syn.scientificname, link: synonymLink };
          } else {
            result.worms!.synonyms!.push({ name: syn.scientificname, link: synonymLink });
          }
        });
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('WoRMS synonyms 가져오기 실패:', error);
      }
    }
  }

  private async fetchSources(result: Partial<ValidationResult>, aphiaId: number): Promise<void> {
    try {
      const response = await fetchWithRetry(
        `https://www.marinespecies.org/rest/AphiaSourcesByAphiaID/${aphiaId}`,
        { 
          headers: { 'Accept': 'application/json' },
          signal: AbortSignal.timeout(10000) 
        },
        {
          maxRetries: 2,
          initialDelay: 500
        }
      );
      
      if (response.status === 204 || !response.ok) {
        return;
      }

      const text = await response.text();
      if (!text || text.trim() === '') {
        return;
      }

      const sourcesData = JSON.parse(text);
      if (Array.isArray(sourcesData)) {
        const originalDesc = sourcesData.find(src => src.use === 'original description');
        if (originalDesc && result.authority) {
          result.authority.link = originalDesc.link;
        }
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('WoRMS sources 가져오기 실패:', error);
      }
    }
  }

  private async fetchValidRecordDetails(aphiaId: number): Promise<WoRMSRecord | null> {
    try {
      const response = await fetchWithRetry(
        `https://www.marinespecies.org/rest/AphiaRecordByAphiaID/${aphiaId}`,
        {
          headers: { 'Accept': 'application/json' },
          signal: AbortSignal.timeout(10000)
        },
        {
          maxRetries: 2,
          initialDelay: 500
        }
      );
      
      if (response.status === 204 || !response.ok) {
        return null;
      }

      const text = await response.text();
      if (!text || text.trim() === '') {
        return null;
      }

      return JSON.parse(text) as WoRMSRecord;
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('WoRMS 유효 학명 정보 가져오기 실패:', error);
      }
      return null;
    }
  }

  isSupported(): boolean {
    return true;
  }
}