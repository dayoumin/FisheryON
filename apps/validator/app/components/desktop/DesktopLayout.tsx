/**
 * 데스크탑 앱 전용 메인 레이아웃
 * 
 * ⚠️ 주의: 이 컴포넌트는 데스크탑 앱(Electron/Tauri)에서만 사용됩니다.
 * 웹 앱에서는 표시되지 않습니다.
 */
'use client';

import { useState, useEffect, useCallback } from 'react';
import { HelpCircle, Loader2 } from 'lucide-react';
import DesktopSidebar from './DesktopSidebar';
import DesktopValidatorView from './DesktopValidatorView';
import DesktopSettings from './DesktopSettings';
import MonitoringDashboard from './MonitoringDashboard';
import SchedulerPage from '../scheduler/SchedulerPage';
import UserGuide from '../validator/UserGuide';
import { ValidatorProvider } from '../validator/ValidatorContext';
import { ThemeProvider } from '@/app/hooks/useTheme';
import { AutoMonitor, ChangeDetection } from '@/app/lib/auto-monitor';
import { DesktopNotifications } from '@/app/lib/notifications';
import { Button } from '@/components/ui/button';
import '@/app/styles/desktop-unified.css';

/**
 * 변경사항 배열에서 학명과 요약 정보 추출 (알림용)
 */
function extractNotificationData(changes: ChangeDetection[]): {
  scientificNames: string[];
  changeSummary: string[];
} {
  // 학명 추출 (중복 제거)
  const uniqueNames = Array.from(new Set(changes.map(c => c.scientificName)));

  // 변경 요약 생성 (최대 3개)
  const summaries = changes.slice(0, 3).map(change => {
    const fieldLabel = {
      status: '상태',
      acceptedName: '정명',
      authority: '명명자',
      isValid: '유효성',
    }[change.field];

    const oldVal = typeof change.oldValue === 'boolean'
      ? (change.oldValue ? '유효' : '무효')
      : (change.oldValue || '없음');
    const newVal = typeof change.newValue === 'boolean'
      ? (change.newValue ? '유효' : '무효')
      : (change.newValue || '없음');

    return `• ${change.scientificName} (${change.database}): ${fieldLabel} ${oldVal} → ${newVal}`;
  });

  return {
    scientificNames: uniqueNames,
    changeSummary: summaries,
  };
}

