'use client';

import { useState, useEffect } from 'react';
import { MonitoringItem, MonitoringStats, MonitoringFilter, DatabaseType } from '@/app/types/monitoring';
import { MonitoringStorage } from '@/app/lib/monitoring-storage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Filter, Trash2, Eye, EyeOff, Edit, AlertTriangle, HelpCircle } from 'lucide-react';
import { TaskScheduler } from '@/app/lib/task-scheduler';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import EditMonitoringDialog from './EditMonitoringDialog';
import { checkAndAutoRevalidate, recheckAllItems } from '@/app/hooks/useAutoRevalidate';
import { ChangeHighlightList } from './ChangeHighlight';

export default function MonitoringDashboard() {
  const [items, setItems] = useState<MonitoringItem[]>([]);
  const [stats, setStats] = useState<MonitoringStats | null>(null);
  const [filter, setFilter] = useState<MonitoringFilter>({});
  const [isLoading, setIsLoading] = useState(false);
  const [recheckingAll, setRecheckingAll] = useState(false);
  const [recheckProgress, setRecheckProgress] = useState<{current: number, total: number} | null>(null);
  const [taskSchedulerEnabled, setTaskSchedulerEnabled] = useState(false);
  const [isAutoCheckMode, setIsAutoCheckMode] = useState(false);
  const [editingItem, setEditingItem] = useState<MonitoringItem | null>(null);
  const [scheduledTime, setScheduledTime] = useState<string>('09:00');

  // 초기 데이터 로드 및 필터 변경 시 재로드
  useEffect(() => {
    loadItems();
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter.database, filter.hasChanges, filter.isActive, filter.searchQuery]);

  // localStorage에서 설정된 시간 로드
  useEffect(() => {
    const savedTime = localStorage.getItem('autoCheckTime');
    if (savedTime) {
      setScheduledTime(savedTime);
    }
  }, []);

  // 앱 시작 시 자동 체크 모드 확인 및 작업 스케줄러 상태 확인
  useEffect(() => {
    const init = async () => {
      // 자동 체크 모드 확인
      const autoCheckMode = TaskScheduler.isAutoCheckMode();
      setIsAutoCheckMode(autoCheckMode);

      // 자동 재검증 실행
      try {
        const result = await checkAndAutoRevalidate(autoCheckMode);

        // 변경사항이 있으면 데이터 새로고침
        if (result.changed > 0) {
          await loadItems();
          await loadStats();
        }
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error('Auto-revalidate initialization failed:', message);
      }

      // 작업 스케줄러 상태 확인
      const taskExists = await TaskScheduler.checkTaskExists();
      setTaskSchedulerEnabled(taskExists);
    };

    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadItems = async () => {
    setIsLoading(true);
    try {
      const result = await MonitoringStorage.getFiltered(filter);
      setItems(result.items);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error('Failed to load monitoring items:', message);
    } finally {
      setIsLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const data = await MonitoringStorage.getStats();
      setStats(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error('Failed to load stats:', message);
    }
  };

  const handleRecheckAll = async () => {
    setRecheckingAll(true);
    const activeItems = items.filter((item) => item.isActive);

    if (activeItems.length === 0) {
      setRecheckingAll(false);
      return;
    }

    setRecheckProgress({ current: 0, total: activeItems.length });

    try {
      // Hook을 사용하여 재검증 실행 (진행률 콜백 전달)
      const result = await recheckAllItems(activeItems, (current, total) => {
        setRecheckProgress({ current, total });
      });

      // 결과 메시지 표시
      if (result.updated > 0) {
        alert(`재검증 완료:\n- 변경 감지: ${result.updated}개\n- 오류: ${result.errors}개`);
      } else if (result.errors > 0) {
        alert(`재검증 완료:\n- 변경사항 없음\n- 오류: ${result.errors}개`);
      } else {
        alert('재검증 완료: 변경사항 없음');
      }

      // 데이터 새로고침
      await loadItems();
      await loadStats();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';
      console.error('Recheck all failed:', message);
      alert('재검증 중 오류 발생: ' + message);
    } finally {
      setRecheckingAll(false);
      setRecheckProgress(null);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm('이 모니터링 항목을 삭제하시겠습니까?')) return;

    try {
      await MonitoringStorage.delete(id);
      await loadItems();
      await loadStats();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';
      console.error('Failed to delete item:', message);
      alert('삭제 실패: ' + message);
    }
  };

  const handleToggleActive = async (item: MonitoringItem) => {
    try {
      await MonitoringStorage.update(item.id, { isActive: !item.isActive });
      await loadItems();
      await loadStats();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error('Failed to toggle active:', message);
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'valid': return 'bg-green-100 text-green-800';
      case 'invalid': return 'bg-red-100 text-red-800';
      case 'synonym': return 'bg-yellow-100 text-yellow-800';
      case 'pending': return 'bg-blue-100 text-blue-800';
      case 'unaccepted': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const handleTaskSchedulerToggle = async (enabled: boolean) => {
    try {
      if (enabled) {
        // 가장 짧은 간격 찾기 (daily < weekly < monthly)
        const intervals = items
          .filter(item => item.isActive)
          .map(item => item.checkInterval);

        let interval: 'daily' | 'weekly' | 'monthly' = 'weekly';
        if (intervals.includes('daily')) {
          interval = 'daily';
        } else if (intervals.includes('weekly')) {
          interval = 'weekly';
        } else if (intervals.includes('monthly')) {
          interval = 'monthly';
        }

        const result = await TaskScheduler.setupTask(interval, scheduledTime);
        console.log(result);
        setTaskSchedulerEnabled(true);
        localStorage.setItem('autoCheckTime', scheduledTime);
        alert(`자동 재검증이 활성화되었습니다.\n\n간격: ${interval}\n실행 시간: 매일 ${scheduledTime}`);
      } else {
        const result = await TaskScheduler.removeTask();
        console.log(result);
        setTaskSchedulerEnabled(false);
        alert('자동 재검증이 비활성화되었습니다.');
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';
      console.error('Failed to toggle task scheduler:', message);
      alert('작업 스케줄러 설정 실패: ' + message);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* 헤더 및 통계 */}
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <h1 className="desktop-page-header">모니터링 & 검증 이력</h1>
            <div className="group relative">
              <HelpCircle className="h-4 w-4 text-gray-400 cursor-help" />
              <div className="absolute left-0 top-6 invisible group-hover:visible bg-gray-800 text-white text-xs rounded px-3 py-2 w-64 z-10">
                최대 10종까지 등록 가능합니다.
                <br />
                등록 순서에 따라 검증 주기가 제한됩니다.
                <br />
                (1번째=매일, 2번째=2일마다, 3번째=3일마다...)
              </div>
            </div>
          </div>
          {stats && (
            <div className="flex gap-4 desktop-small-text text-gray-600">
              <span>활성: {stats.activeItems}개</span>
              <span className={stats.itemsWithChanges > 0 ? "text-orange-600 font-semibold" : ""}>
                변경 감지: {stats.itemsWithChanges}개
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          {/* 간단한 카운터 */}
          {stats && (
            <div className="text-sm text-gray-600 dark:text-gray-400 font-medium">
              {stats.activeItems} / 10종
            </div>
          )}

          <Button
            onClick={handleRecheckAll}
            disabled={recheckingAll || items.length === 0}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${recheckingAll ? 'animate-spin' : ''}`} />
            {recheckingAll ? '재검증 중...' : '모두 재검증'}
          </Button>

          {recheckProgress && (
            <div className="flex items-center gap-3 text-sm">
              <div
                role="progressbar"
                aria-valuenow={recheckProgress.current}
                aria-valuemin={0}
                aria-valuemax={recheckProgress.total}
                aria-label="재검증 진행률"
                className="w-48 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"
              >
                <div
                  className="h-full bg-blue-500 dark:bg-blue-400 transition-all duration-300"
                  style={{ width: `${(recheckProgress.current / recheckProgress.total) * 100}%` }}
                />
              </div>
              <span className="text-gray-600 dark:text-gray-300 min-w-[60px]" aria-live="polite">
                {recheckProgress.current} / {recheckProgress.total}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 자동 재검증 설정 */}
      {!isAutoCheckMode && (
        <div className="space-y-3">
          <div className="flex items-center gap-4 p-4 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-lg">
            <div className="flex items-center gap-2 flex-1">
              <Switch
                id="task-scheduler"
                checked={taskSchedulerEnabled}
                onCheckedChange={handleTaskSchedulerToggle}
                aria-label="자동 재검증 활성화"
              />
              <Label htmlFor="task-scheduler" className="cursor-pointer dark:text-gray-200">
                자동 재검증 (Windows 작업 스케줄러)
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={scheduledTime}
                onValueChange={setScheduledTime}
                disabled={taskSchedulerEnabled}
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="06:00">오전 6시</SelectItem>
                  <SelectItem value="07:00">오전 7시</SelectItem>
                  <SelectItem value="08:00">오전 8시</SelectItem>
                  <SelectItem value="09:00">오전 9시</SelectItem>
                  <SelectItem value="10:00">오전 10시</SelectItem>
                  <SelectItem value="11:00">오전 11시</SelectItem>
                  <SelectItem value="12:00">오후 12시</SelectItem>
                  <SelectItem value="13:00">오후 1시</SelectItem>
                  <SelectItem value="14:00">오후 2시</SelectItem>
                  <SelectItem value="15:00">오후 3시</SelectItem>
                  <SelectItem value="16:00">오후 4시</SelectItem>
                  <SelectItem value="17:00">오후 5시</SelectItem>
                  <SelectItem value="18:00">오후 6시</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-sm text-gray-600 dark:text-gray-300">
                {taskSchedulerEnabled ? '활성화됨' : '비활성화됨'}
              </span>
            </div>
          </div>

          {taskSchedulerEnabled && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 rounded-lg text-sm"
            >
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
              <div className="text-amber-800 dark:text-amber-200">
                <p className="font-semibold mb-1">자동 재검증 안내</p>
                <p>설정된 시간에 앱이 자동으로 실행되어 재검증을 수행합니다. 변경 사항이 없으면 앱이 자동으로 종료됩니다.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 필터 */}
      <div className="flex gap-3 items-center bg-gray-50 p-4 rounded-lg">
        <Filter className="h-5 w-5 text-gray-400" />

        <Input
          placeholder="학명 검색..."
          value={filter.searchQuery || ''}
          onChange={(e) => setFilter({ ...filter, searchQuery: e.target.value })}
          className="max-w-xs"
        />

        <Select
          value={filter.database || 'all'}
          onValueChange={(value) =>
            setFilter({ ...filter, database: value === 'all' ? undefined : value as DatabaseType })
          }
        >
          <SelectTrigger className="w-32">
            <SelectValue placeholder="데이터베이스" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체</SelectItem>
            <SelectItem value="worms">WoRMS</SelectItem>
            <SelectItem value="col">CoL</SelectItem>
            <SelectItem value="lpsn">LPSN</SelectItem>
            <SelectItem value="nibr">NIBR</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={
            filter.hasChanges === true ? 'changed' :
            filter.hasChanges === false ? 'unchanged' : 'all'
          }
          onValueChange={(value) =>
            setFilter({
              ...filter,
              hasChanges: value === 'all' ? undefined : value === 'changed',
            })
          }
        >
          <SelectTrigger className="w-32">
            <SelectValue placeholder="변경 여부" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체</SelectItem>
            <SelectItem value="changed">변경됨</SelectItem>
            <SelectItem value="unchanged">변경 없음</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 모니터링 항목 목록 - 테이블 형식 */}
      {isLoading ? (
        <div className="text-center py-12 text-gray-500">로딩 중...</div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <p className="text-gray-500 mb-2">모니터링 중인 학명이 없습니다</p>
          <p className="text-sm text-gray-400">
            검증 결과 페이지에서 &quot;모니터링 추가&quot; 버튼을 눌러 학명을 추가하세요
          </p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          {/* 테이블 헤더 */}
          <div className="bg-gray-100 border-b">
            <div className="grid grid-cols-12 gap-4 px-4 py-3 font-semibold text-sm text-gray-700">
              <div className="col-span-1 text-center" title="자동 재검증 추적 ON/OFF">추적</div>
              <div className="col-span-3">학명</div>
              <div className="col-span-1 text-center" title="검증 데이터베이스">DB</div>
              <div className="col-span-1 text-center" title="현재 검증 상태">상태</div>
              <div className="col-span-2" title="Accepted name (이명인 경우)">현재 학명</div>
              <div className="col-span-1 text-center" title="자동 재검증 주기">검증 주기</div>
              <div className="col-span-2 text-center" title="다음 자동 검증 예정일">다음 검증</div>
              <div className="col-span-1 text-center">작업</div>
            </div>
          </div>

          {/* 테이블 바디 */}
          <div className="divide-y">
            {items.map((item) => (
              <div
                key={item.id}
                className={`transition-all ${
                  item.hasChanges
                    ? 'bg-orange-50 border-l-4 border-l-orange-500'
                    : 'bg-white'
                } ${!item.isActive ? 'opacity-50' : ''}`}
              >
                <div className="grid grid-cols-12 gap-4 px-4 py-3 items-center text-sm">
                  {/* 활성 상태 */}
                  <div className="col-span-1 flex justify-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggleActive(item)}
                      title={item.isActive ? '모니터링 일시중지' : '모니터링 재개'}
                      className="p-1 h-8 w-8"
                    >
                      {item.isActive ? (
                        <Eye className="h-4 w-4 text-green-600" />
                      ) : (
                        <EyeOff className="h-4 w-4 text-gray-400" />
                      )}
                    </Button>
                  </div>

                  {/* 학명 */}
                  <div className="col-span-3">
                    <div className="font-semibold italic">{item.scientificName}</div>
                    {item.hasChanges && (
                      <Badge className="bg-orange-500 text-white text-xs mt-1">
                        변경 감지
                      </Badge>
                    )}
                  </div>

                  {/* 데이터베이스 */}
                  <div className="col-span-1 text-center">
                    <Badge variant="outline" className="text-xs">
                      {item.database.toUpperCase()}
                    </Badge>
                  </div>

                  {/* 상태 */}
                  <div className="col-span-1 flex justify-center">
                    <Badge className={getStatusBadgeColor(item.currentStatus)}>
                      {item.currentStatus === 'pending' && '검증 대기'}
                      {item.currentStatus === 'valid' && 'Valid'}
                      {item.currentStatus === 'invalid' && 'Invalid'}
                      {item.currentStatus === 'synonym' && 'Synonym'}
                      {item.currentStatus === 'unaccepted' && 'Unaccepted'}
                    </Badge>
                  </div>

                  {/* 현재 학명 */}
                  <div className="col-span-2 italic text-gray-600 truncate">
                    {item.currentAcceptedName || '-'}
                  </div>

                  {/* 검증 주기 */}
                  <div className="col-span-1 text-center text-gray-600">
                    {item.checkInterval}
                  </div>

                  {/* 다음 검증 */}
                  <div className="col-span-2 text-center text-gray-600 text-xs">
                    {item.nextCheckAt && item.checkInterval !== 'manual'
                      ? new Date(item.nextCheckAt).toLocaleDateString('ko-KR')
                      : '-'}
                  </div>

                  {/* 작업 버튼 */}
                  <div className="col-span-1 flex justify-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingItem(item)}
                      className="text-blue-600 hover:text-blue-700 p-1 h-8 w-8"
                      title="수정"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteItem(item.id)}
                      className="text-red-600 hover:text-red-700 p-1 h-8 w-8"
                      title="삭제"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* 확장 정보: 변경 기록, 메모, 태그 */}
                {(item.changes.length > 0 || item.note || item.tags.length > 0) && (
                  <div className="px-4 pb-3 space-y-3 bg-gray-50 dark:bg-gray-800">
                    {/* 변경 기록 - 강조 표시 */}
                    {item.changes.length > 0 && (
                      <ChangeHighlightList changes={item.changes} maxItems={3} />
                    )}

                    {/* 메모 */}
                    {item.note && (
                      <div className="text-xs text-gray-600">
                        <span className="font-semibold text-gray-700">메모:</span> {item.note}
                      </div>
                    )}

                    {/* 태그 */}
                    {item.tags.length > 0 && (
                      <div className="flex gap-1">
                        {item.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 수정 대화상자 */}
      {editingItem && (
        <EditMonitoringDialog
          item={editingItem}
          open={true}
          onOpenChange={(open) => {
            if (!open) setEditingItem(null);
          }}
          onUpdate={() => {
            loadItems();
            loadStats();
          }}
        />
      )}
    </div>
  );
}