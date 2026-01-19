/**
 * 데스크탑 앱 전용 설정 화면
 *
 * ⚠️ 주의: 이 컴포넌트는 데스크탑 앱(Electron/Tauri)에서만 사용됩니다.
 * 웹 앱에서는 표시되지 않습니다.
 */
'use client';

import { useState, useEffect } from 'react';
import { useTheme } from '@/app/hooks/useTheme';
import { useSettings, DATA_SOURCE_INFO, type KoreanNameDataSource } from '@/app/hooks/useSettings';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Settings,
  Minimize2,
  Bell,
  Sun,
  Volume2,
  Power,
  Database,
  Clock
} from "lucide-react";
import ScheduleSettings from './ScheduleSettings';

export default function DesktopSettings() {
  const { theme, actualTheme, setTheme } = useTheme();
  const { koreanNameDataSource, setKoreanNameDataSource } = useSettings();

  // 시스템 트레이 설정
  const [minimizeToTray, setMinimizeToTray] = useState(true);
  const [showNotifications, setShowNotifications] = useState(true);
  const [notificationSound, setNotificationSound] = useState(true);
  const [startWithSystem, setStartWithSystem] = useState(false);

  // 스케줄 설정 모달
  const [showScheduleSettings, setShowScheduleSettings] = useState(false);
  
  // 설정 로드
  useEffect(() => {
    // 트레이 설정
    const traySettings = localStorage.getItem('tray-settings');
    if (traySettings) {
      const parsed = JSON.parse(traySettings);
      setMinimizeToTray(parsed.minimizeToTray ?? true);
      setShowNotifications(parsed.showNotifications ?? true);
      setNotificationSound(parsed.notificationSound ?? true);
      setStartWithSystem(parsed.startWithSystem ?? false);
    }
  }, []);

  // 트레이 설정 저장
  const handleTraySettingChange = (key: string, value: boolean) => {
    const settings = {
      minimizeToTray: key === 'minimizeToTray' ? value : minimizeToTray,
      showNotifications: key === 'showNotifications' ? value : showNotifications,
      notificationSound: key === 'notificationSound' ? value : notificationSound,
      startWithSystem: key === 'startWithSystem' ? value : startWithSystem
    };

    // 상태 업데이트
    switch (key) {
      case 'minimizeToTray':
        setMinimizeToTray(value);
        break;
      case 'showNotifications':
        setShowNotifications(value);
        break;
      case 'notificationSound':
        setNotificationSound(value);
        break;
      case 'startWithSystem':
        setStartWithSystem(value);
        break;
    }

    // 저장
    localStorage.setItem('tray-settings', JSON.stringify(settings));

    // Electron IPC로 설정 전송
    if (typeof window !== 'undefined' && window.electron?.ipcRenderer) {
      window.electron.ipcRenderer.send('update-tray-settings', settings);
    }
  };

  return (
    <div className="desktop-page-container p-6 bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto space-y-4 pb-8">
        {/* 헤더 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="desktop-page-header flex items-center desktop-gap-2">
              <Settings className="desktop-icon-md" />
              설정
            </h1>
            <p className="desktop-page-subtitle mt-1">사용자 환경설정</p>
          </div>
        </div>

        {/* 자동 검증 스케줄 */}
        <Card className="desktop-card">
          <CardHeader className="desktop-card-header">
            <CardTitle className="desktop-card-title flex items-center desktop-gap-2">
              <Clock className="desktop-icon-sm" />
              자동 검증 스케줄
            </CardTitle>
            <CardDescription>
              모니터링 중인 학명을 자동으로 재검증하는 설정을 관리합니다
            </CardDescription>
          </CardHeader>
          <CardContent className="desktop-card-content">
            <Button
              onClick={() => setShowScheduleSettings(true)}
              className="w-full"
              variant="outline"
            >
              <Clock className="w-4 h-4 mr-2" />
              자동 검증 설정 열기
            </Button>
          </CardContent>
        </Card>

        {/* 국명 DB 선택 */}
        <Card className="desktop-card">
          <CardHeader className="desktop-card-header">
            <CardTitle className="desktop-card-title flex items-center desktop-gap-2">
              <Database className="desktop-icon-sm" />
              국명 DB
            </CardTitle>
            <CardDescription>
              국명 검색에 사용할 데이터베이스를 선택하세요
            </CardDescription>
          </CardHeader>
          <CardContent className="desktop-card-content space-y-4">
            <RadioGroup
              value={koreanNameDataSource}
              onValueChange={(value) => setKoreanNameDataSource(value as KoreanNameDataSource)}
            >
              {(Object.keys(DATA_SOURCE_INFO) as KoreanNameDataSource[]).map((source) => {
                const info = DATA_SOURCE_INFO[source];
                return (
                  <div key={source} className="flex items-start space-x-3 space-y-0">
                    <RadioGroupItem value={source} id={source} />
                    <div className="flex-1">
                      <Label htmlFor={source} className="font-medium cursor-pointer">
                        {info.fullName} ({info.name})
                      </Label>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {info.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </RadioGroup>

            <div className="pt-2 border-t">
              <p className="text-xs text-gray-500">
                현재 선택: <span className="font-semibold">{DATA_SOURCE_INFO[koreanNameDataSource].fullName}</span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 테마 설정 */}
        <Card className="desktop-card">
            <CardHeader className="desktop-card-header">
            <CardTitle className="desktop-card-title flex items-center desktop-gap-2">
              <Sun className="desktop-icon-sm" />
              테마 설정
            </CardTitle>
            <CardDescription>
              화면 테마를 선택하세요
            </CardDescription>
          </CardHeader>
          <CardContent className="desktop-card-content space-y-4">

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="desktop-label">테마 설정</Label>
                <div className="desktop-small-text">
                  현재 테마: {theme === 'auto' ? `자동 (${actualTheme})` : theme === 'light' ? '라이트' : '다크'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {[
                  { value: 'light' as const, icon: '☀️', label: '라이트' },
                  { value: 'dark' as const, icon: '🌙', label: '다크' },
                  { value: 'auto' as const, icon: '🌓', label: '자동' }
                ].map((item) => (
                  <Button
                    key={item.value}
                    variant={theme === item.value ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setTheme(item.value)}
                    className="desktop-button-sm"
                    title={item.label}
                  >
                    {item.icon}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 시스템 트레이 설정 */}
        <Card className="desktop-card">
          <CardHeader className="desktop-card-header">
            <CardTitle className="desktop-card-title flex items-center desktop-gap-2">
              <Minimize2 className="desktop-icon-sm" />
              시스템 트레이
            </CardTitle>
            <CardDescription>
              프로그램 최소화 및 알림 설정을 관리합니다
            </CardDescription>
          </CardHeader>
          <CardContent className="desktop-card-content space-y-6">
            {/* 트레이로 최소화 */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="flex items-center gap-2">
                  <Minimize2 className="w-4 h-4 text-gray-500" />
                  트레이로 최소화
                </Label>
                <div className="text-sm text-gray-600">
                  창을 닫을 때 시스템 트레이로 최소화합니다
                </div>
              </div>
              <Switch
                checked={minimizeToTray}
                onCheckedChange={(checked) => handleTraySettingChange('minimizeToTray', checked)}
              />
            </div>

            {/* 알림 표시 */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-gray-500" />
                  변경사항 알림
                </Label>
                <div className="text-sm text-gray-600">
                  학명 변경사항이 감지되면 알림을 표시합니다
                </div>
              </div>
              <Switch
                checked={showNotifications}
                onCheckedChange={(checked) => handleTraySettingChange('showNotifications', checked)}
              />
            </div>

            {/* 알림음 */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-gray-500" />
                  알림음
                </Label>
                <div className="text-sm text-gray-600">
                  알림 시 소리를 재생합니다
                </div>
              </div>
              <Switch
                checked={notificationSound}
                onCheckedChange={(checked) => handleTraySettingChange('notificationSound', checked)}
                disabled={!showNotifications}
              />
            </div>

            {/* 시작 프로그램 등록 */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="flex items-center gap-2">
                  <Power className="w-4 h-4 text-gray-500" />
                  Windows 시작 시 실행
                </Label>
                <div className="text-sm text-gray-600">
                  컴퓨터를 켤 때 자동으로 실행합니다
                </div>
              </div>
              <Switch
                checked={startWithSystem}
                onCheckedChange={(checked) => handleTraySettingChange('startWithSystem', checked)}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 스케줄 설정 모달 */}
      {showScheduleSettings && (
        <ScheduleSettings onClose={() => setShowScheduleSettings(false)} />
      )}
    </div>
  );
}