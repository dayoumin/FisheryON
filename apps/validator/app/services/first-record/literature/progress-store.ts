/**
 * 문헌 검색 진행 상황 저장소
 *
 * 메모리 기반 저장소 (서버리스 환경에서도 작동)
 * 5분 후 자동 정리
 */

import type { SearchProgress, SourceProgress } from './types';

class ProgressStore {
  private store = new Map<string, SearchProgress>();
  private timers = new Map<string, NodeJS.Timeout>();

  /**
   * 진행 상황 저장
   */
  set(sessionId: string, progress: SearchProgress): void {
    this.store.set(sessionId, progress);

    // 기존 타이머 제거
    const existingTimer = this.timers.get(sessionId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    // 5분 후 자동 삭제
    const timer = setTimeout(() => {
      this.delete(sessionId);
    }, 5 * 60 * 1000);

    this.timers.set(sessionId, timer);
  }

  /**
   * 진행 상황 조회
   */
  get(sessionId: string): SearchProgress | null {
    return this.store.get(sessionId) || null;
  }

  /**
   * 소스별 진행 상황 업데이트
   * Race condition을 피하기 위해 직접 수정
   */
  updateSource(sessionId: string, source: string, progress: SourceProgress): void {
    const current = this.store.get(sessionId);
    if (!current) return;

    // 직접 수정 (참조 유지)
    current.sources[source] = progress;

    // 완료된 소스 카운트
    const completed = Object.values(current.sources).filter(
      s => s.status === 'completed' || s.status === 'error'
    ).length;

    current.completedSources = completed;
    current.totalResults = Object.values(current.sources).reduce(
      (sum, s) => sum + s.resultCount,
      0
    );
    current.isComplete = completed === current.totalSources;

    // 타이머만 갱신
    this.resetTimer(sessionId);
  }

  /**
   * 타이머 갱신 (내부 메서드)
   */
  private resetTimer(sessionId: string): void {
    const existingTimer = this.timers.get(sessionId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      this.delete(sessionId);
    }, 5 * 60 * 1000);

    this.timers.set(sessionId, timer);
  }

  /**
   * 진행 상황 삭제
   */
  delete(sessionId: string): void {
    this.store.delete(sessionId);

    const timer = this.timers.get(sessionId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(sessionId);
    }
  }

  /**
   * 모든 진행 상황 조회 (디버깅용)
   */
  getAll(): SearchProgress[] {
    return Array.from(this.store.values());
  }

  /**
   * 저장소 크기 조회
   */
  size(): number {
    return this.store.size;
  }
}

// 싱글톤 인스턴스
export const progressStore = new ProgressStore();
