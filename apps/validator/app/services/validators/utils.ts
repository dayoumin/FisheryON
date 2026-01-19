import { API_RATE_LIMIT } from "@/app/constants";
import { getEnterpriseNetworkAdapter } from "@/lib/enterprise-network";

// 날짜 유효성 검사 및 포맷팅 함수
export function validateAndFormatDate(dateString: string | undefined): string {
  if (!dateString) return '-';
  
  try {
    const date = new Date(dateString);
    
    // 날짜가 유효한지 확인
    if (isNaN(date.getTime())) {
      return '-';
    }
    
    // 미래 날짜인지 확인 (데이터 오류 방지)
    const now = new Date();
    if (date > now) {
      return '-';
    }
    
    // 1900년 이전 날짜인지 확인 (데이터 오류 방지)
    if (date.getFullYear() < 1900) {
      return '-';
    }
    
    // YYYY-MM-DD 형식으로 포맷
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    return `${year}-${month}-${day}`;
  } catch (error) {
    console.error('날짜 파싱 오류:', dateString, error);
    return '-';
  }
}

// 학명 정규화 함수
export function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, ' ');
}

// API 호출 옵션 인터페이스
export interface SafeApiCallOptions extends RequestInit {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

// 통합된 안전한 API 호출 함수
export async function safeApiCall<T = Response>(
  url: string,
  options: SafeApiCallOptions = {}
): Promise<T> {
  const {
    timeout = 10000,
    retries = 3,
    retryDelay = 1000,
    ...fetchOptions
  } = options;

  // AbortController 설정
  const { controller, timeoutId } = createAbortController(timeout);
  
  const makeRequest = async (attemptCount = 0): Promise<T> => {
    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      // JSON 응답인 경우 파싱, 아니면 Response 반환
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const text = await response.text();
        // 빈 응답 처리
        if (!text || text.trim() === '') {
          return null as unknown as T;
        }
        try {
          return JSON.parse(text) as T;
        } catch (e) {
          if (process.env.NODE_ENV === 'development') {
            console.error('JSON 파싱 오류:', e, 'Response text:', text.substring(0, 100));
          }
          throw createError('JSON 파싱 오류', ErrorType.PARSING, 422);
        }
      }
      
      return response as unknown as T;
    } catch (error) {
      clearTimeout(timeoutId);
      
      // 재시도 로직
      if (attemptCount < retries - 1) {
        const delay = Math.pow(API_RATE_LIMIT.BACKOFF_MULTIPLIER, attemptCount) * retryDelay;
        if (process.env.NODE_ENV === 'development') {
          console.warn(`API call failed, retrying in ${delay}ms (attempt ${attemptCount + 2}/${retries})`);
        }
        await new Promise(resolve => setTimeout(resolve, delay));
        return makeRequest(attemptCount + 1);
      }
      
      throw error;
    }
  };
  
  return makeRequest();
}

// 기존 함수와의 호환성을 위한 래퍼
export async function safeApiCallLegacy<T>(
  apiCall: () => Promise<T>,
  retryCount = 0
): Promise<T> {
  try {
    return await apiCall();
  } catch (error) {
    if (retryCount < 3) {
      const delay = Math.pow(API_RATE_LIMIT.BACKOFF_MULTIPLIER, retryCount) * 1000;
      if (process.env.NODE_ENV === 'development') {
        console.warn(`API call failed, retrying in ${delay}ms (attempt ${retryCount + 1}/3)`);
      }
      await new Promise(resolve => setTimeout(resolve, delay));
      return safeApiCallLegacy(apiCall, retryCount + 1);
    }
    throw error;
  }
}

// Enterprise network adapter 가져오기
export function getNetworkAdapter() {
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return getEnterpriseNetworkAdapter();
  }
  return null;
}

// Input validation 헬퍼
export class InputValidator {
  static validateScientificName(name: string): {
    isValid: boolean;
    sanitized: string;
    warnings: string[];
  } {
    const warnings: string[] = [];
    let sanitized = name.trim();
    
    // 기본 유효성 검사
    if (!sanitized || sanitized.length < 2) {
      return { isValid: false, sanitized, warnings: ['학명이 너무 짧습니다'] };
    }
    
    // 특수문자 제거 (일부 허용)
    const allowedSpecialChars = /[^a-zA-Z\s\-.'()×]/g;
    if (allowedSpecialChars.test(sanitized)) {
      warnings.push('특수문자가 제거되었습니다');
      sanitized = sanitized.replace(allowedSpecialChars, '');
    }
    
    // 연속된 공백 제거
    sanitized = sanitized.replace(/\s+/g, ' ');
    
    // 학명 형식 검사 (속명 + 종소명)
    const parts = sanitized.split(' ');
    if (parts.length < 2) {
      warnings.push('학명은 최소 2개 단어로 구성되어야 합니다');
    }
    
    // 대소문자 자동 수정
    if (parts.length >= 2) {
      // 속명: 첫 글자 대문자, 나머지 소문자
      if (parts[0]) {
        const originalGenus = parts[0];
        parts[0] = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).toLowerCase();
        if (originalGenus !== parts[0]) {
          warnings.push(`속명 "${originalGenus}"을(를) "${parts[0]}"(으)로 자동 수정했습니다`);
        }
      }
      
      // 종소명: 모두 소문자
      if (parts[1]) {
        const originalSpecies = parts[1];
        parts[1] = parts[1].toLowerCase();
        if (originalSpecies !== parts[1]) {
          warnings.push(`종소명 "${originalSpecies}"을(를) "${parts[1]}"(으)로 자동 수정했습니다`);
        }
      }
      
      // 아종명이 있는 경우 (예: subsp., var. 등)
      for (let i = 2; i < parts.length; i++) {
        if (!['subsp.', 'var.', 'f.', 'nothosubsp.', 'nothovar.'].includes(parts[i])) {
          const original = parts[i];
          parts[i] = parts[i].toLowerCase();
          if (original !== parts[i] && !/\d/.test(original)) { // 숫자가 포함된 경우는 제외
            warnings.push(`"${original}"을(를) "${parts[i]}"(으)로 자동 수정했습니다`);
          }
        }
      }
      
      sanitized = parts.join(' ');
    }
    
    return {
      isValid: parts.length >= 2,
      sanitized,
      warnings
    };
  }
}

