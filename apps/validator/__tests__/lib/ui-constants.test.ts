import { COLORS, ARIA_LABELS, DATABASE_INFO } from '@/app/lib/ui-constants';

describe('UI Constants - Color Token System', () => {
  describe('COLORS.button', () => {
    it('should have primary color tokens with base, hover, and full variants', () => {
      expect(COLORS.button.primary.base).toBe('bg-blue-500');
      expect(COLORS.button.primary.hover).toBe('hover:bg-blue-600');
      expect(COLORS.button.primary.full).toBe('bg-blue-500 hover:bg-blue-600');
    });

    it('should have disabled color token with base and cursor', () => {
      expect(COLORS.button.disabled.base).toBe('bg-gray-300');
      expect(COLORS.button.disabled.cursor).toBe('cursor-not-allowed');
    });

    it('should have text color token', () => {
      expect(COLORS.button.text).toBe('text-white');
    });

    it('should not have any empty strings', () => {
      expect(COLORS.button.primary.base).toBeTruthy();
      expect(COLORS.button.primary.hover).toBeTruthy();
      expect(COLORS.button.primary.full).toBeTruthy();
      expect(COLORS.button.disabled.base).toBeTruthy();
      expect(COLORS.button.disabled.cursor).toBeTruthy();
      expect(COLORS.button.text).toBeTruthy();
    });
  });

  describe('COLORS.dropdown.container', () => {
    it('should have background color token with dark mode support', () => {
      expect(COLORS.dropdown.container.bg).toContain('bg-white');
      expect(COLORS.dropdown.container.bg).toContain('dark:bg-gray-800');
    });

    it('should have border color token with dark mode support', () => {
      expect(COLORS.dropdown.container.border).toContain('border-gray-300');
      expect(COLORS.dropdown.container.border).toContain('dark:border-gray-600');
    });
  });

  describe('COLORS.dropdown.item', () => {
    it('should have hover state color token', () => {
      expect(COLORS.dropdown.item.hover).toContain('hover:bg-gray-100');
      expect(COLORS.dropdown.item.hover).toContain('dark:hover:bg-gray-700');
    });

    it('should have selected state color token', () => {
      expect(COLORS.dropdown.item.selected).toContain('bg-gray-100');
      expect(COLORS.dropdown.item.selected).toContain('dark:bg-gray-700');
    });

    it('should have text color tokens', () => {
      expect(COLORS.dropdown.item.text).toContain('text-gray-900');
      expect(COLORS.dropdown.item.text).toContain('dark:text-gray-100');

      expect(COLORS.dropdown.item.textSecondary).toContain('text-gray-500');
      expect(COLORS.dropdown.item.textSecondary).toContain('dark:text-gray-400');
    });
  });

  describe('COLORS.dropdown.keyboardHint', () => {
    it('should have background color token with dark mode support', () => {
      expect(COLORS.dropdown.keyboardHint.bg).toContain('bg-gray-50');
      expect(COLORS.dropdown.keyboardHint.bg).toContain('dark:bg-gray-900');
    });

    it('should have text color token', () => {
      expect(COLORS.dropdown.keyboardHint.text).toContain('text-gray-500');
      expect(COLORS.dropdown.keyboardHint.text).toContain('dark:text-gray-400');
    });

    it('should have border token', () => {
      expect(COLORS.dropdown.keyboardHint.border).toContain('border-t');
      expect(COLORS.dropdown.keyboardHint.border).toContain('dark:border-gray-700');
    });
  });

  describe('Color Token Consistency', () => {
    it('should use consistent color scales', () => {
      // 모든 gray 색상이 유효한 Tailwind 클래스인지 확인
      const buttonTokens = [
        COLORS.button.primary.base,
        COLORS.button.primary.hover,
        COLORS.button.primary.full,
        COLORS.button.disabled.base,
        COLORS.button.disabled.cursor,
        COLORS.button.text
      ].join(' ');

      const dropdownTokens = [
        COLORS.dropdown.container.bg,
        COLORS.dropdown.container.border,
        COLORS.dropdown.item.hover,
        COLORS.dropdown.item.selected,
        COLORS.dropdown.item.text,
        COLORS.dropdown.item.textSecondary,
        COLORS.dropdown.keyboardHint.bg,
        COLORS.dropdown.keyboardHint.text,
        COLORS.dropdown.keyboardHint.border
      ].join(' ');

      const allTokens = `${buttonTokens} ${dropdownTokens}`;

      // gray-50, gray-100, gray-300, gray-400, gray-500, gray-600, gray-700, gray-800, gray-900 사용
      const validGrayScales = [50, 100, 300, 400, 500, 600, 700, 800, 900];
      const grayMatches = allTokens.match(/gray-(\d+)/g) || [];

      grayMatches.forEach((match) => {
        const scale = parseInt(match.replace('gray-', ''));
        expect(validGrayScales).toContain(scale);
      });
    });

    it('should use valid Tailwind prefixes', () => {
      const buttonTokens = [
        COLORS.button.primary.base,
        COLORS.button.primary.hover,
        COLORS.button.primary.full,
        COLORS.button.disabled.base,
        COLORS.button.disabled.cursor,
        COLORS.button.text
      ].join(' ');

      const dropdownTokens = [
        COLORS.dropdown.container.bg,
        COLORS.dropdown.container.border,
        COLORS.dropdown.item.hover,
        COLORS.dropdown.item.selected,
        COLORS.dropdown.item.text,
        COLORS.dropdown.item.textSecondary,
        COLORS.dropdown.keyboardHint.bg,
        COLORS.dropdown.keyboardHint.text,
        COLORS.dropdown.keyboardHint.border
      ].join(' ');

      const allTokens = `${buttonTokens} ${dropdownTokens}`;

      // 유효한 Tailwind 접두사만 사용하는지 확인
      const validPrefixes = [
        'bg-', 'text-', 'border-', 'hover:', 'dark:', 'disabled:', 'cursor-'
      ];

      const words = allTokens.split(' ');
      words.forEach((word) => {
        const hasValidPrefix = validPrefixes.some(prefix => word.includes(prefix));
        expect(hasValidPrefix).toBe(true);
      });
    });

    it('should have hierarchical structure for dropdown', () => {
      // 드롭다운은 container, item, keyboardHint로 구조화되어 있어야 함
      expect(COLORS.dropdown.container).toBeDefined();
      expect(COLORS.dropdown.item).toBeDefined();
      expect(COLORS.dropdown.keyboardHint).toBeDefined();
    });

    it('should have variant structure for button primary', () => {
      // 버튼 primary는 base, hover, full 변형을 가져야 함
      expect(COLORS.button.primary.base).toBeDefined();
      expect(COLORS.button.primary.hover).toBeDefined();
      expect(COLORS.button.primary.full).toBeDefined();
    });
  });

  describe('ARIA_LABELS integration', () => {
    it('should have search label for buttons', () => {
      expect(ARIA_LABELS.search).toBe('검색하기');
    });

    it('should work with COLORS tokens', () => {
      // COLORS와 ARIA_LABELS를 함께 사용하는 패턴 검증
      const buttonConfig = {
        className: COLORS.button.primary.full,
        ariaLabel: ARIA_LABELS.search
      };

      expect(buttonConfig.className).toBeTruthy();
      expect(buttonConfig.ariaLabel).toBeTruthy();
    });
  });
});

