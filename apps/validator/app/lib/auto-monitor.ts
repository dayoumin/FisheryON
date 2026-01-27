/**
 * 자동 모니터링 시스템
 * 등록된 학명들을 주기적으로 재검증하고 변경사항을 감지합니다.
 */

import { ValidationResult } from "./types";
import { validateNamesAPI } from "@/app/services/validationAPI";

export type MonitoringInterval = number; // 분 단위 (30, 60, 180, 360, 720, 1440)

// 데이터베이스 타입 상수
export const DATABASE_TYPES = {
  WORMS: 'worms',
  COL: 'col',
  LPSN: 'lpsn'
} as const;

export type DatabaseType = typeof DATABASE_TYPES[keyof typeof DATABASE_TYPES];

// 모든 DB 목록
export const ALL_DATABASES: DatabaseType[] = [
  DATABASE_TYPES.WORMS,
  DATABASE_TYPES.COL,
  DATABASE_TYPES.LPSN
];

export interface MonitoringNameConfig {
  name: string;
  interval?: MonitoringInterval; // 개별 주기 (선택사항, 없으면 전역 설정 사용)
  databases?: DatabaseType[]; // 모니터링할 DB 목록 (선택사항, 없으면 모든 DB)
  lastCheck?: number;
}

export interface MonitoringConfig {
  names: string[]; // 최대 10개 (호환성을 위해 유지)
  nameConfigs?: MonitoringNameConfig[]; // 개별 설정
  interval: MonitoringInterval; // 전역 기본 주기
  enabled: boolean;
  lastCheck: number;
  notifications: boolean;
}

export interface MonitoringResult {
  scientificName: string;
  timestamp: number;
  database: string;
  result: ValidationResult;
}

export interface ChangeDetection {
  scientificName: string;
  database: string;
  field: 'status' | 'acceptedName' | 'authority' | 'isValid';
  oldValue: string | boolean | null;
  newValue: string | boolean | null;
  severity: 'info' | 'warning' | 'critical';
  timestamp: number;
}

export class AutoMonitor {
  private static readonly CONFIG_KEY = 'desktop-auto-monitor-config';
  private static readonly RESULTS_KEY = 'desktop-auto-monitor-results';
  private static readonly CHANGES_KEY = 'desktop-auto-monitor-changes';
  private static readonly LAST_NOTIFICATION_KEY = 'desktop-auto-monitor-last-notification';

  // 캐시 저장소
  private static dbCache = new Map<string, DatabaseType[]>();
  private static intervalCache = new Map<string, MonitoringInterval>();

  // 기본 설정
  static getDefaultConfig(): MonitoringConfig {
    return {
      names: [],
      interval: 60, // 기본값: 1시간
      enabled: false,
      lastCheck: 0,
      notifications: true,
    };
  }

  // 설정 가져오기
  static getConfig(): MonitoringConfig {
    try {
      const saved = localStorage.getItem(this.CONFIG_KEY);
      if (saved) {
        return { ...this.getDefaultConfig(), ...JSON.parse(saved) };
      }
      return this.getDefaultConfig();
    } catch {
      return this.getDefaultConfig();
    }
  }

  // 설정 저장
  static saveConfig(config: MonitoringConfig): void {
    try {
      localStorage.setItem(this.CONFIG_KEY, JSON.stringify(config));
      // 설정이 변경되면 캐시 전체 초기화
      this.clearCache();
    } catch (error) {
      console.error('자동 모니터링 설정 저장 실패:', error);
    }
  }

  // 캐시 초기화
  static clearCache(): void {
    this.dbCache.clear();
    this.intervalCache.clear();
  }

  // 모니터링 학명 추가
  static addMonitoringName(name: string, interval?: MonitoringInterval | number, databases?: DatabaseType[]): boolean {
    const config = this.getConfig();

    if (config.names.length >= 20) {
      return false; // 최대 20개 제한
    }

    if (config.names.includes(name.trim())) {
      return false; // 중복 방지
    }

    config.names.push(name.trim());

    // 개별 설정 추가
    if (!config.nameConfigs) {
      config.nameConfigs = [];
    }
    config.nameConfigs.push({
      name: name.trim(),
      interval: interval || config.interval,
      databases: databases || ALL_DATABASES // 기본값: 모든 DB
    });

    this.saveConfig(config);
    return true;
  }

