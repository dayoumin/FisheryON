/**
 * ID 생성 유틸리티
 *
 * @module id-generator
 * @description 고유한 ID를 생성하는 유틸리티 함수들
 */

let idCounter = 0;

/**
 * 고유한 ID 생성
 *
 * @param prefix - ID 접두사 (디버깅 용이)
 * @returns 고유한 ID 문자열
 *
 * @example
 * generateUniqueId('user') // 'user-1729700000000-abc123def-0'
 */
export function generateUniqueId(prefix: string = 'id'): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 9);
  const counter = idCounter++;
  return `${prefix}-${timestamp}-${random}-${counter}`;
}

/**
 * 배열의 각 항목에 ID 할당
 *
 * @param items - ID를 할당할 배열
 * @param prefix - ID 접두사
 * @returns ID가 추가된 새 배열
 *
 * @example
 * const items = [{ name: 'A' }, { name: 'B' }];
 * assignIds(items, 'item');
 * // [{ name: 'A', id: 'item-0-...' }, { name: 'B', id: 'item-1-...' }]
 */
export function assignIds<T>(
  items: T[],
  prefix: string = 'item'
): (T & { id: string })[] {
  return items.map((item, index) => ({
    ...item,
    id: generateUniqueId(`${prefix}-${index}`)
  }));
}

/**
 * ID 카운터 초기화 (테스트용)
 */
export function resetIdCounter(): void {
  idCounter = 0;
}
