/**
 * Tauri 앱 전용 스토리지 API
 *
 * localStorage 대신 Tauri의 Rust 백엔드를 사용하여
 * 더 안전하고 빠른 데이터 저장을 제공합니다.
 *
 * @module TauriStorage
 */

import { invoke } from '@tauri-apps/api/core';
import type { HistoryItem, ValidationSession, FavoriteItem } from './desktop-history';

/**
 * Tauri invoke 에러 타입
 */
interface TauriError {
  message: string;
}

/**
 * Tauri 스토리지 API 클래스
 */
export class TauriStorage {
  /**
   * 히스토리 저장
   * @param history - 저장할 히스토리 배열
   * @throws {Error} 저장 실패 시
   */
  static async saveHistory(history: HistoryItem[]): Promise<void> {
    try {
      await invoke<void>('save_history', { history });
    } catch (error) {
      const message = (error as TauriError).message || 'Unknown error';
      console.error('[TauriStorage] Failed to save history:', message);
      throw new Error(`Failed to save history: ${message}`);
    }
  }

  /**
   * 히스토리 불러오기
   * @returns 저장된 히스토리 배열
   */
  static async loadHistory(): Promise<HistoryItem[]> {
    try {
      return await invoke<HistoryItem[]>('load_history');
    } catch (error) {
      const message = (error as TauriError).message || 'Unknown error';
      console.error('[TauriStorage] Failed to load history:', message);
      return [];
    }
  }

  /**
   * 세션 저장
   * @param sessions - 저장할 세션 배열
   * @throws {Error} 저장 실패 시
   */
  static async saveSessions(sessions: ValidationSession[]): Promise<void> {
    try {
      await invoke<void>('save_sessions', { sessions });
    } catch (error) {
      const message = (error as TauriError).message || 'Unknown error';
      console.error('[TauriStorage] Failed to save sessions:', message);
      throw new Error(`Failed to save sessions: ${message}`);
    }
  }

  /**
   * 세션 불러오기
   * @returns 저장된 세션 배열
   */
  static async loadSessions(): Promise<ValidationSession[]> {
    try {
      return await invoke<ValidationSession[]>('load_sessions');
    } catch (error) {
      const message = (error as TauriError).message || 'Unknown error';
      console.error('[TauriStorage] Failed to load sessions:', message);
      return [];
    }
  }

  /**
   * 즐겨찾기 저장
   * @param favorites - 저장할 즐겨찾기 배열
   * @throws {Error} 저장 실패 시
   */
  static async saveFavorites(favorites: FavoriteItem[]): Promise<void> {
    try {
      await invoke<void>('save_favorites', { favorites });
    } catch (error) {
      const message = (error as TauriError).message || 'Unknown error';
      console.error('[TauriStorage] Failed to save favorites:', message);
      throw new Error(`Failed to save favorites: ${message}`);
    }
  }

  /**
   * 즐겨찾기 불러오기
   * @returns 저장된 즐겨찾기 배열
   */
  static async loadFavorites(): Promise<FavoriteItem[]> {
    try {
      return await invoke<FavoriteItem[]>('load_favorites');
    } catch (error) {
      const message = (error as TauriError).message || 'Unknown error';
      console.error('[TauriStorage] Failed to load favorites:', message);
      return [];
    }
  }

  /**
   * 설정 저장
   * @param settings - 저장할 설정 객체
   * @throws {Error} 저장 실패 시
   */
  static async saveSettings(settings: Record<string, unknown>): Promise<void> {
    try {
      await invoke<void>('save_settings', { settings });
    } catch (error) {
      const message = (error as TauriError).message || 'Unknown error';
      console.error('[TauriStorage] Failed to save settings:', message);
      throw new Error(`Failed to save settings: ${message}`);
    }
  }

  /**
   * 설정 불러오기
   * @returns 저장된 설정 객체
   */
  static async loadSettings(): Promise<Record<string, unknown>> {
    try {
      return await invoke<Record<string, unknown>>('load_settings');
    } catch (error) {
      const message = (error as TauriError).message || 'Unknown error';
      console.error('[TauriStorage] Failed to load settings:', message);
      return {};
    }
  }
}

/**
 * Tauri 환경 감지 헬퍼
 * @returns Tauri 환경 여부
 */
export function isTauriApp(): boolean {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window;
}
