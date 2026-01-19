/**
 * 검증 입력 전처리
 *
 * - 속명만 입력 시 → 해당 속의 모든 종으로 확장
 * - 일반 학명 → 그대로 유지
 */

// 정렬 결과 캐시 (성능 최적화 - 매번 정렬 방지)
const sortedKeysCache = new WeakMap<Record<string, string>, string[]>();

/**
 * 속명인지 확인
 * 규칙: 첫 글자 대문자 + 나머지 소문자 + 공백 없음 (최소 2글자)
 */
export function isGenusOnly(input: string): boolean {
  const trimmed = input.trim();
  return /^[A-Z][a-z]{1,}$/.test(trimmed);  // 최소 2글자 (Aa 같은 속명 허용)
}

// 속당 최대 종 개수 (CoL 데이터 기준 - Carex 속이 가장 많음)
const MAX_GENUS_EXPANSION_LIMIT = 1000;

/**
 * 속명을 해당 속의 모든 종으로 확장
 *
 * @param genus 속명 (예: "Danaus")
 * @param mapping scientificToKorean 매핑 객체
 * @param limit 최대 종 개수 (기본: 100)
 * @returns 해당 속의 학명 배열
 */
export function expandGenus(
  genus: string,
  mapping: Record<string, string>,
  limit: number = 100
): string[] {
  const genusLower = genus.trim().toLowerCase();
  const results: string[] = [];

  // 캐시에서 정렬된 키 가져오기 (없으면 생성 후 저장)
  let sortedKeys = sortedKeysCache.get(mapping);
  if (!sortedKeys) {
    sortedKeys = Object.keys(mapping).sort((a, b) =>
      a.toLowerCase().localeCompare(b.toLowerCase())
    );
    sortedKeysCache.set(mapping, sortedKeys);
  }

  // 속명으로 시작하는 모든 학명 찾기
  for (const key of sortedKeys) {
    const parts = key.split(' ');
    if (parts.length >= 2 && parts[0].toLowerCase() === genusLower) {
      results.push(key);
      if (results.length >= limit) break;
    }
  }

  return results;
}

// ⚠️ 미사용: 직접 입력에서 속명 확장 기능 제거로 더 이상 사용되지 않음
// 국영문 검색에서는 searchByGenus Hook을 직접 사용
export interface PreprocessResult {
  originalInput: string;
  expandedNames: string[];
  genusExpansions: Map<string, string[]>; // 속명 → 확장된 종 목록 (전체)
  validatedNonGenusNames: string[]; // 이미 검증에 포함된 일반 학명
  pendingNonGenusNames: string[];   // 아직 검증되지 않은 일반 학명 (한도 초과로 잘림)
  hasMore: boolean; // 더 불러올 종이 있는지 여부
  genusSpeciesCount: number; // 실제 확장된 종의 개수 (일반 학명 제외)
}

/**
 * ⚠️ 미사용 함수 - 직접 입력에서 속명 확장 제거로 더 이상 사용되지 않음
 *
 * 검증 입력 전처리
 *
 * @param names 학명 배열
 * @param mapping scientificToKorean 매핑 (속명 확장용)
 * @param maxTotal 최대 확장 개수 (기본: 50, 페이지네이션 첫 페이지)
 * @returns 전처리 결과
 */
export function preprocessValidationInput(
  names: string[],
  mapping: Record<string, string>,
  maxTotal: number = 50
): PreprocessResult {
  const expanded: string[] = [];
  const genusExpansions = new Map<string, string[]>();
  const validatedNonGenusNames: string[] = [];
  const pendingNonGenusNames: string[] = [];
  let genusSpeciesCount = 0; // Bug 3 수정: 실제 확장된 종의 개수만 카운트
  let hasMore = false;

  for (const name of names) {
    if (isGenusOnly(name)) {
      // 남은 한도 계산
      const remaining = maxTotal - expanded.length;

      // 속명 → 해당 속의 모든 종으로 확장 (전체 목록 가져오기)
      const allSpecies = expandGenus(name, mapping, MAX_GENUS_EXPANSION_LIMIT);

      if (allSpecies.length > 0) {
        genusExpansions.set(name, allSpecies); // 전체 목록 저장

        if (remaining <= 0) {
          // 한도 초과
          hasMore = true;
          if (process.env.NODE_ENV === 'development') {
            console.warn(`⚠️ 한도 초과로 "${name}" 속명 확장 생략 (${allSpecies.length}개 대기 중)`);
          }
          continue;
        }

        // 한도 내에서만 추가
        const speciesToAdd = allSpecies.slice(0, Math.min(allSpecies.length, remaining));
        expanded.push(...speciesToAdd);
        genusSpeciesCount += speciesToAdd.length; // Bug 3 수정: 확장된 종만 카운트

        if (allSpecies.length > speciesToAdd.length) {
          hasMore = true;
        }

        if (process.env.NODE_ENV === 'development') {
          console.log(`✅ "${name}" 속명 → ${speciesToAdd.length}/${allSpecies.length}개 종 로드 (남은 ${allSpecies.length - speciesToAdd.length}개)`);
        }
      } else {
        // 해당 속의 종이 없으면 일반 학명처럼 처리 (백엔드가 오타 판단)
        if (expanded.length < maxTotal) {
          expanded.push(name);
          validatedNonGenusNames.push(name);
        } else {
          pendingNonGenusNames.push(name);
          hasMore = true;
        }
        if (process.env.NODE_ENV === 'development') {
          console.warn(`⚠️ "${name}" 속명 → 해당 종 없음 (일반 학명으로 처리)`);
        }
      }
    } else {
      // 일반 학명 또는 국명
      // Bug 4 수정: 한도 내에 포함되었는지 확인
      if (expanded.length < maxTotal) {
        expanded.push(name);
        validatedNonGenusNames.push(name); // 검증에 포함됨
      } else {
        pendingNonGenusNames.push(name); // 한도 초과로 검증 대기
        hasMore = true;
      }
    }
  }

  return {
    originalInput: names.join(', '),
    expandedNames: expanded,
    genusExpansions,
    validatedNonGenusNames,
    pendingNonGenusNames,
    hasMore,
    genusSpeciesCount // Bug 3 수정: 확장된 종의 개수만 반환
  };
}

/**
 * ⚠️ 미사용 함수 - 직접 입력에서 속명 확장 제거로 더 이상 사용되지 않음
 *
 * 속명 확장 결과를 사용자에게 보여줄 메시지 생성
 *
 * @param genusExpansions 속명별 전체 종 목록
 * @param currentCount 현재 로드된 종 개수
 * @param hasMore 더 있는지 여부
 */
export function getGenusExpansionMessage(
  genusExpansions: Map<string, string[]>,
  currentCount?: number,
  hasMore?: boolean
): string {
  if (genusExpansions.size === 0) return '';

  const messages: string[] = [];
  let totalCount = 0;

  genusExpansions.forEach((species, genus) => {
    totalCount += species.length;
    messages.push(`"${genus}" 속 ${species.length}개 종`);
  });

  const baseMessage = messages.join(', ');

  // 한도로 일부만 로드된 경우 개수 표시
  if (hasMore && currentCount !== undefined && currentCount < totalCount) {
    return `${baseMessage} 중 ${currentCount}개 검증 (전체 ${totalCount}개)`;
  }

  return baseMessage;
}

