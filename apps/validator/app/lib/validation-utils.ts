/**
 * 검증 결과 관련 공통 유틸리티 함수
 */

import { ValidationResult } from './types';

/**
 * 검증 결과에 에러가 있는지 확인
 */
export function hasValidationError(result: ValidationResult): boolean {
  return !!(
    result.worms?.error ||
    result.lpsn?.error ||
    result.col?.error ||
    result.status === '오류' ||
    result.status === 'error'
  );
}

/**
 * 검증 결과가 유효한지 확인
 */
export function isValidResult(result: ValidationResult): boolean {
  return result.isValid === true;
}

/**
 * 검증 결과가 무효한지 확인 (에러가 아닌 경우)
 */
export function isInvalidResult(result: ValidationResult): boolean {
  return !result.isValid && !hasValidationError(result);
}

/**
 * 타입 가드: 에러 상태인 검증 결과
 */
export function isValidationErrorResult(
  result: ValidationResult
): result is ValidationResult & { status: 'error' | '오류' } {
  return hasValidationError(result);
}