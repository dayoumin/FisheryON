import { ValidationResult } from "@/app/lib/types";

export interface ValidationProgress {
  id: string;
  timestamp: string;
  database: string;
  inputType: 'manual' | 'file';
  fileName?: string;
  total: number;
  processed: number;
  results: ValidationResult[];
  remaining: string[];
  status: 'in_progress' | 'completed' | 'cancelled';
  estimatedTimeRemaining?: string;
}

export class ProgressStorage {
  private static readonly STORAGE_KEY = 'validation_progress';
  private static readonly MAX_AGE_HOURS = 24 * 7; // 7일

  /**
   * 진행 상황 저장
   */
  static save(progress: ValidationProgress): void {
    try {
      const existing = this.getAll();
      const updated = existing.filter(p => p.id !== progress.id);
      updated.push(progress);
      
      // 7일 이상 된 항목 제거
      const cutoffTime = Date.now() - (this.MAX_AGE_HOURS * 60 * 60 * 1000);
      const filtered = updated.filter(p => 
        new Date(p.timestamp).getTime() > cutoffTime
      );
      
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filtered));
    } catch (error) {
      console.error('Failed to save progress:', error);
    }
  }

  /**
   * 특정 ID의 진행 상황 불러오기
   */
  static get(id: string): ValidationProgress | null {
    try {
      const all = this.getAll();
      return all.find(p => p.id === id) || null;
    } catch {
      return null;
    }
  }

  /**
   * 최신 미완료 작업 불러오기
   */
  static getLatestIncomplete(): ValidationProgress | null {
    try {
      const all = this.getAll();
      const incomplete = all.filter(p => p.status === 'in_progress');
      
      if (incomplete.length === 0) return null;
      
      // 가장 최근 것 반환
      return incomplete.sort((a, b) => 
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )[0];
    } catch {
      return null;
    }
  }

  /**
   * 모든 진행 상황 불러오기
   */
  static getAll(): ValidationProgress[] {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (!stored) return [];
      
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * 특정 진행 상황 삭제
   */
  static remove(id: string): void {
    try {
      const existing = this.getAll();
      const filtered = existing.filter(p => p.id !== id);
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filtered));
    } catch (error) {
      console.error('Failed to remove progress:', error);
    }
  }

  /**
   * 모든 진행 상황 삭제
   */
  static clear(): void {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear progress:', error);
    }
  }

  /**
   * 진행률 계산
   */
  static calculatePercentage(progress: ValidationProgress): number {
    if (progress.total === 0) return 0;
    return Math.round((progress.processed / progress.total) * 100);
  }

  /**
   * 새 진행 상황 ID 생성
   */
  static generateId(): string {
    return `val_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 자동 저장 인터벌 설정 (10분마다)
   */
  static setupAutoSave(
    getCurrentProgress: () => ValidationProgress | null,
    intervalMs: number = 10 * 60 * 1000
  ): () => void {
    const interval = setInterval(() => {
      const progress = getCurrentProgress();
      if (progress && progress.status === 'in_progress') {
        this.save(progress);
        console.log('Progress auto-saved');
      }
    }, intervalMs);

    // cleanup 함수 반환
    return () => clearInterval(interval);
  }
}