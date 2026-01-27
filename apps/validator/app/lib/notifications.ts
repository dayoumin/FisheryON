/**
 * 데스크탑 알림 시스템
 * Notification API를 사용하여 변경사항을 사용자에게 알립니다.
 */

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  requireInteraction?: boolean;
  onClick?: () => void;
}

export class DesktopNotifications {
  private static readonly PERMISSION_KEY = 'desktop-notification-permission';

  /**
   * 알림 권한 요청
   */
  static async requestPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      console.warn('이 브라우저는 데스크탑 알림을 지원하지 않습니다.');
      return false;
    }

    if (Notification.permission === 'granted') {
      return true;
    }

    if (Notification.permission === 'denied') {
      console.warn('사용자가 알림 권한을 거부했습니다.');
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      const granted = permission === 'granted';

      // 권한 상태 저장
      localStorage.setItem(this.PERMISSION_KEY, granted ? 'granted' : 'denied');

      return granted;
    } catch (error) {
      console.error('알림 권한 요청 실패:', error);
      return false;
    }
  }

  /**
   * 알림 권한 확인
   */
  static hasPermission(): boolean {
    if (!('Notification' in window)) {
      return false;
    }
    return Notification.permission === 'granted';
  }

  /**
   * 알림 표시
   */
  static async show(options: NotificationOptions): Promise<Notification | null> {
    // 권한 확인
    if (!this.hasPermission()) {
      const granted = await this.requestPermission();
      if (!granted) {
        console.warn('알림 권한이 없어 알림을 표시할 수 없습니다.');
        return null;
      }
    }

    try {
      const notification = new Notification(options.title, {
        body: options.body,
        icon: options.icon || '/favicon.ico', // 실제 존재하는 파일 사용
        tag: options.tag,
        requireInteraction: options.requireInteraction || false,
      });

      // 클릭 이벤트 핸들러
      if (options.onClick) {
        const clickHandler = options.onClick;
        notification.onclick = () => {
          clickHandler();
          notification.close();
        };
      }

      return notification;
    } catch (error) {
      console.error('알림 표시 실패:', error);
      return null;
    }
  }

  /**
   * 변경사항 알림 표시 (학명 포함)
   */
  static async showChangesNotification(
    changesCount: number,
    onClick?: () => void,
    options?: {
      scientificNames?: string[]; // 변경된 학명 목록
      changeSummary?: string[]; // 주요 변경 내용
    }
  ): Promise<Notification | null> {
    let title = '학명 변경 감지';
    let body = `${changesCount}개 학명에서 변경사항이 감지되었습니다.\n클릭하여 자세히 보기`;

    // 학명이 제공되면 제목에 포함
    if (options?.scientificNames && options.scientificNames.length > 0) {
      const firstSpecies = options.scientificNames[0];
      if (changesCount === 1) {
        title = `${firstSpecies} 변경됨`;
      } else {
        const additionalCount = changesCount - 1;
        title = `${firstSpecies} 외 ${additionalCount}개 변경`;
      }
    }

    // 변경 요약이 제공되면 본문에 포함
    if (options?.changeSummary && options.changeSummary.length > 0) {
      const summary = options.changeSummary.slice(0, 3).join('\n');
      body = `${summary}\n\n클릭하여 자세히 보기`;
    }

    return this.show({
      title,
      body,
      tag: 'monitoring-changes',
      requireInteraction: true,
      onClick,
    });
  }

  /**
   * 검증 완료 알림 표시
   */
  static async showValidationCompleteNotification(
    totalCount: number,
    changesCount: number,
    onClick?: () => void
  ): Promise<Notification | null> {
    const hasChanges = changesCount > 0;

    return this.show({
      title: hasChanges ? '자동 검증 완료 (변경사항 있음)' : '자동 검증 완료',
      body: hasChanges
        ? `${totalCount}개 학명 검증 완료\n${changesCount}개 변경사항 감지됨`
        : `${totalCount}개 학명 검증 완료\n변경사항 없음`,
      tag: 'validation-complete',
      requireInteraction: hasChanges,
      onClick,
    });
  }

  /**
   * 에러 알림 표시
   */
  static async showErrorNotification(
    message: string,
    onClick?: () => void
  ): Promise<Notification | null> {
    return this.show({
      title: '자동 검증 오류',
      body: message,
      tag: 'validation-error',
      requireInteraction: true,
      onClick,
    });
  }

  /**
   * 장기간 미실행 안내 알림
   */
  static async showLongAbsenceNotification(
    daysAbsent: number,
    onClick?: () => void
  ): Promise<Notification | null> {
    return this.show({
      title: '오랜만에 돌아오셨네요!',
      body: `마지막 확인으로부터 ${daysAbsent}일이 지났습니다.\n모니터링 중인 학명을 확인하시겠습니까?`,
      tag: 'long-absence',
      requireInteraction: true,
      onClick,
    });
  }
}
