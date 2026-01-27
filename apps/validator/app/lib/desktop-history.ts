/**
 * 데스크탑 앱 전용 개인 히스토리 관리
 *
 * 웹 앱과 달리 데스크탑 앱에서는 개인의 검증 기록을 로컬에 저장하여
 * 개인화된 기능을 제공합니다.
 */

import { ValidationResult } from '@/app/lib/types';
import { hasValidationError, isValidResult, isInvalidResult } from '@/app/lib/validation-utils';

export interface HistoryItem {
  id: string;
  scientificName: string;
  inputName: string;
  database: string;
  result: ValidationResult;
  timestamp: number;
  sessionId?: string;
  tags?: string[];
}

export interface ValidationSession {
  id: string;
  name: string;
  timestamp: number;
  database: string;
  totalItems: number;
  validItems: number;
  invalidItems: number;
  errorItems: number;
  type: 'manual' | 'file' | 'korean';
  fileName?: string;
}

export interface FavoriteItem {
  scientificName: string;
  database: string;
  addedAt: number;
  note?: string;
}

export class DesktopHistory {
  private static readonly HISTORY_KEY = 'desktop-validation-history';
  private static readonly SESSIONS_KEY = 'desktop-validation-sessions';
  private static readonly FAVORITES_KEY = 'desktop-favorites';
  private static readonly MAX_HISTORY_ITEMS = 1000;
  private static readonly MAX_SESSIONS = 100;

  // 검증 기록 저장
  static addHistoryItem(item: Omit<HistoryItem, 'id' | 'timestamp'>): void {
    if (typeof window === 'undefined') return;

    try {
      const history = this.getHistory();
      const newItem: HistoryItem = {
        ...item,
        id: this.generateId(),
        timestamp: Date.now(),
      };

      // 중복 제거 (같은 학명 + 데이터베이스)
      const filteredHistory = history.filter(
        h => !(h.scientificName === item.scientificName && h.database === item.database)
      );

      filteredHistory.unshift(newItem);

      // 최대 개수 제한
      if (filteredHistory.length > this.MAX_HISTORY_ITEMS) {
        filteredHistory.splice(this.MAX_HISTORY_ITEMS);
      }

      localStorage.setItem(this.HISTORY_KEY, JSON.stringify(filteredHistory));
    } catch (error) {
      console.warn('Failed to save history item:', error);
    }
  }

  // 검증 세션 저장
  static addSession(session: Omit<ValidationSession, 'id' | 'timestamp'>): string {
    if (typeof window === 'undefined') return '';

    try {
      const sessions = this.getSessions();
      const sessionId = this.generateId();
      const newSession: ValidationSession = {
        ...session,
        id: sessionId,
        timestamp: Date.now(),
      };

      sessions.unshift(newSession);

      // 최대 개수 제한
      if (sessions.length > this.MAX_SESSIONS) {
        sessions.splice(this.MAX_SESSIONS);
      }

      localStorage.setItem(this.SESSIONS_KEY, JSON.stringify(sessions));
      return sessionId;
    } catch (error) {
      console.warn('Failed to save session:', error);
      return '';
    }
  }

  // 즐겨찾기 추가
  static addFavorite(item: Omit<FavoriteItem, 'addedAt'>): void {
    if (typeof window === 'undefined') return;

    try {
      const favorites = this.getFavorites();
      
      // 중복 확인
      const exists = favorites.some(
        f => f.scientificName === item.scientificName && f.database === item.database
      );

      if (!exists) {
        const newFavorite: FavoriteItem = {
          ...item,
          addedAt: Date.now(),
        };
        favorites.unshift(newFavorite);
        localStorage.setItem(this.FAVORITES_KEY, JSON.stringify(favorites));
      }
    } catch (error) {
      console.warn('Failed to add favorite:', error);
    }
  }

  // 즐겨찾기 제거
  static removeFavorite(scientificName: string, database: string): void {
    if (typeof window === 'undefined') return;

    try {
      const favorites = this.getFavorites();
      const filtered = favorites.filter(
        f => !(f.scientificName === scientificName && f.database === database)
      );
      localStorage.setItem(this.FAVORITES_KEY, JSON.stringify(filtered));
    } catch (error) {
      console.warn('Failed to remove favorite:', error);
    }
  }

  // 제네릭 localStorage 데이터 로더
  private static getLocalStorageData<T>(key: string): T[] {
    if (typeof window === 'undefined') return [];

    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.warn(`Failed to load ${key}:`, error);
      return [];
    }
  }

  // 히스토리 조회
  static getHistory(): HistoryItem[] {
    return this.getLocalStorageData<HistoryItem>(this.HISTORY_KEY);
  }

  // 세션 조회
  static getSessions(): ValidationSession[] {
    return this.getLocalStorageData<ValidationSession>(this.SESSIONS_KEY);
  }

  // 즐겨찾기 조회
  static getFavorites(): FavoriteItem[] {
    return this.getLocalStorageData<FavoriteItem>(this.FAVORITES_KEY);
  }

  // 통계 계산
  static getStats() {
    const history = this.getHistory();
    const sessions = this.getSessions();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTimestamp = today.getTime();

    const todayHistory = history.filter(h => h.timestamp >= todayTimestamp);
    const thisWeekStart = todayTimestamp - (6 * 24 * 60 * 60 * 1000);
    const weekHistory = history.filter(h => h.timestamp >= thisWeekStart);

    return {
      totalValidations: history.length,
      validCount: history.filter(h => isValidResult(h.result)).length,
      invalidCount: history.filter(h => isInvalidResult(h.result)).length,
      errorCount: history.filter(h => hasValidationError(h.result)).length,
      todayCount: todayHistory.length,
      weekCount: weekHistory.length,
      totalSessions: sessions.length,
      favoriteCount: this.getFavorites().length,
      lastValidation: history.length > 0 ? history[0].timestamp : null,
    };
  }

  // 자주 사용하는 학명 (최근 30일 기준)
  static getFrequentNames(limit: number = 10): Array<{scientificName: string, count: number, database: string}> {
    const history = this.getHistory();
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    const recentHistory = history.filter(h => h.timestamp >= thirtyDaysAgo);

    const nameCount = new Map<string, {count: number, database: string}>();
    
    recentHistory.forEach(h => {
      const key = `${h.scientificName}|${h.database}`;
      const existing = nameCount.get(key);
      if (existing) {
        existing.count++;
      } else {
        nameCount.set(key, {count: 1, database: h.database});
      }
    });

    return Array.from(nameCount.entries())
      .map(([key, data]) => ({
        scientificName: key.split('|')[0],
        count: data.count,
        database: data.database,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  // 데이터 정리
  static cleanup(): void {
    if (typeof window === 'undefined') return;

    try {
      // 90일 이전 히스토리 제거
      const ninetyDaysAgo = Date.now() - (90 * 24 * 60 * 60 * 1000);
      const history = this.getHistory().filter(h => h.timestamp >= ninetyDaysAgo);
      localStorage.setItem(this.HISTORY_KEY, JSON.stringify(history));

      // 30일 이전 세션 제거
      const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      const sessions = this.getSessions().filter(s => s.timestamp >= thirtyDaysAgo);
      localStorage.setItem(this.SESSIONS_KEY, JSON.stringify(sessions));
    } catch (error) {
      console.warn('Failed to cleanup history:', error);
    }
  }

  private static generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}