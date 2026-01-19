/**
 * Monitoring Limits - Progressive Interval Tests
 *
 * 점진적 검증 주기 제한 테스트
 */

import {
  intervalToDays,
  validateIntervalAgainstMinimum,
  getProgressiveLimitPolicy,
  getRecommendedInterval,
} from '../monitoring-limits';

describe('Monitoring Limits - Progressive Interval', () => {
  describe('intervalToDays', () => {
    it('should convert daily to 1 day', () => {
      expect(intervalToDays('daily')).toBe(1);
    });

    it('should convert weekly to 7 days', () => {
      expect(intervalToDays('weekly')).toBe(7);
    });

    it('should convert monthly to 30 days', () => {
      expect(intervalToDays('monthly')).toBe(30);
    });

    it('should convert manual to Infinity', () => {
      expect(intervalToDays('manual')).toBe(Infinity);
    });

    it('should convert custom with provided days', () => {
      expect(intervalToDays('custom', 5)).toBe(5);
    });

    it('should default to 1 for custom without days', () => {
      expect(intervalToDays('custom')).toBe(1);
    });

    it('should default to 7 for unknown interval', () => {
      expect(intervalToDays('unknown')).toBe(7);
    });
  });

  describe('validateIntervalAgainstMinimum', () => {
    describe('manual interval', () => {
      it('should always allow manual interval', () => {
        const result = validateIntervalAgainstMinimum('manual', undefined, 10);
        expect(result.allowed).toBe(true);
      });
    });

    describe('daily interval', () => {
      it('should allow daily when minimum is 1', () => {
        const result = validateIntervalAgainstMinimum('daily', undefined, 1);
        expect(result.allowed).toBe(true);
      });

      it('should reject daily when minimum is 5', () => {
        const result = validateIntervalAgainstMinimum('daily', undefined, 5);
        expect(result.allowed).toBe(false);
        expect(result.message).toContain('최소 5일');
      });
    });

    describe('weekly interval', () => {
      it('should allow weekly when minimum is 5', () => {
        const result = validateIntervalAgainstMinimum('weekly', undefined, 5);
        expect(result.allowed).toBe(true);
      });

      it('should reject weekly when minimum is 10', () => {
        const result = validateIntervalAgainstMinimum('weekly', undefined, 10);
        expect(result.allowed).toBe(false);
        expect(result.message).toContain('최소 10일');
      });
    });

    describe('monthly interval', () => {
      it('should allow monthly for any minimum', () => {
        const result = validateIntervalAgainstMinimum('monthly', undefined, 10);
        expect(result.allowed).toBe(true);
      });
    });

    describe('custom interval', () => {
      it('should allow custom 5 days when minimum is 5', () => {
        const result = validateIntervalAgainstMinimum('custom', 5, 5);
        expect(result.allowed).toBe(true);
      });

      it('should reject custom 3 days when minimum is 5', () => {
        const result = validateIntervalAgainstMinimum('custom', 3, 5);
        expect(result.allowed).toBe(false);
        expect(result.message).toContain('최소 5일');
      });
    });
  });

  describe('getProgressiveLimitPolicy', () => {
    it('should require 1 day for first item', () => {
      const policy = getProgressiveLimitPolicy(0);
      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(1);
      expect(policy.message).toContain('첫 번째');
    });

    it('should require 5 days for 5th item', () => {
      const policy = getProgressiveLimitPolicy(4);
      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(5);
    });

    it('should require 10 days for 10th item', () => {
      const policy = getProgressiveLimitPolicy(9);
      expect(policy.canAdd).toBe(true);
      expect(policy.requiredIntervalDays).toBe(10);
    });

    it('should reject 11th item', () => {
      const policy = getProgressiveLimitPolicy(10);
      expect(policy.canAdd).toBe(false);
      expect(policy.requiredIntervalDays).toBeNull();
      expect(policy.message).toContain('최대 10종');
    });
  });

  describe('getRecommendedInterval', () => {
    it('should return 1 for index 0', () => {
      expect(getRecommendedInterval(0)).toBe(1);
    });

    it('should return 5 for index 4', () => {
      expect(getRecommendedInterval(4)).toBe(5);
    });

    it('should return 10 for index 9', () => {
      expect(getRecommendedInterval(9)).toBe(10);
    });

    it('should cap at 10 for index 15', () => {
      expect(getRecommendedInterval(15)).toBe(10);
    });

    it('should handle negative index', () => {
      expect(getRecommendedInterval(-1)).toBe(1);
    });
  });

  describe('Integration: Progressive Policy Enforcement', () => {
    it('should enforce policy for 1st item (daily allowed)', () => {
      const policy = getProgressiveLimitPolicy(0);
      const validation = validateIntervalAgainstMinimum('daily', undefined, policy.requiredIntervalDays!);
      expect(validation.allowed).toBe(true);
    });

    it('should enforce policy for 5th item (daily rejected, weekly allowed)', () => {
      const policy = getProgressiveLimitPolicy(4);

      const dailyValidation = validateIntervalAgainstMinimum('daily', undefined, policy.requiredIntervalDays!);
      expect(dailyValidation.allowed).toBe(false);

      const weeklyValidation = validateIntervalAgainstMinimum('weekly', undefined, policy.requiredIntervalDays!);
      expect(weeklyValidation.allowed).toBe(true);
    });

    it('should enforce policy for 10th item (daily and weekly rejected, monthly allowed)', () => {
      const policy = getProgressiveLimitPolicy(9);

      const dailyValidation = validateIntervalAgainstMinimum('daily', undefined, policy.requiredIntervalDays!);
      expect(dailyValidation.allowed).toBe(false);

      const weeklyValidation = validateIntervalAgainstMinimum('weekly', undefined, policy.requiredIntervalDays!);
      expect(weeklyValidation.allowed).toBe(false);

      const monthlyValidation = validateIntervalAgainstMinimum('monthly', undefined, policy.requiredIntervalDays!);
      expect(monthlyValidation.allowed).toBe(true);
    });
  });
});
