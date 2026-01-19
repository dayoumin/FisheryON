import { renderHook, act } from '@testing-library/react';
import { SettingsProvider, useSettings } from '@/app/hooks/useSettings';
import { ReactNode } from 'react';

// localStorage mock
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    }
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

describe('useSettings', () => {
  beforeEach(() => {
    localStorageMock.clear();
    jest.clearAllMocks();
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <SettingsProvider>{children}</SettingsProvider>
  );

  it('should have MBRIS as default koreanNameDataSource', () => {
    const { result } = renderHook(() => useSettings(), { wrapper });

    expect(result.current.koreanNameDataSource).toBe('MBRIS');
  });

  it('should save MBRIS to localStorage when no saved settings exist', () => {
    renderHook(() => useSettings(), { wrapper });

    // Wait for useEffect to save to localStorage
    act(() => {
      // Trigger re-render
    });

    const saved = localStorageMock.getItem('app-settings');
    expect(saved).toBeTruthy();

    const parsed = JSON.parse(saved!);
    expect(parsed.koreanNameDataSource).toBe('MBRIS');
  });

  it('should allow changing to NIBR', () => {
    const { result } = renderHook(() => useSettings(), { wrapper });

    act(() => {
      result.current.setKoreanNameDataSource('NIBR');
    });

    expect(result.current.koreanNameDataSource).toBe('NIBR');
  });

  it('should persist settings to localStorage', () => {
    const { result } = renderHook(() => useSettings(), { wrapper });

    act(() => {
      result.current.setKoreanNameDataSource('NIBR');
    });

    const saved = localStorageMock.getItem('app-settings');
    const parsed = JSON.parse(saved!);

    expect(parsed.koreanNameDataSource).toBe('NIBR');
  });

  it('should load saved settings from localStorage', () => {
    // Pre-save NIBR setting
    localStorageMock.setItem('app-settings', JSON.stringify({
      koreanNameDataSource: 'NIBR',
      theme: 'dark'
    }));

    const { result } = renderHook(() => useSettings(), { wrapper });

    expect(result.current.koreanNameDataSource).toBe('NIBR');
    expect(result.current.theme).toBe('dark');
  });

  it('should reset to default settings', () => {
    const { result } = renderHook(() => useSettings(), { wrapper });

    // Change to NIBR
    act(() => {
      result.current.setKoreanNameDataSource('NIBR');
    });

    expect(result.current.koreanNameDataSource).toBe('NIBR');

    // Reset
    act(() => {
      result.current.resetSettings();
    });

    expect(result.current.koreanNameDataSource).toBe('MBRIS');
    expect(result.current.theme).toBe('auto');
  });
});
