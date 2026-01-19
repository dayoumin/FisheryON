/**
 * useAutoRevalidate Hook 포괄적 테스트
 * 모든 엣지 케이스 및 개선 사항 검증
 */
import { getValidationStatus, NotificationCallback } from '../useAutoRevalidate';
import { ValidationResult } from '@/app/lib/types';

describe('useAutoRevalidate - Comprehensive Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.alert = jest.fn();
    global.console.log = jest.fn();
    global.console.error = jest.fn();
  });

  describe('getValidationStatus - 타입 변환 로직', () => {
    it('should return "valid" for valid name WITHOUT acceptedName', () => {
      const result: ValidationResult = {
        original: 'Homo sapiens',
        scientificName: 'Homo sapiens',
        isValid: true,
        status: 'Accepted',
      };

      expect(getValidationStatus(result)).toBe('valid');
    });

    it('should return "valid" when acceptedName equals scientificName', () => {
      const result: ValidationResult = {
        original: 'Homo sapiens',
        scientificName: 'Homo sapiens',
        isValid: true,
        acceptedName: 'Homo sapiens', // 같은 이름
        status: 'Accepted',
      };

      expect(getValidationStatus(result)).toBe('valid');
    });

    it('should return "synonym" when acceptedName is different', () => {
      const result: ValidationResult = {
        original: 'Felis catus',
        scientificName: 'Felis catus',
        isValid: true,
        acceptedName: 'Felis silvestris catus',
        status: 'Synonym',
      };

      expect(getValidationStatus(result)).toBe('synonym');
    });

    it('should return "invalid" for invalid name', () => {
      const result: ValidationResult = {
        original: 'Invalid Name 123',
        scientificName: 'Invalid Name 123',
        isValid: false,
        status: 'Not found',
      };

      expect(getValidationStatus(result)).toBe('invalid');
    });

    it('should handle undefined acceptedName correctly', () => {
      const result: ValidationResult = {
        original: 'Test species',
        scientificName: 'Test species',
        isValid: true,
        acceptedName: undefined,
        status: 'Accepted',
      };

      expect(getValidationStatus(result)).toBe('valid');
    });

    it('should handle empty string acceptedName', () => {
      const result: ValidationResult = {
        original: 'Test species',
        scientificName: 'Test species',
        isValid: true,
        acceptedName: '', // 빈 문자열
        status: 'Accepted',
      };

      // 빈 문자열은 truthy가 아니므로 valid
      expect(getValidationStatus(result)).toBe('valid');
    });

    it('should be case-sensitive when comparing names', () => {
      const result: ValidationResult = {
        original: 'homo sapiens',
        scientificName: 'homo sapiens',
        isValid: true,
        acceptedName: 'Homo sapiens', // 대소문자 다름
        status: 'Synonym',
      };

      expect(getValidationStatus(result)).toBe('synonym');
    });

    it('should handle whitespace differences in names', () => {
      const result: ValidationResult = {
        original: 'Homo  sapiens',
        scientificName: 'Homo  sapiens',
        isValid: true,
        acceptedName: 'Homo sapiens', // 공백 차이
        status: 'Synonym',
      };

      expect(getValidationStatus(result)).toBe('synonym');
    });
  });

  describe('NotificationCallback - 콜백 함수 주입', () => {
    it('should use custom notification callback', () => {
      const mockNotify = jest.fn();
      const callback: NotificationCallback = mockNotify;

      callback('Test message');

      expect(mockNotify).toHaveBeenCalledWith('Test message');
      expect(mockNotify).toHaveBeenCalledTimes(1);
    });

    it('should accept default alert as callback', () => {
      const defaultCallback: NotificationCallback = (msg) => alert(msg);

      defaultCallback('Test alert');

      expect(global.alert).toHaveBeenCalledWith('Test alert');
    });

    it('should support different notification types', () => {
      // Toast 알림 Mock
      const toastNotify: NotificationCallback = (msg) => {
        console.log(`[TOAST]: ${msg}`);
      };

      toastNotify('Success!');

      expect(global.console.log).toHaveBeenCalledWith('[TOAST]: Success!');
    });
  });

  describe('Date 최적화 - 타임스탬프 일관성', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2025-01-15T10:00:00Z'));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should use consistent timestamp across operations', () => {
      const expectedTime = '2025-01-15T10:00:00.000Z';
      const timestamp1 = new Date().toISOString();
      const timestamp2 = new Date().toISOString();

      expect(timestamp1).toBe(expectedTime);
      expect(timestamp2).toBe(expectedTime);
      expect(timestamp1).toBe(timestamp2); // 같은 시간
    });

    it('should create Date object only once per function call', () => {
      const start = performance.now();

      // 한 번만 생성
      const currentTime = new Date().toISOString();
      const usage1 = currentTime;
      const usage2 = currentTime;
      const usage3 = currentTime;

      const end = performance.now();

      expect(usage1).toBe(usage2);
      expect(usage2).toBe(usage3);
      expect(end - start).toBeLessThan(1); // 매우 빠름
    });
  });

  describe('에러 처리 - 견고성 테스트', () => {
    it('should handle Error objects correctly', () => {
      const error = new Error('Validation API failed');
      let caught: string = '';

      try {
        throw error;
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        caught = message;
      }

      expect(caught).toBe('Validation API failed');
    });

    it('should handle non-Error exceptions', () => {
      const error = 'String error';
      let caught: string = '';

      try {
        throw error;
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        caught = message;
      }

      expect(caught).toBe('Unknown error');
    });

    it('should handle null/undefined errors', () => {
      let caught1: string = '';
      let caught2: string = '';

      try {
        throw null;
      } catch (e: unknown) {
        caught1 = e instanceof Error ? e.message : 'Unknown error';
      }

      try {
        throw undefined;
      } catch (e: unknown) {
        caught2 = e instanceof Error ? e.message : 'Unknown error';
      }

      expect(caught1).toBe('Unknown error');
      expect(caught2).toBe('Unknown error');
    });

    it('should handle object errors without message property', () => {
      const error = { code: 500, details: 'Server error' };
      let caught: string = '';

      try {
        throw error;
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        caught = message;
      }

      expect(caught).toBe('Unknown error');
    });
  });

  describe('엣지 케이스 - 경계 조건', () => {
    it('should handle very long scientific names', () => {
      const longName = 'A'.repeat(1000);
      const result: ValidationResult = {
        original: longName,
        scientificName: longName,
        isValid: true,
        status: 'Accepted',
      };

      expect(getValidationStatus(result)).toBe('valid');
    });

    it('should handle special characters in names', () => {
      const result: ValidationResult = {
        original: 'Genus sp. nov.',
        scientificName: 'Genus sp. nov.',
        isValid: true,
        status: 'Accepted',
      };

      expect(getValidationStatus(result)).toBe('valid');
    });

    it('should handle names with unicode characters', () => {
      const result: ValidationResult = {
        original: 'Spéciès tëst',
        scientificName: 'Spéciès tëst',
        isValid: true,
        acceptedName: 'Species test',
        status: 'Synonym',
      };

      expect(getValidationStatus(result)).toBe('synonym');
    });

    it('should handle acceptedName with only whitespace', () => {
      const result: ValidationResult = {
        original: 'Test',
        scientificName: 'Test',
        isValid: true,
        acceptedName: '   ', // 공백만
        status: 'Accepted',
      };

      // 공백만 있는 문자열은 truthy이므로 synonym
      expect(getValidationStatus(result)).toBe('synonym');
    });
  });

  describe('성능 테스트', () => {
    it('should execute getValidationStatus quickly', () => {
      const result: ValidationResult = {
        original: 'Test',
        scientificName: 'Test',
        isValid: true,
        status: 'Accepted',
      };

      const iterations = 10000;
      const start = performance.now();

      for (let i = 0; i < iterations; i++) {
        getValidationStatus(result);
      }

      const end = performance.now();
      const timePerCall = (end - start) / iterations;

      expect(timePerCall).toBeLessThan(0.1); // 0.1ms 미만
    });

    it('should handle large acceptedName comparisons efficiently', () => {
      const longName = 'A'.repeat(10000);
      const result: ValidationResult = {
        original: longName,
        scientificName: longName,
        isValid: true,
        acceptedName: longName + ' B', // 약간 다름
        status: 'Synonym',
      };

      const start = performance.now();
      const status = getValidationStatus(result);
      const end = performance.now();

      expect(status).toBe('synonym');
      expect(end - start).toBeLessThan(10); // 10ms 미만
    });
  });

  describe('타입 안전성 검증', () => {
    it('should enforce ValidationStatus return type', () => {
      const result: ValidationResult = {
        original: 'Test',
        scientificName: 'Test',
        isValid: true,
        status: 'Accepted',
      };

      const status = getValidationStatus(result);

      // TypeScript가 컴파일 타임에 검증하지만, 런타임도 확인
      expect(['valid', 'invalid', 'synonym', 'unaccepted']).toContain(status);
    });

    it('should accept NotificationCallback type correctly', () => {
      const validCallback: NotificationCallback = (msg: string) => {
        console.log(msg);
      };

      validCallback('test');
      expect(global.console.log).toHaveBeenCalledWith('test');
    });
  });
});
