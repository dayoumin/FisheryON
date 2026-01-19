/**
 * 데스크탑 앱 전용 검증 이력 페이지
 *
 * ⚠️ 주의: 이 컴포넌트는 데스크탑 앱(Electron/Tauri)에서만 사용됩니다.
 * 검증 히스토리와 모니터링을 통합 관리합니다.
 */
'use client';

import { useState, useEffect, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
// Tabs 컴포넌트 제거 (더 이상 사용하지 않음)
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Clock,
  CheckCircle,
  XCircle,
  TrendingUp,
  Calendar,
  History as HistoryIcon,
  Bell,
  AlertCircle,
  RefreshCw,
  Settings,
  ChevronRight,
  Database,
  Monitor
} from "lucide-react";
import { DesktopHistory } from '@/app/lib/desktop-history';
import { AutoMonitor } from '@/app/lib/auto-monitor';
import Pagination from './Pagination';

interface DesktopDashboardProps {
  onNavigateToValidator: () => void;
  onNavigateToSettings?: () => void;
}

export default function DesktopDashboard({
  onNavigateToValidator,
  onNavigateToSettings
}: DesktopDashboardProps) {
  const [stats, setStats] = useState({
    totalValidations: 0,
    validCount: 0,
    invalidCount: 0,
    todayCount: 0,
    weekCount: 0,
    monitoringCount: 0,
    lastValidation: null as number | null,
  });

  const [recentHistory, setRecentHistory] = useState<Array<{
    scientificName: string;
    database: string;
    isValid: boolean;
    timestamp: number;
  }>>([]);

  const [frequentNames, setFrequentNames] = useState<Array<{
    scientificName: string;
    count: number;
    database: string;
  }>>([]);

  // 페이지네이션을 위한 state
  const [historyPage, setHistoryPage] = useState(1);
  const [monitoringPage, setMonitoringPage] = useState(1);
  const [showFrequent, setShowFrequent] = useState(false);
  const itemsPerPage = 10;

  const [monitoringData, setMonitoringData] = useState<{
    names: string[];
    changes: Array<{
      scientificName: string;
      field: string;
      oldValue: string | boolean | number | null;
      newValue: string | boolean | number | null;
      timestamp: number;
      database: string;
    }>;
    lastCheck: number;
  }>({
    names: [],
    changes: [],
    lastCheck: 0
  });

  // 데이터 로드
  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = () => {
    // 히스토리 데이터
    const history = DesktopHistory.getHistory();
    const statsData = DesktopHistory.getStats();

    // 모니터링 데이터
    const monitorConfig = AutoMonitor.getConfig();
    const monitorChanges = AutoMonitor.getChanges();

    setStats({
      ...statsData,
      monitoringCount: monitorConfig.names.length
    });

    // 최근 히스토리 - sessionId가 없는 것들만 필터링 (개별 검증만)
    const directInputHistory = history.filter(h =>
      !h.sessionId
    );

    setRecentHistory(directInputHistory.map(h => ({
      scientificName: h.scientificName,
      database: h.database,
      isValid: h.result.isValid,
      timestamp: h.timestamp,
    })));

    // 자주 사용하는 학명
    const frequent = DesktopHistory.getFrequentNames(10);
    setFrequentNames(frequent);

    // 모니터링 데이터
    setMonitoringData({
      names: monitorConfig.names,
      changes: monitorChanges,
      lastCheck: monitorConfig.lastCheck
    });
  };

  const formatTimeAgo = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '방금 전';
    if (minutes < 60) return `${minutes}분 전`;
    if (hours < 24) return `${hours}시간 전`;
    if (days < 30) return `${days}일 전`;
    return new Date(timestamp).toLocaleDateString('ko-KR');
  };

  const getDatabaseInfo = useMemo(() => {
    const databases: Record<string, { emoji: string; color: string }> = {
      worms: { emoji: '🌊', color: 'text-blue-500' },
      lpsn: { emoji: '🦠', color: 'text-purple-500' },
      col: { emoji: '🌍', color: 'text-green-500' }
    };
    return (db: string) => databases[db.toLowerCase()] || { emoji: '📊', color: 'text-gray-500' };
  }, []);

  const handleRetryValidation = (scientificName: string, database: string) => {
    // 학명을 검증 페이지로 전달
    localStorage.setItem('pendingValidation', JSON.stringify({
      scientificName,
      database,
      timestamp: Date.now()
    }));
    onNavigateToValidator();
  };

  // Cleanup effect for localStorage
  useEffect(() => {
    return () => {
      // 컴포넌트 언마운트 시 임시 데이터 정리
      const pending = localStorage.getItem('pendingValidation');
      if (pending) {
        try {
          const data = JSON.parse(pending);
          // 30초 이상 된 데이터는 정리
          if (Date.now() - (data.timestamp || 0) > 30000) {
            localStorage.removeItem('pendingValidation');
          }
        } catch {
          localStorage.removeItem('pendingValidation');
        }
      }
    };
  }, []);

  // 페이지네이션된 히스토리 항목 메모이제이션
  const paginatedHistory = useMemo(() => {
    const startIndex = (historyPage - 1) * itemsPerPage;
    const endIndex = historyPage * itemsPerPage;
    return recentHistory.slice(startIndex, endIndex);
  }, [recentHistory, historyPage, itemsPerPage]);

  // 페이지네이션된 모니터링 항목 메모이제이션
  const paginatedMonitoring = useMemo(() => {
    const startIndex = (monitoringPage - 1) * itemsPerPage;
    const endIndex = monitoringPage * itemsPerPage;
    return monitoringData.names.slice(startIndex, endIndex);
  }, [monitoringData.names, monitoringPage, itemsPerPage]);

  return (
    <div className="p-6 h-full overflow-y-auto bg-gray-50 dark:bg-gray-900">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* 헤더 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="desktop-page-header text-gray-900 dark:text-gray-100">검증 이력</h1>
            <p className="desktop-small-text text-gray-600 dark:text-gray-400 mt-1">
              개인 검증 기록과 모니터링 상태를 확인합니다
            </p>
          </div>
          <Button onClick={loadDashboardData} variant="outline" size="sm">
            <RefreshCw className="w-4 h-4 mr-2" />
            새로고침
          </Button>
        </div>

        {/* 통계 카드 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="dark:bg-gray-800 dark:border-gray-700">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="desktop-small-text font-medium">오늘</CardTitle>
              <Calendar className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="desktop-section-header font-bold">{stats.todayCount}</div>
              <p className="desktop-caption text-muted-foreground">
                {stats.lastValidation ? formatTimeAgo(stats.lastValidation) : '기록 없음'}
              </p>
            </CardContent>
          </Card>

          <Card className="dark:bg-gray-800 dark:border-gray-700">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="desktop-small-text font-medium">이번주</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="desktop-section-header font-bold">{stats.weekCount}</div>
              <p className="desktop-caption text-muted-foreground">
                지난주 대비 +{Math.max(0, stats.weekCount - 10)}
              </p>
            </CardContent>
          </Card>

          <Card className="dark:bg-gray-800 dark:border-gray-700">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="desktop-small-text font-medium">전체</CardTitle>
              <Database className="h-4 w-4 text-purple-500" />
            </CardHeader>
            <CardContent>
              <div className="desktop-section-header font-bold">{stats.totalValidations}</div>
              <p className="desktop-caption text-muted-foreground">
                {stats.validCount > 0 ?
                  `${((stats.validCount / stats.totalValidations) * 100).toFixed(0)}% 성공률` :
                  '0% 성공률'
                }
              </p>
            </CardContent>
          </Card>

          <Card className="dark:bg-gray-800 dark:border-gray-700">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="desktop-small-text font-medium">모니터링</CardTitle>
              <Bell className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="desktop-section-header font-bold">{stats.monitoringCount}</div>
              <p className="desktop-caption text-muted-foreground">
                {monitoringData.changes.length > 0 ?
                  `${monitoringData.changes.length}개 변경` :
                  '변경 없음'
                }
              </p>
            </CardContent>
          </Card>
        </div>

        {/* 최근 검증과 모니터링 동시 표시 */}
        <div className="grid grid-cols-2 gap-6">
          {/* 왼쪽: 최근 검증 히스토리 */}
          <div>
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        <Clock className="w-5 h-5" />
                        최근 검증 히스토리
                      </CardTitle>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowFrequent(!showFrequent)}
                      >
                        자주 사용 {showFrequent ? '숨기기' : '보기'}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {/* 자주 사용 학명 토글 */}
                    {showFrequent && frequentNames.length > 0 && (
                      <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                        <p className="text-sm font-medium mb-2">자주 사용하는 학명 (최근 30일)</p>
                        <div className="space-y-1">
                          {frequentNames.slice(0, 5).map((item, index) => {
                            const dbInfo = getDatabaseInfo(item.database);
                            return (
                              <div
                                key={index}
                                className="flex items-center justify-between p-2 rounded hover:bg-blue-100 dark:hover:bg-blue-800/30 cursor-pointer"
                                onClick={() => handleRetryValidation(item.scientificName, item.database)}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-gray-400">#{index + 1}</span>
                                  <span className="text-sm font-mono">{item.scientificName}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline" className="text-xs">{item.count}회</Badge>
                                  <span className={dbInfo.color}>{dbInfo.emoji}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {recentHistory.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        <HistoryIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                        <p>아직 검증 기록이 없습니다</p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-3"
                          onClick={onNavigateToValidator}
                        >
                          검증 시작하기
                        </Button>
                      </div>
                    ) : (
                      <>
                        <ScrollArea className="h-[400px] pr-4">
                          <div className="space-y-2">
                            {paginatedHistory.map((item, index) => {
                            const dbInfo = getDatabaseInfo(item.database);
                            return (
                              <div
                                key={index}
                                className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                              >
                                <div className="flex items-start gap-3">
                                  <div className={`mt-1 ${dbInfo.color}`}>
                                    {dbInfo.emoji}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-sm font-medium">
                                        {item.scientificName}
                                      </span>
                                      {item.isValid ? (
                                        <CheckCircle className="w-4 h-4 text-green-500" />
                                      ) : (
                                        <XCircle className="w-4 h-4 text-red-500" />
                                      )}
                                    </div>
                                    <div className="text-xs text-gray-500 mt-1">
                                      {item.database.toUpperCase()} · {formatTimeAgo(item.timestamp)}
                                    </div>
                                  </div>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRetryValidation(item.scientificName, item.database)}
                                >
                                  재검증
                                </Button>
                              </div>
                            );
                            })}
                          </div>
                        </ScrollArea>
                        <Pagination
                          currentPage={historyPage}
                          totalItems={recentHistory.length}
                          itemsPerPage={itemsPerPage}
                          onPageChange={setHistoryPage}
                        />
                      </>
                    )}
                  </CardContent>
                </Card>
          </div>

          {/* 오른쪽: 모니터링 */}
          <div className="space-y-6">
              {/* 변경 감지 알림 */}
              {monitoringData.changes.length > 0 && (
                <Alert className="border-orange-200 bg-orange-50 dark:bg-orange-900/20">
                  <AlertCircle className="h-4 w-4 text-orange-600" />
                  <AlertDescription>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">
                        {monitoringData.changes.length}개 학명에서 변경사항이 감지되었습니다
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          AutoMonitor.clearChanges();
                          loadDashboardData();
                        }}
                      >
                        확인
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {/* 모니터링 중인 학명 목록 */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Monitor className="w-5 h-5" />
                        모니터링 중인 학명
                      </CardTitle>
                      <CardDescription>
                        {monitoringData.lastCheck > 0 &&
                          `마지막 확인: ${new Date(monitoringData.lastCheck).toLocaleString('ko-KR')}`
                        }
                      </CardDescription>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (onNavigateToSettings) {
                          onNavigateToSettings();
                        }
                      }}
                    >
                      <Settings className="w-4 h-4 mr-2" />
                      설정에서 관리
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {monitoringData.names.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      <Bell className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p className="mb-3">모니터링 중인 학명이 없습니다</p>
                      <p className="text-sm text-gray-400 mb-4">
                        중요한 학명의 변경사항을 자동으로 추적하세요
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (onNavigateToSettings) {
                            onNavigateToSettings();
                          }
                        }}
                      >
                        모니터링 설정하기
                      </Button>
                    </div>
                  ) : (
                    <>
                      <ScrollArea className="h-[300px] pr-4">
                        <div className="space-y-2">
                          {paginatedMonitoring.map((name, index) => {
                            const hasChange = monitoringData.changes.some(c => c.scientificName === name);
                            const globalIndex = (monitoringPage - 1) * itemsPerPage + index;
                            return (
                              <div
                                key={globalIndex}
                                className={`flex items-center justify-between p-3 rounded-lg border ${
                                  hasChange
                                    ? 'border-orange-300 bg-orange-50 dark:bg-orange-900/20'
                                    : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <span className="font-mono text-sm font-medium">
                                    {name}
                                  </span>
                                  {hasChange && (
                                    <Badge variant="destructive" className="text-xs">
                                      변경 감지
                                    </Badge>
                                  )}
                                </div>
                                <ChevronRight className="w-4 h-4 text-gray-400" />
                              </div>
                            );
                          })}
                        </div>
                      </ScrollArea>
                      <Pagination
                        currentPage={monitoringPage}
                        totalItems={monitoringData.names.length}
                        itemsPerPage={itemsPerPage}
                        onPageChange={setMonitoringPage}
                      />
                    </>
                  )}
                </CardContent>
              </Card>

              {/* 최근 변경사항 */}
              {monitoringData.changes.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 text-orange-500" />
                      최근 변경사항
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {monitoringData.changes.map((change, index) => (
                        <div key={index} className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="font-mono text-sm font-medium mb-2">
                                {change.scientificName}
                              </div>
                              <div className="text-sm text-gray-600">
                                <span className="font-medium">{change.field}</span>:
                                <span className="text-red-500 line-through ml-2">
                                  {String(change.oldValue)}
                                </span>
                                <span className="mx-2">→</span>
                                <span className="text-green-600 font-medium">
                                  {String(change.newValue)}
                                </span>
                              </div>
                              <div className="text-xs text-gray-500 mt-1">
                                {change.database.toUpperCase()} · {formatTimeAgo(change.timestamp)}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
  );
}