/**
 * Damerau-Levenshtein Distance 알고리즘
 *
 * Levenshtein Distance의 확장판으로, 전치(transposition) 오타를 1회 편집으로 처리
 *
 * 지원하는 편집 연산:
 * 1. 삽입 (Insertion): "cat" → "cart"
 * 2. 삭제 (Deletion): "cart" → "cat"
 * 3. 치환 (Substitution): "cat" → "bat"
 * 4. 전치 (Transposition): "cat" → "act" ← Damerau 추가!
 *
 * 예시:
 * - "sapiens" vs "sapiens" (ie ↔ ei 전치) = 거리 1 (Levenshtein은 2)
 * - "Homo" vs "Hono" (o ↔ n) = 거리 1
 *
 * @see https://en.wikipedia.org/wiki/Damerau%E2%80%93Levenshtein_distance
 */

/**
 * Damerau-Levenshtein Distance 계산 (OSA 알고리즘)
 *
 * OSA (Optimal String Alignment): 각 부분 문자열을 최대 1번만 편집
 * 이는 대부분의 오타 검출에 충분하며, 성능도 우수함
 *
 * @param str1 첫 번째 문자열
 * @param str2 두 번째 문자열
 * @returns 편집거리 (0 = 동일, 클수록 다름)
 *
 * @example
 * damerauLevenshtein("Homo sapiens", "Homo sapiens") // 1 (ie→ei 전치)
 * damerauLevenshtein("cat", "act")                    // 1 (전치)
 * damerauLevenshtein("cat", "dog")                    // 3 (모두 치환)
 */
export function damerauLevenshtein(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;

  // 엣지 케이스: 빈 문자열
  if (len1 === 0) return len2;
  if (len2 === 0) return len1;

  // 동적 프로그래밍 테이블 초기화
  // dp[i][j] = str1[0..i-1]를 str2[0..j-1]로 변환하는 최소 편집거리
  const dp: number[][] = Array.from(
    { length: len1 + 1 },
    () => new Array(len2 + 1).fill(0)
  );

  // 첫 행/열 초기화 (삽입/삭제 비용)
  for (let i = 0; i <= len1; i++) {
    dp[i][0] = i;
  }
  for (let j = 0; j <= len2; j++) {
    dp[0][j] = j;
  }

  // DP 테이블 채우기
  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      // 현재 문자 비교 (대소문자 무시)
      const char1 = str1[i - 1].toLowerCase();
      const char2 = str2[j - 1].toLowerCase();
      const cost = char1 === char2 ? 0 : 1;

      // 기본 Levenshtein 연산 (삽입, 삭제, 치환)
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,        // 삭제: str1[i-1] 제거
        dp[i][j - 1] + 1,        // 삽입: str2[j-1] 추가
        dp[i - 1][j - 1] + cost  // 치환: str1[i-1] → str2[j-1]
      );

      // Damerau 추가: 전치 (Transposition)
      // 조건: 현재 문자와 이전 문자가 서로 바뀐 경우
      if (i > 1 && j > 1 &&
          char1 === str2[j - 2].toLowerCase() &&
          str1[i - 2].toLowerCase() === char2) {
        dp[i][j] = Math.min(
          dp[i][j],
          dp[i - 2][j - 2] + 1  // 전치: str1[i-2:i] ↔ str2[j-2:j]
        );
      }
    }
  }

  return dp[len1][len2];
}

/**
 * 기존 Levenshtein Distance (비교용)
 *
 * @deprecated Damerau-Levenshtein이 더 정확하므로 이 함수 대신 사용 권장
 */
export function levenshtein(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;

  if (len1 === 0) return len2;
  if (len2 === 0) return len1;

  // 메모리 최적화: 1차원 배열 사용
  let prev = Array(len2 + 1).fill(0).map((_, i) => i);

  for (let i = 1; i <= len1; i++) {
    const curr = [i];
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1].toLowerCase() === str2[j - 1].toLowerCase() ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,        // 삭제
        curr[j - 1] + 1,    // 삽입
        prev[j - 1] + cost  // 치환
      );
    }
    prev = curr;
  }

  return prev[len2];
}

/**
 * 벤치마크 및 테스트 유틸리티
 */
export const benchmarkEditDistance = () => {
  const testCases = [
    // [str1, str2, expectedLevenshtein, expectedDamerau]
    ["cat", "act", 2, 1],                        // 전치
    ["Homo sapiens", "Homo sapines", 2, 1],      // ie→in 전치
    ["Escherichia", "Escherihcia", 2, 1],        // ih→hi 전치
    ["abc", "acb", 2, 1],                        // 전치
    ["abc", "def", 3, 3],                        // 모두 치환
    ["", "abc", 3, 3],                           // 빈 문자열
    ["Homo", "Hono", 1, 1],                      // 치환 (전치 아님)
  ] as const;

  console.log('=== 편집거리 알고리즘 벤치마크 ===\n');

  testCases.forEach(([str1, str2, expectedLev, expectedDam], i) => {
    const lev = levenshtein(str1, str2);
    const dam = damerauLevenshtein(str1, str2);

    const levMatch = lev === expectedLev ? '✅' : '❌';
    const damMatch = dam === expectedDam ? '✅' : '❌';

    console.log(`테스트 ${i + 1}: "${str1}" vs "${str2}"`);
    console.log(`  Levenshtein: ${lev} (예상: ${expectedLev}) ${levMatch}`);
    console.log(`  Damerau-L:   ${dam} (예상: ${expectedDam}) ${damMatch}`);
    console.log();
  });

  // 성능 테스트
  const iterations = 10000;
  const testStr1 = "Homo sapiens";
  const testStr2 = "Homo sapines";

  console.log('=== 성능 테스트 ===');
  console.log(`반복 횟수: ${iterations.toLocaleString()}회\n`);

  // Levenshtein
  const levStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    levenshtein(testStr1, testStr2);
  }
  const levTime = performance.now() - levStart;

  // Damerau-Levenshtein
  const damStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    damerauLevenshtein(testStr1, testStr2);
  }
  const damTime = performance.now() - damStart;

  console.log(`Levenshtein:       ${levTime.toFixed(0)}ms (${(levTime / iterations).toFixed(3)}ms/회)`);
  console.log(`Damerau-L:         ${damTime.toFixed(0)}ms (${(damTime / iterations).toFixed(3)}ms/회)`);
  console.log(`오버헤드:          ${((damTime / levTime - 1) * 100).toFixed(1)}%`);
};

/**
 * 타입 정의
 */
export interface EditDistanceResult {
  distance: number;
  algorithm: 'levenshtein' | 'damerau-levenshtein';
  str1: string;
  str2: string;
}

/**
 * 편집거리 계산 (권장 인터페이스)
 *
 * @param str1 첫 번째 문자열
 * @param str2 두 번째 문자열
 * @param algorithm 사용할 알고리즘 (기본값: damerau-levenshtein)
 * @returns 편집거리 결과 객체
 */
export function calculateEditDistance(
  str1: string,
  str2: string,
  algorithm: 'levenshtein' | 'damerau-levenshtein' = 'damerau-levenshtein'
): EditDistanceResult {
  const distance = algorithm === 'levenshtein'
    ? levenshtein(str1, str2)
    : damerauLevenshtein(str1, str2);

  return {
    distance,
    algorithm,
    str1,
    str2
  };
}