  // 모니터링 학명 제거
  static removeMonitoringName(name: string): void {
    const config = this.getConfig();
    config.names = config.names.filter(n => n !== name);

    // 개별 설정도 제거
    if (config.nameConfigs) {
      config.nameConfigs = config.nameConfigs.filter(nc => nc.name !== name);
    }

    this.saveConfig(config);
  }

  // 개별 학명 주기 변경
  static updateNameInterval(name: string, interval: MonitoringInterval): void {
    const config = this.getConfig();

    if (!config.nameConfigs) {
      config.nameConfigs = [];
    }

    const existingConfig = config.nameConfigs.find(nc => nc.name === name);
    if (existingConfig) {
      existingConfig.interval = interval;
    } else {
      config.nameConfigs.push({ name, interval, databases: ALL_DATABASES });
    }

    this.saveConfig(config);

    // 캐시 무효화
    this.intervalCache.delete(name);
  }

  // 개별 학명 DB 선택 변경
  static updateNameDatabases(name: string, databases: DatabaseType[]): void {
    const config = this.getConfig();

    if (!config.nameConfigs) {
      config.nameConfigs = [];
    }

    const existingConfig = config.nameConfigs.find(nc => nc.name === name);
    if (existingConfig) {
      existingConfig.databases = databases;
    } else {
      config.nameConfigs.push({
        name,
        interval: config.interval,
        databases
      });
    }

    this.saveConfig(config);

    // 캐시 무효화
    this.dbCache.delete(name);
  }

  // 특정 학명의 주기 가져오기
  static getNameInterval(name: string): MonitoringInterval {
    // 캐시 확인
    const cached = this.intervalCache.get(name);
    if (cached !== undefined) {
      return cached;
    }

    const config = this.getConfig();
    let interval = config.interval;

    if (config.nameConfigs) {
      const nameConfig = config.nameConfigs.find(nc => nc.name === name);
      if (nameConfig && nameConfig.interval) {
        interval = nameConfig.interval;
      }
    }

    // 캐시 저장
    this.intervalCache.set(name, interval);
    return interval;
  }

  // 특정 학명의 DB 목록 가져오기
  static getNameDatabases(name: string): DatabaseType[] {
    // 캐시 확인
    const cached = this.dbCache.get(name);
    if (cached !== undefined) {
      return cached;
    }

    const config = this.getConfig();
    let databases = ALL_DATABASES;

    if (config.nameConfigs) {
      const nameConfig = config.nameConfigs.find(nc => nc.name === name);
      if (nameConfig && nameConfig.databases) {
        databases = nameConfig.databases;
      }
    }

    // 캐시 저장
    this.dbCache.set(name, databases);
    return databases;
  }

