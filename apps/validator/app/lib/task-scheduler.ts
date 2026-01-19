/**
 * Windows 작업 스케줄러 연동
 */

import { invoke } from '@tauri-apps/api/core';

export class TaskScheduler {
  /**
   * Windows 작업 스케줄러에 자동 재검증 작업 등록
   * @param interval 'daily' | 'weekly' | 'monthly'
   * @param startTime 실행 시간 (HH:MM 형식, 예: "09:00")
   */
  static async setupTask(interval: 'daily' | 'weekly' | 'monthly', startTime: string = '09:00'): Promise<string> {
    try {
      const result = await invoke<string>('setup_windows_task', { interval, startTime });
      return result;
    } catch (error) {
      throw new Error(`Failed to setup task: ${error}`);
    }
  }

  /**
   * Windows 작업 스케줄러에서 자동 재검증 작업 제거
   */
  static async removeTask(): Promise<string> {
    try {
      const result = await invoke<string>('remove_windows_task');
      return result;
    } catch (error) {
      throw new Error(`Failed to remove task: ${error}`);
    }
  }

  /**
   * 작업 스케줄러에 등록되어 있는지 확인
   */
  static async checkTaskExists(): Promise<boolean> {
    try {
      const result = await invoke<boolean>('check_task_exists');
      return result;
    } catch (error) {
      console.error('Failed to check task:', error);
      return false;
    }
  }

  /**
   * 자동 체크 모드인지 확인 (--auto-check 플래그)
   */
  static isAutoCheckMode(): boolean {
    if (typeof window === 'undefined') return false;
    return (window as { __AUTO_CHECK_MODE__?: boolean }).__AUTO_CHECK_MODE__ === true;
  }
}
