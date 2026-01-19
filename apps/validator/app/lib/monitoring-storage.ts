/**
 * Tauri 모니터링 시스템 API
 * Rust 백엔드와 통신하여 모니터링 데이터를 관리합니다.
 */

import { invoke } from '@tauri-apps/api/core';
import {
  MonitoringItem,
  AddMonitoringRequest,
  MonitoringStats,
  MonitoringFilter,
} from '@/app/types/monitoring';
import { canAddMonitoringItem, getRecommendedInterval } from './monitoring-limits';

export class MonitoringStorage {
  /**
   * 모든 모니터링 항목 불러오기
   */
  static async loadAll(): Promise<MonitoringItem[]> {
    try {
      const items = await invoke<MonitoringItem[]>('load_monitoring');
      return items;
    } catch (error) {
      console.error('Failed to load monitoring items:', error);
      return [];
    }
  }

  /**
   * 모니터링 항목 추가
   *
   * 무료 버전 제한:
   * - 최대 10종까지 추가 가능
   * - 1종: 1일, 2종: 2일, ..., 10종: 10일마다 자동 검증
   */
  static async add(request: AddMonitoringRequest): Promise<MonitoringItem> {
    // 1. 기존 항목 불러오기
    const existingItems = await this.loadAll();

    // 2. 무료 버전 제한 검증
    const policy = canAddMonitoringItem(existingItems);
    if (!policy.canAdd) {
      throw new Error(policy.message);
    }

    // 3. 점진적 검증 주기 자동 설정
    const activeCount = existingItems.filter(item => item.isActive).length;
    const requiredIntervalDays = getRecommendedInterval(activeCount);

    const now = new Date().toISOString();

    // 사용자가 선택한 checkInterval 사용 (기본값: 'weekly')
    const checkInterval = request.checkInterval || 'weekly';
    const customIntervalDays = checkInterval === 'custom'
      ? (request.customIntervalDays || requiredIntervalDays)
      : requiredIntervalDays;

    // DB 변경 여부 확인: initialValidationResult가 없으면 pending 상태로 시작
    const hasPendingValidation = !request.initialValidationResult;
    const isPendingStatus = hasPendingValidation ? 'pending' : request.initialValidationResult!.status;

    // WoRMS/CoL pending 항목은 즉시 재검증되도록 nextCheckAt을 현재 시간으로 설정
    const needsImmediateRevalidation = hasPendingValidation &&
      (request.database === 'worms' || request.database === 'col');

    const newItem: MonitoringItem = {
      id: this.generateId(),
      scientificName: request.scientificName,
      database: request.database,

      // 초기 검증 결과 (DB 변경 시 pending)
      initialStatus: isPendingStatus,
      initialAcceptedName: request.initialValidationResult?.acceptedName,
      initialRank: request.initialValidationResult?.rank,
      firstCheckedAt: now,

      // 모니터링 설정 (사용자 선택 보존)
      checkInterval: checkInterval,
      customIntervalDays: customIntervalDays,
      lastCheckedAt: now,
      nextCheckAt: needsImmediateRevalidation
        ? now  // WoRMS/CoL pending은 즉시 재검증
        : this.calculateNextCheck(checkInterval, now, customIntervalDays),

      // 현재 상태 (초기에는 initialStatus와 동일)
      currentStatus: isPendingStatus,
      currentAcceptedName: request.initialValidationResult?.acceptedName,
      currentRank: request.initialValidationResult?.rank,

      // 변경 감지
      hasChanges: false,
      changes: [],

      // 사용자 메타데이터
      note: request.note,
      tags: request.tags || [],

      // 관리 정보
      createdAt: now,
      updatedAt: now,
      isActive: true,
    };

    try {
      await invoke('add_monitoring_item', { item: newItem });
      return newItem;
    } catch (error) {
      console.error('Failed to add monitoring item:', error);
      throw error;
    }
  }

  /**
   * 모니터링 항목 업데이트
   */
  static async update(itemId: string, updates: Partial<MonitoringItem>): Promise<void> {
    try {
      const items = await this.loadAll();
      const item = items.find(i => i.id === itemId);

      if (!item) {
        throw new Error(`Monitoring item ${itemId} not found`);
      }

      const updatedItem: MonitoringItem = {
        ...item,
        ...updates,
        updatedAt: new Date().toISOString(),
      };

      // checkInterval이 변경되면 nextCheckAt 재계산
      if (updates.checkInterval && updates.checkInterval !== item.checkInterval) {
        updatedItem.nextCheckAt = this.calculateNextCheck(
          updates.checkInterval,
          updatedItem.lastCheckedAt,
          updatedItem.customIntervalDays
        );
      }

      await invoke('update_monitoring_item', { updatedItem });
    } catch (error) {
      console.error('Failed to update monitoring item:', error);
      throw error;
    }
  }

  /**
   * 모니터링 항목 삭제
   */
  static async delete(itemId: string): Promise<void> {
    try {
      await invoke('delete_monitoring_item', { id: itemId });
    } catch (error) {
      console.error('Failed to delete monitoring item:', error);
      throw error;
    }
  }

