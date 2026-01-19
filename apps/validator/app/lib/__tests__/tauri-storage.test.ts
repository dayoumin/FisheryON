/**
 * Tauri Storage API 단위 테스트
 */

import { TauriStorage, isTauriApp } from '../tauri-storage';
import type { HistoryItem, ValidationSession, FavoriteItem } from '../desktop-history';
import type { ValidationResult } from '../types';

// Tauri API 모킹
jest.mock('@tauri-apps/api/core', () => ({
  invoke: jest.fn(),
}));

import { invoke } from '@tauri-apps/api/core';
const mockInvoke = invoke as jest.MockedFunction<typeof invoke>;

describe('TauriStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('saveHistory', () => {
    it('히스토리를 성공적으로 저장해야 함', async () => {
      const mockHistory: HistoryItem[] = [
        {
          id: 'test-1',
          scientificName: 'Homo sapiens',
          inputName: 'Homo sapiens',
          database: 'CoL',
          result: { status: 'valid' } as unknown as ValidationResult,
          timestamp: Date.now(),
        },
      ];

      mockInvoke.mockResolvedValueOnce(undefined);

      await expect(TauriStorage.saveHistory(mockHistory)).resolves.toBeUndefined();
      expect(mockInvoke).toHaveBeenCalledWith('save_history', { history: mockHistory });
    });

    it('저장 실패 시 에러를 던져야 함', async () => {
      mockInvoke.mockRejectedValueOnce({ message: 'Failed to write file' });

      await expect(TauriStorage.saveHistory([])).rejects.toThrow(
        'Failed to save history: Failed to write file'
      );
    });
  });

  describe('loadHistory', () => {
    it('히스토리를 성공적으로 불러와야 함', async () => {
      const mockHistory: HistoryItem[] = [
        {
          id: 'test-1',
          scientificName: 'Homo sapiens',
          inputName: 'Homo sapiens',
          database: 'CoL',
          result: { status: 'valid' } as unknown as ValidationResult,
          timestamp: Date.now(),
        },
      ];

      mockInvoke.mockResolvedValueOnce(mockHistory);

      const result = await TauriStorage.loadHistory();
      expect(result).toEqual(mockHistory);
      expect(mockInvoke).toHaveBeenCalledWith('load_history');
    });

    it('불러오기 실패 시 빈 배열을 반환해야 함', async () => {
      mockInvoke.mockRejectedValueOnce({ message: 'File not found' });

      const result = await TauriStorage.loadHistory();
      expect(result).toEqual([]);
    });
  });

  describe('saveSessions', () => {
    it('세션을 성공적으로 저장해야 함', async () => {
      const mockSessions: ValidationSession[] = [
        {
          id: 'session-1',
          name: 'Test Session',
          timestamp: Date.now(),
          database: 'WoRMS',
          totalItems: 10,
          validItems: 8,
          invalidItems: 2,
          errorItems: 0,
          type: 'manual',
        },
      ];

      mockInvoke.mockResolvedValueOnce(undefined);

      await expect(TauriStorage.saveSessions(mockSessions)).resolves.toBeUndefined();
      expect(mockInvoke).toHaveBeenCalledWith('save_sessions', { sessions: mockSessions });
    });
  });

  describe('loadSessions', () => {
    it('세션을 성공적으로 불러와야 함', async () => {
      const mockSessions: ValidationSession[] = [
        {
          id: 'session-1',
          name: 'Test Session',
          timestamp: Date.now(),
          database: 'WoRMS',
          totalItems: 10,
          validItems: 8,
          invalidItems: 2,
          errorItems: 0,
          type: 'manual',
        },
      ];

      mockInvoke.mockResolvedValueOnce(mockSessions);

      const result = await TauriStorage.loadSessions();
      expect(result).toEqual(mockSessions);
    });
  });

  describe('saveFavorites', () => {
    it('즐겨찾기를 성공적으로 저장해야 함', async () => {
      const mockFavorites: FavoriteItem[] = [
        {
          scientificName: 'Homo sapiens',
          database: 'CoL',
          addedAt: Date.now(),
        },
      ];

      mockInvoke.mockResolvedValueOnce(undefined);

      await expect(TauriStorage.saveFavorites(mockFavorites)).resolves.toBeUndefined();
      expect(mockInvoke).toHaveBeenCalledWith('save_favorites', { favorites: mockFavorites });
    });
  });

  describe('loadFavorites', () => {
    it('즐겨찾기를 성공적으로 불러와야 함', async () => {
      const mockFavorites: FavoriteItem[] = [
        {
          scientificName: 'Homo sapiens',
          database: 'CoL',
          addedAt: Date.now(),
        },
      ];

      mockInvoke.mockResolvedValueOnce(mockFavorites);

      const result = await TauriStorage.loadFavorites();
      expect(result).toEqual(mockFavorites);
    });
  });

  describe('saveSettings', () => {
    it('설정을 성공적으로 저장해야 함', async () => {
      const mockSettings = { theme: 'dark', language: 'ko' };

      mockInvoke.mockResolvedValueOnce(undefined);

      await expect(TauriStorage.saveSettings(mockSettings)).resolves.toBeUndefined();
      expect(mockInvoke).toHaveBeenCalledWith('save_settings', { settings: mockSettings });
    });
  });

  describe('loadSettings', () => {
    it('설정을 성공적으로 불러와야 함', async () => {
      const mockSettings = { theme: 'dark', language: 'ko' };

      mockInvoke.mockResolvedValueOnce(mockSettings);

      const result = await TauriStorage.loadSettings();
      expect(result).toEqual(mockSettings);
    });

    it('불러오기 실패 시 빈 객체를 반환해야 함', async () => {
      mockInvoke.mockRejectedValueOnce({ message: 'File not found' });

      const result = await TauriStorage.loadSettings();
      expect(result).toEqual({});
    });
  });
});

describe('isTauriApp', () => {
  it('Tauri 환경에서 true를 반환해야 함', () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      value: {},
      writable: true,
      configurable: true,
    });

    expect(isTauriApp()).toBe(true);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (window as any).__TAURI_INTERNALS__;
  });

  it('일반 브라우저 환경에서 false를 반환해야 함', () => {
    expect(isTauriApp()).toBe(false);
  });
});