  // 이전 결과 가져오기
  static getLastResults(): MonitoringResult[] {
    try {
      const saved = localStorage.getItem(this.RESULTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  // 결과 저장
  static saveResults(results: MonitoringResult[]): void {
    try {
      localStorage.setItem(this.RESULTS_KEY, JSON.stringify(results));
    } catch (error) {
      console.error('모니터링 결과 저장 실패:', error);
    }
  }

  // 변경사항 가져오기
  static getChanges(): ChangeDetection[] {
    try {
      const saved = localStorage.getItem(this.CHANGES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  // 변경사항 초기화
  static clearChanges(): void {
    try {
      localStorage.removeItem(this.CHANGES_KEY);
    } catch (error) {
      console.error('변경사항 초기화 실패:', error);
    }
  }

  // 변경사항 저장
  static saveChanges(changes: ChangeDetection[]): void {
    try {
      const existing = this.getUnreadChanges();
      const updated = [...existing, ...changes];
      localStorage.setItem(this.CHANGES_KEY, JSON.stringify(updated));
    } catch (error) {
      console.error('변경사항 저장 실패:', error);
    }
  }

  // 읽지 않은 변경사항 가져오기
  static getUnreadChanges(): ChangeDetection[] {
    try {
      const saved = localStorage.getItem(this.CHANGES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  // 변경사항 읽음 처리
  static markChangesAsRead(): void {
    try {
      localStorage.removeItem(this.CHANGES_KEY);
      // 알림도 오늘 처리된 것으로 표시
      localStorage.setItem(this.LAST_NOTIFICATION_KEY, Date.now().toString());
    } catch (error) {
      console.error('변경사항 읽음 처리 실패:', error);
    }
  }

  // 오늘 이미 알림을 보냈는지 확인
  static hasNotifiedToday(): boolean {
    try {
      const lastNotification = localStorage.getItem(this.LAST_NOTIFICATION_KEY);
      if (!lastNotification) return false;

      const lastTime = parseInt(lastNotification);
      const now = Date.now();
      const oneDayMs = 24 * 60 * 60 * 1000;

      // 마지막 알림으로부터 24시간이 지났는지 확인
      return (now - lastTime) < oneDayMs;
    } catch {
      return false;
    }
  }

  // 알림 전송 시각 기록
  static markNotificationSent(): void {
    try {
      localStorage.setItem(this.LAST_NOTIFICATION_KEY, Date.now().toString());
    } catch (error) {
      console.error('알림 시각 기록 실패:', error);
    }
  }

  // 검증이 필요한지 확인 (전체 검사)
  static shouldCheck(config?: MonitoringConfig): boolean {
    const cfg = config || this.getConfig();

    if (!cfg.enabled || cfg.names.length === 0) {
      return false;
    }

    // 각 학명별로 검사가 필요한지 확인

    for (const name of cfg.names) {
      if (this.shouldCheckName(name, cfg)) {
        return true;
      }
    }

    return false;
  }

  // 특정 학명의 검증이 필요한지 확인
  static shouldCheckName(name: string, config?: MonitoringConfig): boolean {
    const cfg = config || this.getConfig();
    const now = Date.now();

    // 개별 설정 확인
    if (cfg.nameConfigs) {
      const nameConfig = cfg.nameConfigs.find(nc => nc.name === name);
      if (nameConfig) {
        const lastCheck = nameConfig.lastCheck || 0;
        const interval = nameConfig.interval || cfg.interval;
        const intervalMs = this.getIntervalMs(interval);

        if (lastCheck === 0) return true;
        return (now - lastCheck) >= intervalMs;
      }
    }

    // 전역 설정 사용
    const lastCheck = cfg.lastCheck;
    if (lastCheck === 0) return true;

    const intervalMs = this.getIntervalMs(cfg.interval);
    return (now - lastCheck) >= intervalMs;
  }

  // 간격을 밀리초로 변환
  private static getIntervalMs(interval: MonitoringInterval): number {
    // interval이 분 단위 숫자
    return interval * 60 * 1000; // 분을 밀리초로 변환
  }

  // 모든 등록된 학명 검증
  static async validateMonitoringNames(): Promise<MonitoringResult[]> {
    const config = this.getConfig();
    const results: MonitoringResult[] = [];
    const now = Date.now();

    for (const name of config.names) {
      // 개별 학명이 검사가 필요한지 확인
      if (!this.shouldCheckName(name, config)) {
        continue; // 이 학명은 아직 검사 시기가 아님
      }

      try {
        // 이 학명에 대해 선택된 DB 목록 가져오기
        const selectedDatabases = this.getNameDatabases(name);

        console.log(`🔍 ${name} 모니터링 - DB: ${selectedDatabases.join(', ')}`);

        for (const database of selectedDatabases) {
          const apiResults = await validateNamesAPI([name], [database]);
          const result = apiResults[0];

          results.push({
            scientificName: name,
            timestamp: now,
            database,
            result,
          });
        }

        // 개별 학명의 lastCheck 업데이트
        if (config.nameConfigs) {
          const nameConfig = config.nameConfigs.find(nc => nc.name === name);
          if (nameConfig) {
            nameConfig.lastCheck = now;
          }
        }

        // API 호출 간격 조절
        await new Promise(resolve => setTimeout(resolve, 1000));

      } catch (error) {
        console.error(`모니터링 검증 실패 (${name}):`, error);
      }
    }

    // 변경된 설정 저장
    if (results.length > 0) {
      this.saveConfig(config);
    }

    return results;
  }

  // 변경사항 감지
  static detectChanges(oldResults: MonitoringResult[], newResults: MonitoringResult[]): ChangeDetection[] {
    const changes: ChangeDetection[] = [];

    for (const newResult of newResults) {
      const oldResult = oldResults.find(
        r => r.scientificName === newResult.scientificName && 
             r.database === newResult.database
      );

      if (!oldResult) continue; // 첫 검증은 변경사항 없음

      // 주요 필드 변경 검사 (문자열/불리언 필드)
      const fieldsToCheck = [
        { key: 'isValid', severity: 'critical' as const },
        { key: 'status', severity: 'warning' as const },
        { key: 'acceptedName', severity: 'info' as const },
      ];

      for (const field of fieldsToCheck) {
        const oldValue = oldResult.result[field.key as keyof ValidationResult];
        const newValue = newResult.result[field.key as keyof ValidationResult];

        if (oldValue !== newValue) {
          changes.push({
            scientificName: newResult.scientificName,
            database: newResult.database,
            field: field.key as 'status' | 'acceptedName' | 'authority' | 'isValid',
            oldValue: oldValue as string | boolean | null,
            newValue: newValue as string | boolean | null,
            severity: field.severity,
            timestamp: newResult.timestamp,
          });
        }
      }

      // authority는 객체이므로 깊은 비교 (name 필드만)
      const oldAuth = oldResult.result.authority;
      const newAuth = newResult.result.authority;

      if (oldAuth?.name !== newAuth?.name) {
        changes.push({
          scientificName: newResult.scientificName,
          database: newResult.database,
          field: 'authority',
          oldValue: oldAuth?.name || null,
          newValue: newAuth?.name || null,
          severity: 'info',
          timestamp: newResult.timestamp,
        });
      }
    }

    return changes;
  }

  // 자동 검증 실행
  static async runScheduledCheck(): Promise<ChangeDetection[]> {
    const config = this.getConfig();
    
    if (!this.shouldCheck(config)) {
      return [];
    }

    console.log('자동 모니터링 검증 시작...');
    
    try {
      const oldResults = this.getLastResults();
      const newResults = await this.validateMonitoringNames();
      
      const changes = this.detectChanges(oldResults, newResults);
      
      // 결과 및 변경사항 저장
      this.saveResults(newResults);
      
      if (changes.length > 0) {
        this.saveChanges(changes);
        console.log(`${changes.length}개 변경사항 감지됨`);
      }

      // 마지막 검증 시간 업데이트
      config.lastCheck = Date.now();
      this.saveConfig(config);

      return changes;
      
    } catch (error) {
      console.error('자동 모니터링 실행 실패:', error);
      return [];
    }
  }

  // 앱 시작 시 자동 실행
  static async onAppStart(): Promise<void> {
    const config = this.getConfig();

    if (!config.enabled) {
      return;
    }

    // 마지막 체크로부터 충분한 시간이 지났는지 확인 (최소 10분)
    const now = Date.now();
    const minInterval = 10 * 60 * 1000; // 10분

    if (now - config.lastCheck < minInterval) {
      // 너무 최근에 체크했다면 스킵
      return;
    }

    // 백그라운드에서 조용히 실행 (더 긴 지연으로 초기 로딩 영향 최소화)
    setTimeout(async () => {
      try {
        const changes = await this.runScheduledCheck();

        if (changes.length > 0 && config.notifications) {
          // 알림 표시 (추후 구현)
          console.log('변경사항 알림 표시 필요:', changes);
        }
      } catch (error) {
        console.error('앱 시작 시 자동 검증 실패:', error);
      }
    }, 30000); // 30초 후 실행으로 변경 (초기 로딩 성능 개선)
  }
}