// COL 분류 정보의 완성도를 점수로 계산하는 헬퍼 함수
export function getClassificationScore(classification: Array<{ name: string; rank: string }>): number {
  if (!classification || !Array.isArray(classification)) return 0;
  
  // 주요 분류 계급의 존재 여부로 점수 계산
  const importantRanks = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'];
  let score = classification.length; // 기본 점수는 분류 항목 수
  
  // 중요한 분류 계급이 있으면 추가 점수
  for (const rank of importantRanks) {
    if (classification.some(c => c.rank === rank)) {
      score += 10; // 중요한 계급마다 10점 추가
    }
  }
  
  return score;
}

// API 타임아웃 생성 헬퍼
export function createAbortController(timeoutMs: number): { 
  controller: AbortController; 
  timeoutId: NodeJS.Timeout;
} {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  return { controller, timeoutId };
}

// 에러 타입 정의
export enum ErrorType {
  NETWORK = 'NETWORK',
  TIMEOUT = 'TIMEOUT',
  API_ERROR = 'API_ERROR',
  VALIDATION = 'VALIDATION',
  AUTH = 'AUTH',
  PARSING = 'PARSING',
  UNKNOWN = 'UNKNOWN'
}

export interface AppError extends Error {
  type: ErrorType;
  statusCode?: number;
  context?: Record<string, unknown>;
}

// 에러 생성 헬퍼
export function createError(
  message: string, 
  type: ErrorType, 
  statusCode?: number,
  context?: Record<string, unknown>
): AppError {
  const error = new Error(message) as AppError;
  error.type = type;
  error.statusCode = statusCode;
  error.context = context;
  return error;
}

// 에러 분류 헬퍼
export function classifyError(error: unknown): AppError {
  if (error instanceof Error) {
    const appError = error as AppError;
    if (appError.type) return appError;
    
    // 기존 에러 분류
    if (error.name === 'AbortError') {
      return createError(
        '요청 시간 초과',
        ErrorType.TIMEOUT,
        408
      );
    }
    
    if (error.message.includes('fetch failed') || error.message.includes('ECONNREFUSED')) {
      return createError(
        '네트워크 연결 실패',
        ErrorType.NETWORK,
        503
      );
    }
    
    if (error.message.includes('401') || error.message.includes('Unauthorized')) {
      return createError(
        '인증 실패',
        ErrorType.AUTH,
        401
      );
    }
    
    if (error.message.includes('JSON')) {
      return createError(
        'JSON 파싱 오류',
        ErrorType.PARSING,
        422
      );
    }
    
    return createError(
      error.message,
      ErrorType.UNKNOWN,
      500
    );
  }
  
  return createError(
    '알 수 없는 오류',
    ErrorType.UNKNOWN,
    500
  );
}

// 사용자 친화적 에러 메시지 생성
export function getUserFriendlyErrorMessage(error: AppError): {
  message: string;
  suggestion: string;
} {
  switch (error.type) {
    case ErrorType.NETWORK:
      return {
        message: '서버 연결에 실패했습니다',
        suggestion: '인터넷 연결을 확인하고 잠시 후 다시 시도해주세요'
      };
    case ErrorType.TIMEOUT:
      return {
        message: '서버 응답 시간이 초과되었습니다',
        suggestion: '네트워크 상태를 확인하거나 잠시 후 다시 시도해주세요'
      };
    case ErrorType.AUTH:
      return {
        message: '인증에 실패했습니다',
        suggestion: '계정 정보를 확인하고 다시 시도해주세요'
      };
    case ErrorType.API_ERROR:
      return {
        message: 'API 서비스 오류가 발생했습니다',
        suggestion: '잠시 후 다시 시도해주세요'
      };
    case ErrorType.PARSING:
      return {
        message: '데이터 처리 중 오류가 발생했습니다',
        suggestion: '입력 데이터를 확인하고 다시 시도해주세요'
      };
    default:
      return {
        message: '처리 중 오류가 발생했습니다',
        suggestion: '문제가 지속되면 관리자에게 문의해주세요'
      };
  }
}