describe('DATABASE_INFO - Database Metadata', () => {
  it('should have exactly 3 databases defined', () => {
    expect(DATABASE_INFO).toHaveLength(3);
  });

  it('should have correct database IDs', () => {
    const ids = DATABASE_INFO.map(db => db.id);
    expect(ids).toEqual(['worms', 'lpsn', 'col']);
  });

  describe('CoL database configuration', () => {
    const colDb = DATABASE_INFO.find(db => db.id === 'col');

    it('should exist', () => {
      expect(colDb).toBeDefined();
    });

    it('should use "CoL" for both name and shortName (web/desktop consistency)', () => {
      expect(colDb?.name).toBe('CoL');
      expect(colDb?.shortName).toBe('CoL');
    });

    it('should have correct description and icons', () => {
      expect(colDb?.description).toBe('통합생물');
      expect(colDb?.icon).toBe('🌍');
      expect(colDb?.subIcon).toBe('🌿');
    });
  });

  describe('All databases structure', () => {
    it('should have required fields', () => {
      DATABASE_INFO.forEach(db => {
        expect(db).toHaveProperty('id');
        expect(db).toHaveProperty('name');
        expect(db).toHaveProperty('shortName');
        expect(db).toHaveProperty('description');
        expect(db).toHaveProperty('icon');
        expect(db).toHaveProperty('subIcon');
      });
    });

    it('should have non-empty string values', () => {
      DATABASE_INFO.forEach(db => {
        expect(db.id).toBeTruthy();
        expect(db.name).toBeTruthy();
        expect(db.shortName).toBeTruthy();
        expect(db.description).toBeTruthy();
        expect(db.icon).toBeTruthy();
        expect(db.subIcon).toBeTruthy();
      });
    });
  });
});
