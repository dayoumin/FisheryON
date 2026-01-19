import { damerauLevenshtein, levenshtein, calculateEditDistance } from '@/app/lib/damerau-levenshtein';

describe('Damerau-Levenshtein Distance', () => {
  describe('damerauLevenshtein()', () => {
    // 기본 케이스
    test('동일한 문자열은 거리 0', () => {
      expect(damerauLevenshtein('Homo sapiens', 'Homo sapiens')).toBe(0);
    });

    test('빈 문자열 처리', () => {
      expect(damerauLevenshtein('', 'abc')).toBe(3);
      expect(damerauLevenshtein('abc', '')).toBe(3);
      expect(damerauLevenshtein('', '')).toBe(0);
    });

    // 전치(Transposition) 테스트 - Damerau의 핵심!
    test('전치 오타 거리 1 (Damerau 장점)', () => {
      expect(damerauLevenshtein('cat', 'act')).toBe(1); // c와 a 전치
      expect(damerauLevenshtein('Homo sapiens', 'Homo sapines')).toBe(1); // ie → in
      expect(damerauLevenshtein('Escherichia', 'Escherihcia')).toBe(1); // ih → hi
    });

    // 대소문자 무시
    test('대소문자 무시', () => {
      expect(damerauLevenshtein('Homo', 'homo')).toBe(0);
      expect(damerauLevenshtein('SAPIENS', 'sapiens')).toBe(0);
    });

    // 삽입/삭제/치환
    test('삽입 연산', () => {
      expect(damerauLevenshtein('cat', 'cart')).toBe(1);
    });

    test('삭제 연산', () => {
      expect(damerauLevenshtein('cart', 'cat')).toBe(1);
    });

    test('치환 연산', () => {
      expect(damerauLevenshtein('cat', 'bat')).toBe(1);
      expect(damerauLevenshtein('Homo', 'Hono')).toBe(1);
    });

    // 복합 케이스
    test('복합 오타', () => {
      expect(damerauLevenshtein('abc', 'def')).toBe(3); // 모두 치환
      expect(damerauLevenshtein('kitten', 'sitting')).toBe(3); // k→s, e→i, 끝에 g 추가
    });
  });

  describe('levenshtein() vs damerauLevenshtein()', () => {
    test('전치에서 Damerau가 더 정확', () => {
      const str1 = 'cat';
      const str2 = 'act';

      expect(levenshtein(str1, str2)).toBe(2); // 삭제 + 삽입
      expect(damerauLevenshtein(str1, str2)).toBe(1); // 전치
    });

    test('전치가 아닌 경우 동일', () => {
      const str1 = 'cat';
      const str2 = 'bat';

      expect(levenshtein(str1, str2)).toBe(1);
      expect(damerauLevenshtein(str1, str2)).toBe(1);
    });
  });

  describe('calculateEditDistance()', () => {
    test('기본값은 Damerau-Levenshtein', () => {
      const result = calculateEditDistance('cat', 'act');
      expect(result.distance).toBe(1); // Damerau
      expect(result.algorithm).toBe('damerau-levenshtein');
      expect(result.str1).toBe('cat');
      expect(result.str2).toBe('act');
    });

    test('Levenshtein 명시 지정', () => {
      const result = calculateEditDistance('cat', 'act', 'levenshtein');
      expect(result.distance).toBe(2); // Levenshtein
      expect(result.algorithm).toBe('levenshtein');
    });
  });

  describe('실제 학명 케이스', () => {
    test('Homo sapiens 전치 오타', () => {
      expect(damerauLevenshtein('Homo sapiens', 'Homo sapines')).toBe(1);
    });

    test('Escherichia coli 오타', () => {
      expect(damerauLevenshtein('Escherichia coli', 'Escherihcia coli')).toBe(1);
    });

    test('긴 학명', () => {
      const correct = 'Pseudomonas aeruginosa';
      const typo1 = 'Pseudomonas aeruignosa'; // ui → ig 전치
      const typo2 = 'Pseudomonas aeruginossa'; // s 중복 (삽입 1)

      expect(damerauLevenshtein(correct, typo1)).toBe(1); // 전치
      expect(damerauLevenshtein(correct, typo2)).toBe(1); // 삽입
    });
  });
});
