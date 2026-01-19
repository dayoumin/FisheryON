// Tauri IPC 통신을 위한 타입 정의 및 헬퍼 함수
import { invoke } from '@tauri-apps/api/core';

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

export interface TauriAPI {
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

  // 모니터링 변경 알림
  monitoringChange: (scientificName: string, changes: string) => Promise<void>;

  // Ping (연결 테스트)
  ping: () => Promise<string>;
}

// Tauri 환경 감지
export function isTauriAvailable(): boolean {
  return typeof window !== 'undefined' && '__TAURI__' in window;
}

// 안전한 Tauri API 호출을 위한 래퍼
export async function callTauriAPI<T>(
  method: string,
  args?: Record<string, unknown>
): Promise<T | null> {
  if (!isTauriAvailable()) {
    console.warn(`Tauri API not available: ${method}`);
    return null;
  }

  try {
    return await invoke<T>(method, args);
  } catch (error) {
    console.error(`Tauri API call failed: ${method}`, error);
    return null;
  }
}

// 모니터링 변경 알림 전송
export async function notifyMonitoringChange(
  scientificName: string,
  changes: string
): Promise<void> {
  await callTauriAPI('monitoring_change', {
    scientificName,
    changes,
  });
}

// Ping 테스트
export async function ping(): Promise<string> {
  const result = await callTauriAPI<string>('ping');
  return result ?? 'pong';
}

// 하위 호환성: 기존 electronAPI 인터페이스도 유지
export const tauriAPI: TauriAPI = {
  saveDesktopSettings: async (settings) => {
    await callTauriAPI('save_desktop_settings', { settings });
  },
  loadDesktopSettings: async () => {
    return await callTauriAPI<DesktopSettings>('load_desktop_settings');
  },
  startCacheUpdate: async (settings) => {
    await callTauriAPI('start_cache_update', { settings });
  },
  stopCacheUpdate: async () => {
    await callTauriAPI('stop_cache_update');
  },
  getCacheUpdateStatus: async () => {
    return await callTauriAPI<boolean>('get_cache_update_status') ?? false;
  },
  setAutoStart: async (enable) => {
    await callTauriAPI('set_auto_start', { enable });
  },
  getCacheStats: async () => {
    return await callTauriAPI('get_cache_stats') ?? {
      totalEntries: 0,
      oldestEntry: null,
      newestEntry: null,
      databaseCounts: { worms: 0, lpsn: 0, col: 0 },
    };
  },
  monitoringChange: notifyMonitoringChange,
  ping,
};