  /**
   * 필터링된 항목 조회 (페이지네이션 지원)
   */
  static async getFiltered(
    filter: MonitoringFilter,
    options?: { page?: number; pageSize?: number }
  ): Promise<{ items: MonitoringItem[]; total: number; totalPages: number }> {
    const items = await this.loadAll();

    const filtered = items.filter(item => {
      if (filter.database && item.database !== filter.database) return false;
      if (filter.hasChanges !== undefined && item.hasChanges !== filter.hasChanges) return false;
      if (filter.isActive !== undefined && item.isActive !== filter.isActive) return false;
      if (filter.tags && filter.tags.length > 0) {
        const hasMatchingTag = filter.tags.some(tag => item.tags.includes(tag));
        if (!hasMatchingTag) return false;
      }
      if (filter.searchQuery) {
        const query = filter.searchQuery.toLowerCase();
        if (!item.scientificName.toLowerCase().includes(query)) return false;
      }
      return true;
    });

    // 페이지네이션이 요청되지 않으면 전체 결과 반환
    if (!options || !options.page || !options.pageSize) {
      return {
        items: filtered,
        total: filtered.length,
        totalPages: 1,
      };
    }

    // 페이지네이션 처리
    const { page, pageSize } = options;
    const total = filtered.length;
    const totalPages = Math.ceil(total / pageSize);
    const start = (page - 1) * pageSize;
    const end = start + pageSize;

    return {
      items: filtered.slice(start, end),
      total,
      totalPages,
    };
  }

  /**
   * 통계 계산
   */
  static async getStats(): Promise<MonitoringStats> {
    const items = await this.loadAll();
    const activeItems = items.filter(i => i.isActive);
    const itemsWithChanges = items.filter(i => i.hasChanges);

    // 다음 체크 시간 중 가장 빠른 것 찾기
    const nextCheckDates = activeItems
      .map(i => i.nextCheckAt)
      .filter((date): date is string => date !== undefined)
      .sort();

    // 마지막 체크 시간 중 가장 최근 것 찾기
    const lastCheckDates = items
      .map(i => i.lastCheckedAt)
      .sort()
      .reverse();

    return {
      totalItems: items.length,
      activeItems: activeItems.length,
      itemsWithChanges: itemsWithChanges.length,
      lastCheckDate: lastCheckDates[0],
      nextCheckDate: nextCheckDates[0],
      byDatabase: {
        worms: items.filter(i => i.database === 'worms').length,
        col: items.filter(i => i.database === 'col').length,
        lpsn: items.filter(i => i.database === 'lpsn').length,
        nibr: items.filter(i => i.database === 'nibr').length,
      },
    };
  }

  /**
   * 다음 체크 시간 계산
   *
   * @param interval 검증 주기 ('daily', 'weekly', 'monthly', 'manual', 'custom')
   * @param fromDate 기준 날짜 (ISO 8601)
   * @param customDays interval이 'custom'일 때 사용할 일수 (1-10)
   * @returns 다음 검증 시간 (ISO 8601)
   */
  static calculateNextCheck(
    interval: string,
    fromDate: string,
    customDays?: number
  ): string {
    const date = new Date(fromDate);

    switch (interval) {
      case 'daily':
        date.setDate(date.getDate() + 1);
        break;
      case 'weekly':
        date.setDate(date.getDate() + 7);
        break;
      case 'bimonthly':
        date.setMonth(date.getMonth() + 2);
        break;
      case 'monthly':
        date.setMonth(date.getMonth() + 1);
        break;
      case 'custom':
        if (!customDays || customDays < 1) {
          throw new Error('customDays는 1 이상이어야 합니다.');
        }
        date.setDate(date.getDate() + customDays);
        break;
      case 'manual':
        return fromDate; // manual은 자동 체크 안 함
      default:
        throw new Error(`Unknown interval: ${interval}`);
    }

    return date.toISOString();
  }

  /**
   * UUID 생성 (RFC4122 표준)
   * 브라우저/Node.js 환경 모두 지원
   */
  private static generateId(): string {
    // 브라우저 환경 (globalThis.crypto)
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
      return globalThis.crypto.randomUUID();
    }

    // Node.js 환경 (crypto 모듈)
    if (typeof require !== 'undefined') {
      try {
        const { randomUUID } = require('crypto');
        return randomUUID();
      } catch {
        // crypto 모듈 로드 실패 시 폴백
      }
    }

    // 폴백: 간단한 UUID v4 생성
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  /**
   * 재검증이 필요한 항목 조회 (자동 모니터링용)
   */
  static async getItemsNeedingRecheck(): Promise<MonitoringItem[]> {
    const items = await this.loadAll();
    const now = new Date().toISOString();

    return items.filter(item => {
      if (!item.isActive) return false;
      if (item.checkInterval === 'manual') return false;
      if (!item.nextCheckAt) return false;
      return item.nextCheckAt <= now;
    });
  }
}