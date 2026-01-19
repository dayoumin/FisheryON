import { ValidationResult } from "@/app/lib/types"
import { WoRMSValidator } from "./validators/wormsValidator"
import { COLValidator } from "./validators/colValidator"
import { LPSNValidatorSupabase } from "./validators/lpsnValidatorSupabase"
import { InputValidator } from "./validators/utils"
import { ValidationHistoryManager } from "@/app/lib/validation-history"

// LPSN은 이제 Supabase를 통해서만 작동

// API 호출 간 지연 시간 (밀리초)
const API_CALL_DELAY = 1000;

// 검증 결과 병합 헬퍼 함수
function mergeValidationResult(
  currentResult: ValidationResult,
  newResult: Partial<ValidationResult>,
  databaseName: 'worms' | 'lpsn' | 'col'
): ValidationResult {
  const merged = { ...currentResult };
  
  // 데이터베이스별 결과 저장
  if (newResult[databaseName]) {
    merged[databaseName] = newResult[databaseName];
  }
  
  // 유효성이 아직 false이고 새 결과가 유효한 경우에만 업데이트
  if (newResult.isValid !== undefined && !merged.isValid) {
    merged.isValid = newResult.isValid;
    merged.status = newResult.status || merged.status;
    merged.acceptedName = newResult.acceptedName || merged.acceptedName;
    merged.authority = newResult.authority || merged.authority;
    merged.lastModified = newResult.lastModified || merged.lastModified;
    
    // 분류 정보 업데이트 (주로 WoRMS, CoL에서 제공)
    if (databaseName !== 'lpsn') {
      merged.kingdom = newResult.kingdom || merged.kingdom;
      merged.phylum = newResult.phylum || merged.phylum;
      merged.class = newResult.class || merged.class;
      merged.order = newResult.order || merged.order;
      merged.family = newResult.family || merged.family;
      merged.genus = newResult.genus || merged.genus;
    }
  }
  
  return merged;
}

// 실제 API를 호출하는 통합 함수
export const performValidation = async (
  scientificName: string,
  databases: string[]
): Promise<ValidationResult> => {
  const validation = InputValidator.validateScientificName(scientificName);
  const historyManager = ValidationHistoryManager.getInstance();
  const historyDb = historyManager.getDatabase();

  let result: ValidationResult = {
    original: scientificName,
    scientificName: validation.sanitized,
    isValid: false,
    status: "검증 중...",
    acceptedName: "",
    commonName: "",
    warnings: validation.warnings.length > 0 ? validation.warnings : undefined,
  };

  try {
    // WoRMS 데이터베이스 검증
    if (databases.includes("worms")) {
      const wormsValidator = new WoRMSValidator();
      const wormsResult = await wormsValidator.validate(scientificName);
      result = mergeValidationResult(result, wormsResult, 'worms');
      
      // 안전한 지연 (다음 API 호출 전)
      if (databases.length > 1) {
        await new Promise(resolve => setTimeout(resolve, API_CALL_DELAY));
      }
    }

    // LPSN 데이터베이스 검증 (Supabase로만 사용)
    if (databases.includes("lpsn")) {
      const lpsnValidator = new LPSNValidatorSupabase();
      const lpsnResult = await lpsnValidator.validate(scientificName);
      result = mergeValidationResult(result, lpsnResult, 'lpsn');
      
      // 안전한 지연 (다음 API 호출 전)
      if (databases.includes("col")) {
        await new Promise(resolve => setTimeout(resolve, API_CALL_DELAY));
      }
    }

    // CoL 데이터베이스 검증
    if (databases.includes("col")) {
      const colValidator = new COLValidator();
      const colResult = await colValidator.validate(scientificName);
      result = mergeValidationResult(result, colResult, 'col');
    }

    // 통계 수집 제거됨
    
    // 검증 이력 저장
    await historyDb.addEntry({
      scientificName: validation.sanitized,
      validatedName: result.acceptedName,
      koreanName: result.commonName,  // 국명이 commonName에 저장됨
      englishName: undefined,  // 영명은 현재 API에서 제공하지 않음
      isValid: result.isValid || false,
      status: result.status || "검증 완료",
      validationDate: new Date(),
      databases: {
        worms: databases.includes("worms"),
        lpsn: databases.includes("lpsn"),
        col: databases.includes("col")
      },
      validationSnapshot: {
        worms: result.worms as Record<string, unknown> | undefined,
        lpsn: result.lpsn as Record<string, unknown> | undefined,
        col: result.col as Record<string, unknown> | undefined
      },
      taxonomy: {
        kingdom: result.kingdom,
        phylum: result.phylum,
        class: result.class,
        order: result.order,
        family: result.family,
        genus: result.genus
      }
    });

  } catch (error) {
    console.error('Validation error:', error);
    result.status = "Validation Error";
    
    // 오류 발생 시에도 이력은 저장
    try {
      await historyDb.addEntry({
        scientificName: validation.sanitized,
        validatedName: "",
        koreanName: "",
        englishName: undefined,
        isValid: false,
        status: `오류: ${error instanceof Error ? error.message : '알 수 없는 오류'}`,
        validationDate: new Date(),
        databases: {
          worms: databases.includes("worms"),
          lpsn: databases.includes("lpsn"),
          col: databases.includes("col")
        },
        validationSnapshot: {},
        taxonomy: {}
      });
    } catch (historyError) {
      console.error('Failed to save validation history:', historyError);
    }
  }

  return result;
};