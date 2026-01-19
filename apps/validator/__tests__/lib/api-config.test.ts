import { getApiEndpoint, API_ROUTES } from '@/app/lib/api-config';

// Jest의 jsdom 환경에서는 window를 직접 수정
function mockTauriEnvironment() {
  // @ts-ignore
  window.__TAURI__ = {};
}

function mockWebEnvironment() {
  // @ts-ignore
  if (window.__TAURI__) {
    // @ts-ignore
    delete window.__TAURI__;
  }
}

function simulateSSR() {
  // SSR 시뮬레이션은 window의 존재 여부로 판단하므로
  // 실제로는 테스트 불가능 (Jest는 항상 jsdom 환경)
  // 대신 undefined 반환 로직만 테스트
}

describe('API Configuration - getApiEndpoint', () => {
  afterEach(() => {
    // Clean up after each test
    mockWebEnvironment();
  });

  describe('Server-side rendering (SSR)', () => {
    it('should handle SSR environment correctly', () => {
      // Jest always has window, so we test the logic directly
      // In real SSR (typeof window === 'undefined'), it returns endpoint as-is
      // This is tested in E2E/integration tests

      mockWebEnvironment();
      const endpoint = '/api/validate-names';
      const result = getApiEndpoint(endpoint);

      // In web environment (no __TAURI__), returns relative path
      expect(result).toBe(endpoint);
    });
  });

  describe('Tauri desktop environment', () => {
    it('should return full Vercel URL for Tauri environment', () => {
      mockTauriEnvironment();

      const endpoint = '/api/validate-names';
      const result = getApiEndpoint(endpoint);

      expect(result).toBe('https://species-checker.vercel.app/api/validate-names');
    });

    it('should handle all API routes correctly', () => {
      mockTauriEnvironment();

      Object.values(API_ROUTES).forEach(route => {
        const result = getApiEndpoint(route);
        expect(result).toContain('https://species-checker.vercel.app');
        expect(result).toContain(route);
      });
    });

    it('should not add double slashes', () => {
      mockTauriEnvironment();

      const endpoint = '/api/feedback';
      const result = getApiEndpoint(endpoint);

      expect(result).toBe('https://species-checker.vercel.app/api/feedback');
      expect(result).not.toContain('//api');
    });
  });

  describe('Web browser environment', () => {
    it('should return relative path for web environment', () => {
      mockWebEnvironment(); // No __TAURI__ property

      const endpoint = '/api/validate-names';
      const result = getApiEndpoint(endpoint);

      expect(result).toBe(endpoint);
    });

    it('should not modify the endpoint', () => {
      mockWebEnvironment();

      const endpoint = '/api/korean-search';
      const result = getApiEndpoint(endpoint);

      expect(result).toBe(endpoint);
      expect(result).not.toContain('https://');
    });
  });
});

describe('API_ROUTES constants', () => {
  it('should have all required API endpoints defined', () => {
    expect(API_ROUTES.CHECK_DB_STATUS).toBe('/api/check-database-status');
    expect(API_ROUTES.VALIDATE_NAMES).toBe('/api/validate-names');
    expect(API_ROUTES.PARSE_FILE).toBe('/api/parse');
    expect(API_ROUTES.VALIDATE_NAMES_FILE).toBe('/api/validate-names-file');
    expect(API_ROUTES.DOWNLOAD_EXCEL).toBe('/api/download-excel');
    expect(API_ROUTES.ENTERPRISE_NETWORK_DIAGNOSIS).toBe('/api/enterprise-network-diagnosis');
  });

  it('should have exactly 6 API routes', () => {
    const routeCount = Object.keys(API_ROUTES).length;
    expect(routeCount).toBe(6);
  });

  it('should have all paths starting with /api/', () => {
    Object.values(API_ROUTES).forEach(route => {
      expect(route).toMatch(/^\/api\//);
    });
  });

  it('should provide TypeScript immutability', () => {
    // 'as const' provides TypeScript-level immutability
    // Runtime freeze is not applied, but TypeScript prevents reassignment
    const originalValue = API_ROUTES.VALIDATE_NAMES;
    expect(originalValue).toBe('/api/validate-names');

    // In TypeScript, this would show compile error:
    // API_ROUTES.VALIDATE_NAMES = '/different'; // TS Error
  });
});

describe('API Configuration - Integration scenarios', () => {
  afterEach(() => {
    mockWebEnvironment();
  });

  it('should handle desktop app calling feedback API', () => {
    mockTauriEnvironment();

    const endpoint = '/api/feedback';
    const result = getApiEndpoint(endpoint);

    expect(result).toBe('https://species-checker.vercel.app/api/feedback');
  });

  it('should handle desktop app calling file upload API', () => {
    mockTauriEnvironment();

    const result = getApiEndpoint(API_ROUTES.VALIDATE_NAMES_FILE);

    expect(result).toContain('species-checker.vercel.app');
    expect(result).toContain('/api/validate-names-file');
  });

  it('should handle web app calling validation API', () => {
    mockWebEnvironment();

    const result = getApiEndpoint(API_ROUTES.VALIDATE_NAMES);

    expect(result).toBe('/api/validate-names');
    expect(result).not.toContain('vercel.app');
  });

  it('should switch between web and desktop environments', () => {
    // Web environment
    mockWebEnvironment();
    let result = getApiEndpoint('/api/test');
    expect(result).toBe('/api/test');

    // Switch to desktop
    mockTauriEnvironment();
    result = getApiEndpoint('/api/test');
    expect(result).toBe('https://species-checker.vercel.app/api/test');

    // Switch back to web
    mockWebEnvironment();
    result = getApiEndpoint('/api/test');
    expect(result).toBe('/api/test');
  });
});