export default function DesktopLayout() {
  const [currentView, setCurrentView] = useState('validator');
  const [selectedDatabase, setSelectedDatabase] = useState('col');
  const [showUserGuide, setShowUserGuide] = useState(false);
  const [isBackgroundChecking, setIsBackgroundChecking] = useState(false);
  const [showLongAbsenceModal, setShowLongAbsenceModal] = useState(false);
  const [daysAbsent, setDaysAbsent] = useState(0);

  // 로컬 스토리지에서 설정 복원
  useEffect(() => {
    const savedView = localStorage.getItem('desktop-current-view');
    const savedDatabase = localStorage.getItem('desktop-selected-database');
    
    if (savedView) setCurrentView(savedView);
    if (savedDatabase) setSelectedDatabase(savedDatabase);
  }, []);

  // 설정 변경 시 로컬 스토리지에 저장
  useEffect(() => {
    localStorage.setItem('desktop-current-view', currentView);
  }, [currentView]);

  useEffect(() => {
    localStorage.setItem('desktop-selected-database', selectedDatabase);
  }, [selectedDatabase]);

  // 알림 권한 요청
  useEffect(() => {
    const requestNotificationPermission = async () => {
      const hasPermission = await DesktopNotifications.requestPermission();
      if (hasPermission) {
        console.log('알림 권한 승인됨');
      }
    };

    requestNotificationPermission();
  }, []);

  // 장기간 미실행 체크
  useEffect(() => {
    const checkLongAbsence = () => {
      const config = AutoMonitor.getConfig();
      if (!config.enabled || config.names.length === 0) {
        return;
      }

      const now = Date.now();
      const lastCheck = config.lastCheck;

      if (lastCheck > 0) {
        const daysSinceLastCheck = Math.floor((now - lastCheck) / (24 * 60 * 60 * 1000));

        // 7일 이상 미실행 시 안내 모달 표시
        if (daysSinceLastCheck >= 7) {
          setDaysAbsent(daysSinceLastCheck);
          setShowLongAbsenceModal(true);

          // 알림도 표시
          DesktopNotifications.showLongAbsenceNotification(
            daysSinceLastCheck,
            () => {
              setShowLongAbsenceModal(false);
              setCurrentView('monitoring');
            }
          );
        }
      }
    };

    // 3초 후 체크 (초기 로딩 후)
    const timeoutId = setTimeout(checkLongAbsence, 3000);

    return () => {
      clearTimeout(timeoutId);
    };
  }, []); // 의도적으로 한 번만 실행 (초기 로딩 시)

  // 앱 시작시 자동 모니터링 실행
  useEffect(() => {
    const runInitialCheck = async () => {
      const config = AutoMonitor.getConfig();

      if (!config.enabled || config.names.length === 0) {
        return;
      }

      // 마지막 체크로부터 충분한 시간이 지났는지 확인 (최소 10분)
      const now = Date.now();
      const minInterval = 10 * 60 * 1000; // 10분
      if (now - config.lastCheck < minInterval) {
        console.log('최근에 체크했으므로 초기 모니터링 스킵');
        return;
      }

      setIsBackgroundChecking(true);

      try {
        const changes = await AutoMonitor.runScheduledCheck();

        if (changes.length > 0) {
          console.log(`초기 모니터링: ${changes.length}개 변경사항 감지`);

          // 변경사항 이벤트 발생 (사이드바 배지 업데이트 - 항상 표시)
          window.dispatchEvent(
            new CustomEvent('monitoring-changes', {
              detail: { count: changes.length },
            })
          );

          // 데스크탑 알림은 설정에 따라
          if (config.notifications) {
            const notificationData = extractNotificationData(changes);
            await DesktopNotifications.showChangesNotification(
              changes.length,
              () => {
                setCurrentView('monitoring');
              },
              notificationData
            );
          }
        }
      } catch (error) {
        console.error('초기 모니터링 실패:', error);

        // 에러 알림 표시
        await DesktopNotifications.showErrorNotification(
          '자동 검증 중 오류가 발생했습니다. 나중에 다시 시도해주세요.'
        );
      } finally {
        setIsBackgroundChecking(false);
      }
    };

    // 30초 후 실행 (초기 로딩 완료 후)
    const timeoutId = setTimeout(runInitialCheck, 30000);

    return () => {
      clearTimeout(timeoutId);
    };
  }, []); // 의도적으로 한 번만 실행 (앱 시작 시)

  // 설정 변경 카운터 (설정 변경 시 타이머 재생성을 위한 상태)
  const [configVersion, setConfigVersion] = useState(0);

  // 설정 변경 이벤트 리스너 (최상위에서 설정)
  useEffect(() => {
    const handleConfigChange = () => {
      console.log('모니터링 설정 변경 감지 - 타이머 재설정');
      setConfigVersion((v) => v + 1);
    };

    window.addEventListener('monitoring-config-changed', handleConfigChange);

    return () => {
      window.removeEventListener('monitoring-config-changed', handleConfigChange);
    };
  }, []);

  // 백그라운드 주기적 모니터링 (동적 간격)
  useEffect(() => {
    const runBackgroundCheck = async () => {
      const config = AutoMonitor.getConfig();

      // 모니터링이 활성화되어 있고, 체크가 필요한 경우에만 실행
      if (config.enabled && AutoMonitor.shouldCheck(config)) {
        setIsBackgroundChecking(true);

        try {
          const changes = await AutoMonitor.runScheduledCheck();

          if (changes.length > 0) {
            console.log(`백그라운드 모니터링: ${changes.length}개 변경사항 감지`);

            // 변경사항 이벤트 발생 (사이드바 배지 업데이트 - 항상 표시)
            window.dispatchEvent(
              new CustomEvent('monitoring-changes', {
                detail: { count: changes.length },
              })
            );

            // 데스크탑 알림은 설정에 따라
            if (config.notifications) {
              const notificationData = extractNotificationData(changes);
              await DesktopNotifications.showChangesNotification(
                changes.length,
                () => {
                  setCurrentView('monitoring');
                },
                notificationData
              );
            }
          }
        } catch (error) {
          console.error('백그라운드 모니터링 실패:', error);
        } finally {
          setIsBackgroundChecking(false);
        }
      }
    };

    // 설정에서 최소 간격 가져오기 (가장 짧은 간격에 맞춰 폴링)
    const config = AutoMonitor.getConfig();
    let minInterval = config.interval || 60; // 전역 기본값 (기본 60분)

    // 개별 학명 설정 중 가장 짧은 간격 찾기
    if (config.nameConfigs && config.nameConfigs.length > 0) {
      const intervals = config.nameConfigs
        .map(nc => nc.interval || config.interval)
        .filter((interval): interval is number => interval !== undefined);

      if (intervals.length > 0) {
        minInterval = Math.min(...intervals);
      }
    }

    // 최소 간격이 30분 미만이면 30분으로 제한 (과도한 폴링 방지)
    const pollingInterval = Math.max(minInterval, 30);
    const intervalMs = pollingInterval * 60 * 1000; // 분을 밀리초로 변환

    console.log(`백그라운드 모니터링 간격: ${pollingInterval}분`);

    // 주기적 실행
    const intervalId = setInterval(runBackgroundCheck, intervalMs);

    // Cleanup
    return () => {
      clearInterval(intervalId);
    };
  }, [configVersion]); // configVersion 변경 시 타이머 재생성

  // 키보드 접근성: Escape 키로 모달 닫기
  useEffect(() => {
    if (!showUserGuide) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowUserGuide(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showUserGuide]);

  // useCallback으로 함수 메모이제이션
  const handleShowUserGuide = useCallback(() => {
    setShowUserGuide((prev) => !prev);
  }, []);

  const handleCheckNow = useCallback(async () => {
    setShowLongAbsenceModal(false);
    setCurrentView('monitoring');

    // 즉시 재검증 시작
    setIsBackgroundChecking(true);
    try {
      const changes = await AutoMonitor.runScheduledCheck();
      const config = AutoMonitor.getConfig();

      if (changes.length > 0) {
        // 변경사항 이벤트 발생 (사이드바 배지 업데이트 - 항상 표시)
        window.dispatchEvent(
          new CustomEvent('monitoring-changes', {
            detail: { count: changes.length },
          })
        );

        // 데스크탑 알림은 설정에 따라
        if (config.notifications) {
          const notificationData = extractNotificationData(changes);
          await DesktopNotifications.showChangesNotification(
            changes.length,
            () => {
              setCurrentView('monitoring');
            },
            notificationData
          );
        }
      }
    } catch (error) {
      console.error('재검증 실패:', error);
    } finally {
      setIsBackgroundChecking(false);
    }
  }, []);

  const getCurrentViewTitle = () => {
    switch (currentView) {
      case 'validator':
        return '학명 검증';
      case 'scheduler':
        return '자동 검증 스케줄러';
      case 'monitoring':
        return '모니터링 & 검증 이력';
      case 'settings':
        return '설정';
      default:
        return '';
    }
  };

  // 탭 전환 최적화: 모든 뷰를 미리 렌더링하고 CSS로 표시/숨김 처리
  const renderMainContent = () => {
    return (
      <>
        <div style={{ display: currentView === 'validator' ? 'block' : 'none' }} className="h-full">
          <DesktopValidatorView
            selectedDatabase={selectedDatabase}
            onDatabaseChange={setSelectedDatabase}
          />
        </div>

        <div style={{ display: currentView === 'scheduler' ? 'block' : 'none' }} className="h-full">
          <SchedulerPage />
        </div>

        <div style={{ display: currentView === 'settings' ? 'block' : 'none' }} className="h-full">
          <DesktopSettings />
        </div>

        <div style={{ display: currentView === 'monitoring' ? 'block' : 'none' }} className="h-full">
          <MonitoringDashboard />
        </div>
      </>
    );
  };

  return (
    <ThemeProvider>
      <ValidatorProvider>
        <div className="desktop-app flex h-screen bg-gray-50 dark:bg-gray-900">
          {/* 사이드바 */}
          <DesktopSidebar
            currentView={currentView}
            onViewChange={setCurrentView}
          />
          
          {/* 메인 콘텐츠 및 도움말 패널 */}
          <div className="flex flex-1 overflow-hidden">
            {/* 메인 콘텐츠 */}
            <main className="flex-1 flex flex-col overflow-hidden">
              {/* 상단 헤더 바 */}
              <div className="flex items-center justify-between px-6 py-3 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
                <div className="flex items-center gap-3">
                  <h1 className="desktop-page-header">{getCurrentViewTitle()}</h1>
                  {isBackgroundChecking && (
                    <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>자동 검증 중...</span>
                    </div>
                  )}
                </div>
                <button
                  onClick={handleShowUserGuide}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  title="도움말"
                >
                  <HelpCircle className="desktop-icon-md text-gray-500 dark:text-gray-400" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                {renderMainContent()}
              </div>
            </main>

            {/* 사용자 가이드 모달 */}
            {showUserGuide && (
              <div
                className="fixed inset-0 bg-black bg-opacity-50 z-[9998] flex items-center justify-center p-8"
                onClick={(e) => {
                  // 백그라운드 클릭 시에만 닫기 (모달 내부 클릭은 무시)
                  if (e.target === e.currentTarget) {
                    setShowUserGuide(false);
                  }
                }}
                style={{ position: 'fixed' }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="user-guide-title"
              >
                <div
                  className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-full max-w-4xl max-h-[80vh] flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 flex justify-between items-center flex-shrink-0">
                    <h2 id="user-guide-title" className="text-xl font-semibold text-gray-900 dark:text-gray-100">사용자 가이드</h2>
                    <button
                      onClick={() => setShowUserGuide(false)}
                      className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                      aria-label="도움말 닫기"
                    >
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="overflow-y-auto p-6 flex-1">
                    <UserGuide isOpen={true} onToggle={() => setShowUserGuide(false)} />
                  </div>
                </div>
              </div>
            )}

            {/* 장기간 미실행 안내 모달 */}
            {showLongAbsenceModal && (
              <div
                className="fixed inset-0 bg-black bg-opacity-50 z-[9999] flex items-center justify-center p-8"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setShowLongAbsenceModal(false);
                  }
                }}
                style={{ position: 'fixed' }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="long-absence-title"
              >
                <div
                  className="bg-white dark:bg-gray-800 rounded-lg shadow-lg w-full max-w-md"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="p-6">
                    <h2 id="long-absence-title" className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
                      오랜만에 돌아오셨네요!
                    </h2>
                    <p className="text-gray-700 dark:text-gray-300 mb-6">
                      마지막 확인으로부터 <strong className="text-blue-600 dark:text-blue-400">{daysAbsent}일</strong>이 지났습니다.
                      <br />
                      모니터링 중인 학명을 확인하시겠습니까?
                    </p>
                    <div className="flex gap-3 justify-end">
                      <Button
                        variant="outline"
                        onClick={() => setShowLongAbsenceModal(false)}
                      >
                        나중에
                      </Button>
                      <Button
                        onClick={handleCheckNow}
                      >
                        지금 확인하기
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </ValidatorProvider>
    </ThemeProvider>
  );
}