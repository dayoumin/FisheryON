/**
 * 자동 검증 스케줄 설정 UI
 * 사용자가 모니터링 주기, 알림 등을 설정할 수 있습니다.
 */
'use client';

import { useState, useEffect } from 'react';
import { Bell, BellOff, Clock, Save } from 'lucide-react';
import { AutoMonitor, MonitoringInterval } from '@/app/lib/auto-monitor';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';

interface ScheduleSettingsProps {
  onClose: () => void;
}

export default function ScheduleSettings({ onClose }: ScheduleSettingsProps) {
  const [config, setConfig] = useState(AutoMonitor.getConfig());
  const [hasChanges, setHasChanges] = useState(false);

  // 설정 로드
  useEffect(() => {
    setConfig(AutoMonitor.getConfig());
  }, []);

  // 변경사항 추적
  useEffect(() => {
    const original = AutoMonitor.getConfig();
    const changed =
      config.enabled !== original.enabled ||
      config.interval !== original.interval ||
      config.notifications !== original.notifications;
    setHasChanges(changed);
  }, [config]);

  // 모니터링 활성화/비활성화
  const handleToggleEnabled = () => {
    setConfig({ ...config, enabled: !config.enabled });
  };

  // 알림 활성화/비활성화
  const handleToggleNotifications = () => {
    setConfig({ ...config, notifications: !config.notifications });
  };

  // 주기 변경
  const handleIntervalChange = (interval: MonitoringInterval) => {
    setConfig({ ...config, interval });
  };

  // 저장
  const handleSave = () => {
    AutoMonitor.saveConfig(config);
    setHasChanges(false);

    // 설정 변경 이벤트 발생 (DesktopLayout이 타이머를 재설정하도록)
    window.dispatchEvent(new CustomEvent('monitoring-config-changed'));

    onClose();
  };

  // 취소
  const handleCancel = () => {
    if (hasChanges) {
      const confirmCancel = confirm('변경사항을 저장하지 않고 닫으시겠습니까?');
      if (!confirmCancel) return;
    }
    onClose();
  };

  // 간격 옵션
  const intervalOptions: { value: MonitoringInterval; label: string }[] = [
    { value: 30, label: '30분마다' },
    { value: 60, label: '1시간마다' },
    { value: 180, label: '3시간마다' },
    { value: 360, label: '6시간마다' },
    { value: 720, label: '12시간마다' },
    { value: 1440, label: '24시간마다' },
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-[9999] flex items-center justify-center p-8">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg w-full max-w-2xl">
        {/* 헤더 */}
        <div className="border-b border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            자동 검증 설정
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
            모니터링 중인 학명을 자동으로 재검증하는 설정을 관리합니다
          </p>
        </div>

        {/* 본문 */}
        <div className="p-6 space-y-6">
          {/* 모니터링 활성화 */}
          <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                자동 모니터링
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                등록된 학명을 주기적으로 자동 검증합니다
              </p>
            </div>
            <Switch
              checked={config.enabled}
              onCheckedChange={handleToggleEnabled}
            />
          </div>

          {/* 검증 주기 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              <Clock className="inline-block w-4 h-4 mr-2" />
              검증 주기
            </label>
            <div className="grid grid-cols-2 gap-3">
              {intervalOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => handleIntervalChange(option.value)}
                  disabled={!config.enabled}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    config.interval === option.value
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                      : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                  } ${
                    !config.enabled
                      ? 'opacity-50 cursor-not-allowed'
                      : 'cursor-pointer'
                  }`}
                >
                  <span className="font-medium">{option.label}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              개별 학명마다 다른 주기를 설정할 수도 있습니다 (모니터링 탭에서 설정)
            </p>
          </div>

          {/* 알림 설정 */}
          <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                {config.notifications ? (
                  <Bell className="w-4 h-4" />
                ) : (
                  <BellOff className="w-4 h-4" />
                )}
                데스크탑 알림
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                변경사항 감지 시 알림을 표시합니다
              </p>
            </div>
            <Switch
              checked={config.notifications}
              onCheckedChange={handleToggleNotifications}
              disabled={!config.enabled}
            />
          </div>

          {/* 통계 */}
          <div className="bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
              현재 모니터링 상태
            </h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-700 dark:text-gray-300">모니터링 중인 학명</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  {config.names.length}개
                </p>
              </div>
              <div>
                <p className="text-gray-700 dark:text-gray-300">마지막 확인</p>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  {config.lastCheck > 0
                    ? new Date(config.lastCheck).toLocaleString('ko-KR')
                    : '아직 없음'}
                </p>
              </div>
            </div>
          </div>

          {/* 안내 메시지 */}
          {config.names.length === 0 && (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
              <p className="text-sm text-yellow-800 dark:text-yellow-300">
                모니터링 중인 학명이 없습니다. 학명 검증 후 "모니터링 추가" 버튼을 눌러 학명을 추가하세요.
              </p>
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className="border-t border-gray-200 dark:border-gray-700 p-6 flex justify-between items-center">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            {hasChanges && (
              <span className="text-orange-600 dark:text-orange-400">
                저장되지 않은 변경사항이 있습니다
              </span>
            )}
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={handleCancel}
            >
              취소
            </Button>
            <Button
              onClick={handleSave}
              disabled={!hasChanges}
            >
              <Save className="w-4 h-4 mr-2" />
              저장
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
