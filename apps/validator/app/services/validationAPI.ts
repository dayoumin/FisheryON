import { ValidationResult } from '@/app/lib/types';
import { API_ENDPOINTS } from '../constants';
import { getApiEndpoint } from '@/app/lib/api-config';
import { sessionCache } from '@/app/lib/session-cache';
import { preprocessScientificName } from '@/app/lib/name-preprocessing';

// 모든 검증은 서버 API를 통해서만 수행
// 브라우저에서 직접 데이터베이스 API 호출 불가 (CORS 정책)

export async function checkDatabaseStatusAPI() {
  const response = await fetch(getApiEndpoint(API_ENDPOINTS.CHECK_DB_STATUS));
  if (!response.ok) throw new Error('Database status check failed');
  return response.json();
}

interface APIError {
  message: string;
  code?: string;
  details?: {
    retryAfter?: number;
    [key: string]: unknown;
  };
}

export async function validateNamesAPI(names: string[], databases: string[]) {
  // 속명 약어 확장 전처리 (E. coli → Escherichia coli)
  const processedNames = names.map(preprocessScientificName);

  // 웹 환경에서는 세션 캐시 확인
  if (names.length === 1 && databases.length === 1) {
    // 원본 이름(E. coli)으로 먼저 캐시 확인
    let cachedResult = sessionCache.get(names[0], databases[0]);

    // 전처리된 이름(Escherichia coli)으로도 확인
    if (!cachedResult && processedNames[0] !== names[0]) {
      cachedResult = sessionCache.get(processedNames[0], databases[0]);
    }

    if (cachedResult) {
      console.log('[DEBUG] Cache hit for:', names[0], databases[0]);

      // 기존 캐시에 authority가 없으면 캐시 무효화
      const result = cachedResult as ValidationResult;
      if (databases[0] === 'col' && !result.authority) {
        console.log('[DEBUG] Invalidating cache due to missing authority');
        sessionCache.remove(names[0], databases[0]);
        sessionCache.remove(processedNames[0], databases[0]);
      } else {
        console.log('[DEBUG] Using cached result');
        return [result];
      }
    }
  }

  // LPSN은 이제 Supabase를 통해서만 작동

  try {

    const response = await fetch(getApiEndpoint(API_ENDPOINTS.VALIDATE_NAMES), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ names: processedNames, databases }),
  });
    
    
    // 전역 객체에 응답 저장 (UsageLimitInfo 컴포넌트에서 사용)
    if (typeof window !== 'undefined') {
      window.lastApiResponse = response;
      window.dispatchEvent(new Event('apiCallComplete'));
    }
    
    if (!response.ok) {
      let errorMessage = '검증 중 오류가 발생했습니다.';
      
      try {
        const errorData = await response.json() as APIError;
        
        if (response.status === 429) {
          errorMessage = 'API 요청 제한에 도달했습니다. 잠시 후 다시 시도해주세요.';
        } else if (response.status === 503) {
          errorMessage = '데이터베이스 서버가 일시적으로 사용할 수 없습니다.';
        } else if (response.status >= 500) {
          errorMessage = '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
        } else if (errorData.message) {
          errorMessage = errorData.message;
        }
        
        if (errorData.code === 'RATE_LIMIT') {
          const retryAfter = errorData.details?.retryAfter || 60;
          errorMessage = `API 요청 제한: ${retryAfter}초 후에 다시 시도해주세요.`;
        }
      } catch {
        // JSON 파싱 실패 시 기본 메시지 사용
        const errorText = await response.text();
        console.error('API 오류 응답:', errorText);
      }
      
      throw new Error(errorMessage);
    }
    
    const result = await response.json();
    
    // 웹 환경에서 세션 캐시에 저장 (성공한 결과만)
    // 원본 이름과 전처리된 이름 모두 캐시 저장 (E. coli / Escherichia coli 모두 캐시)
    if (names.length === 1 && databases.length === 1 && result.results && result.results.length > 0) {
      console.log('[DEBUG] API response for:', names[0], databases[0]);
      const apiResult = result.results[0];

      // authority가 있는 경우에만 캐시 저장
      if (apiResult.authority || apiResult.status === '결과 없음') {
        console.log('[DEBUG] Saving to cache with authority:', apiResult.authority);
        // 원본 이름으로 캐시
        sessionCache.set(names[0], databases[0], apiResult);
        // 전처리된 이름이 다르면 추가 캐시
        if (processedNames[0] !== names[0]) {
          sessionCache.set(processedNames[0], databases[0], apiResult);
        }
      } else {
        console.log('[DEBUG] Not caching result without authority');
      }
    }

    // 단일 이름 검증 시 결과 배열로 반환
    if (processedNames.length === 1 && result.results) {
      return result.results;
    }
    
    return result;
  } catch (error) {
    console.error('API 호출 중 오류:', error);
    
    if (error instanceof TypeError) {
      if (error.message.includes('fetch')) {
        throw new Error('네트워크 연결 오류: 서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요.');
      } else if (error.message.includes('NetworkError')) {
        throw new Error('네트워크 연결이 불안정합니다. 인터넷 연결을 확인해주세요.');
      }
    }
    
    throw error;
  }
}

export async function parseFileAPI(file: File) {
  try {
    const formData = new FormData();
    formData.append('file', file);
    
    
    const response = await fetch(getApiEndpoint(API_ENDPOINTS.PARSE_FILE), {
      method: 'POST',
      body: formData,
    });
    
    const result = await response.json();
    
    if (!response.ok) {
      console.error('File parsing error:', result);
      return { error: result.error || 'File parsing failed' };
    }
    
    return result;
  } catch (error) {
    console.error('File parsing exception:', error);
    return { error: '파일 파싱 중 오류가 발생했습니다.' };
  }
}


export async function validateNamesInFileAPI(names: string[], databases: string[]) {
  // 속명 약어 확장 전처리 (E. coli → Escherichia coli)
  const processedNames = names.map(preprocessScientificName);

  const response = await fetch(getApiEndpoint(API_ENDPOINTS.VALIDATE_NAMES_FILE), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ names: processedNames, databases }),
  });
  if (!response.ok) throw new Error('File name validation failed');
  return response.json();
}


export async function downloadExcelAPI(results: ValidationResult[], selectedDatabase: string) {
  const response = await fetch(getApiEndpoint(API_ENDPOINTS.DOWNLOAD_EXCEL), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ results, selectedDatabase }),
  });
  if (!response.ok) throw new Error('Excel download failed');
  return response.blob();
}