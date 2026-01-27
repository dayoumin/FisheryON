// Electron IPC 통신을 위한 타입 정의 및 헬퍼 함수

export interface DesktopSettings {
  autoUpdateCache: boolean;
  updateInterval: number;
  updateBatchSize: {
    worms: number;
    lpsn: number;
    col: number;
  };
  autoStartWithWindows: boolean;
  enableBackgroundSync: boolean;
}

export interface ElectronAPI {
  // 설정 관련
  saveDesktopSettings: (settings: DesktopSettings) => Promise<void>;
  loadDesktopSettings: () => Promise<DesktopSettings | null>;
  
  // 캐시 업데이트 관련
  startCacheUpdate: (settings: DesktopSettings) => Promise<void>;
  stopCacheUpdate: () => Promise<void>;
  getCacheUpdateStatus: () => Promise<boolean>;
  
  // 시스템 설정
  setAutoStart: (enable: boolean) => Promise<void>;
  
  // 캐시 통계
  getCacheStats: () => Promise<{
    totalEntries: number;
    oldestEntry: Date | null;
    newestEntry: Date | null;
    databaseCounts: {
      worms: number;
      lpsn: number;
      col: number;
    };
  }>;
}

// 글로벌 타입 확장
declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

// Electron API 사용 가능 여부 확인
export function isElectronAvailable(): boolean {
  return typeof window !== 'undefined' && window.electronAPI !== undefined;
}

// 안전한 Electron API 호출을 위한 래퍼
export async function callElectronAPI<T>(
  method: keyof ElectronAPI,
  ...args: unknown[]
): Promise<T | null> {
  if (!isElectronAvailable()) {
    console.warn(`Electron API not available: ${method}`);
    return null;
  }
  
  try {
    const electronAPI = window.electronAPI;
    if (!electronAPI) {
      return null;
    }
    const api = electronAPI[method] as (...args: unknown[]) => Promise<T>;
    return await api(...args);
  } catch (error) {
    console.error(`Electron API call failed: ${method}`, error);
    return null;
  }
}