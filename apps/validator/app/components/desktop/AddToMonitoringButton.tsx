'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Bell, Plus, X } from 'lucide-react';
import { ValidationResult } from '@/app/lib/types';
import { MonitoringStorage } from '@/app/lib/monitoring-storage';
import { AddMonitoringRequest, CheckInterval, DatabaseType, ValidationStatus } from '@/app/types/monitoring';
import { useTagManager } from '@/app/hooks/useTagManager';
import { useToast } from '@/app/hooks/useToast';
import { ToastContainer } from '@/app/components/ui/toast';
import { canAddMonitoringItem, validateIntervalAgainstMinimum } from '@/app/lib/monitoring-limits';

interface AddToMonitoringButtonProps {
  scientificName: string;
  database?: DatabaseType; // Optional: 사용자가 선택 가능
  validationResult: ValidationResult;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function AddToMonitoringButton({
  scientificName,
  database,
  validationResult,
  variant = 'default',
  size = 'default',
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: AddToMonitoringButtonProps) {
  const [internalOpen, setInternalOpen] = useState<boolean>(false);

  // 제어된 상태(controlled) 또는 내부 상태(uncontrolled) 사용
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange !== undefined ? controlledOnOpenChange : setInternalOpen;

  // DB 선택 상태 (기본값: props에서 전달된 database 또는 'worms')
  const [selectedDatabase, setSelectedDatabase] = useState<DatabaseType>(database || 'worms');
  const [checkInterval, setCheckInterval] = useState<CheckInterval>('weekly');
  const [note, setNote] = useState<string>('');
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [limitPolicy, setLimitPolicy] = useState<{ canAdd: boolean; message: string; requiredIntervalDays?: number; currentCount: number; maxCount: number } | null>(null);

  // 커스텀 훅 사용
  const { tags, tagInput, setTagInput, handleAddTag, handleRemoveTag, resetTags } = useTagManager();
  const toast = useToast();

  // 제한 정책 확인
  const checkLimit = async () => {
    try {
      const items = await MonitoringStorage.loadAll();
      const policy = canAddMonitoringItem(items);
      setLimitPolicy({
        canAdd: policy.canAdd,
        message: policy.message,
        requiredIntervalDays: policy.requiredIntervalDays || undefined,
        currentCount: policy.currentCount,
        maxCount: policy.maxCount,
      });
    } catch (error) {
      console.error('Failed to check limit:', error);
    }
  };

  // 컴포넌트 마운트 시 제한 확인 (버튼 비활성화 판단용)
  useEffect(() => {
    checkLimit();
  }, []);

  // 다이얼로그 열릴 때 제한 확인 및 DB 선택 초기화
  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen) {
      checkLimit();
      // DB 선택 초기화 (props에서 전달된 값 또는 기본값)
      setSelectedDatabase(database || 'worms');
    }
    setOpen(newOpen);
  };

  const getValidationStatus = (): ValidationStatus => {
    if (validationResult.isValid) {
      if (validationResult.acceptedName && validationResult.acceptedName !== validationResult.scientificName) {
        return 'synonym';
      }
      return 'valid';
    }
    return 'invalid';
  };

  const handleAdd = async () => {
    setIsAdding(true);
    try {
      // 최소 권장 주기 검증
      if (limitPolicy?.requiredIntervalDays) {
        const validation = validateIntervalAgainstMinimum(
          checkInterval,
          undefined, // customIntervalDays는 현재 UI에서 지원하지 않음
          limitPolicy.requiredIntervalDays
        );

        if (!validation.allowed) {
          toast.error(validation.message || '검증 주기가 최소 권장 주기보다 짧습니다.');
          setIsAdding(false);
          return;
        }
      }

      const request: AddMonitoringRequest = {
        scientificName,
        database: selectedDatabase, // 사용자가 선택한 DB 사용
        checkInterval,
        note: note.trim() !== '' ? note.trim() : undefined,
        tags,
        // DB가 변경되었으면 초기 상태 비우기 (첫 자동 재검증에서 설정됨)
        initialValidationResult: database === selectedDatabase ? {
          status: getValidationStatus(),
          acceptedName: validationResult.acceptedName,
          rank: validationResult.rank,
        } : undefined,
      };

      await MonitoringStorage.add(request);

      // 성공 후 초기화
      setOpen(false);
      setNote('');
      resetTags();
      setCheckInterval('weekly');
      setSelectedDatabase(database || 'worms'); // DB 선택 초기화

      toast.success(`"${scientificName}"이(가) 모니터링 목록에 추가되었습니다.`);
    } catch (error) {
      console.error('Failed to add to monitoring:', error);
      const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다';
      toast.error(`모니터링 추가 실패: ${errorMessage}`);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant={variant}
          size={size}
          className="gap-2"
          disabled={limitPolicy?.canAdd === false}
          title={limitPolicy?.canAdd === false ? "최대 10종까지만 등록할 수 있습니다" : ""}
        >
          <Bell className="h-4 w-4" />
          모니터링 추가
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>모니터링 추가</DialogTitle>
          <DialogDescription>
            이 학명의 상태 변화를 지속적으로 추적합니다
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto px-1">
          {/* 무료 버전 제한 경고 */}
          {limitPolicy && !limitPolicy.canAdd && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg"
            >
              <svg className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <div className="flex-1">
                <p className="font-semibold text-red-800 dark:text-red-200 mb-1">
                  추가 불가
                </p>
                <p className="text-sm text-red-700 dark:text-red-300">{limitPolicy.message}</p>
              </div>
            </div>
          )}

          {/* 무료 버전 제한 안내 */}
          {limitPolicy && limitPolicy.canAdd && (
            <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 rounded-lg">
              <svg className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <div className="flex-1 text-sm text-blue-700 dark:text-blue-300">
                {limitPolicy.message}
              </div>
            </div>
          )}

          {/* 학명 정보 */}
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="font-semibold italic text-lg mb-1">
              {scientificName}
            </div>
            <div className="flex gap-2 text-sm text-gray-600">
              {validationResult.acceptedName && (
                <span className="italic">→ {validationResult.acceptedName}</span>
              )}
            </div>
          </div>

          {/* 데이터베이스 선택 */}
          <div className="space-y-2">
            <Label htmlFor="database">모니터링 데이터베이스</Label>
            <Select value={selectedDatabase} onValueChange={(value) => setSelectedDatabase(value as DatabaseType)}>
              <SelectTrigger id="database">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="worms">WoRMS (해양생물)</SelectItem>
                <SelectItem value="col">CoL (전체생물)</SelectItem>
                <SelectItem value="lpsn">LPSN (원핵생물)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500">
              이 학명을 모니터링할 데이터베이스를 선택하세요
            </p>
          </div>

          {/* 검증 주기 */}
          <div className="space-y-2">
            <Label htmlFor="interval">검증 주기</Label>
            <Select value={checkInterval} onValueChange={(value) => setCheckInterval(value as CheckInterval)}>
              <SelectTrigger id="interval">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  value="daily"
                  disabled={limitPolicy?.requiredIntervalDays !== undefined && limitPolicy.requiredIntervalDays > 1}
                >
                  매일 {limitPolicy?.requiredIntervalDays !== undefined && limitPolicy.requiredIntervalDays > 1 && `(${limitPolicy.currentCount + 1}번째는 불가)`}
                </SelectItem>
                <SelectItem
                  value="weekly"
                  disabled={limitPolicy?.requiredIntervalDays !== undefined && limitPolicy.requiredIntervalDays > 7}
                >
                  매주 {selectedDatabase === 'worms' && '(WoRMS 권장)'}
                  {limitPolicy?.requiredIntervalDays !== undefined && limitPolicy.requiredIntervalDays <= 7 && limitPolicy.requiredIntervalDays > 1 && '(권장)'}
                  {limitPolicy?.requiredIntervalDays !== undefined && limitPolicy.requiredIntervalDays > 7 && `(${limitPolicy.currentCount + 1}번째는 불가)`}
                </SelectItem>
                <SelectItem value="bimonthly">
                  2개월마다 {(selectedDatabase === 'lpsn' || selectedDatabase === 'col') && '(LPSN/CoL 권장)'}
                </SelectItem>
                <SelectItem value="monthly">매월</SelectItem>
                <SelectItem value="manual">수동</SelectItem>
              </SelectContent>
            </Select>

            {/* 최소 권장 주기 안내 */}
            {limitPolicy?.requiredIntervalDays && limitPolicy.requiredIntervalDays > 1 && (
              <p className="text-xs text-blue-600 dark:text-blue-400">
                ℹ️ {limitPolicy.currentCount + 1}번째 학명: 최소 {limitPolicy.requiredIntervalDays}일마다 검증
              </p>
            )}

            {/* 데이터베이스별 실시간 검증 안내 */}
            {selectedDatabase === 'worms' ? (
              <div className="space-y-1">
                <p className="text-xs text-green-600 dark:text-green-400">
                  ✓ WoRMS는 실시간 API를 통해 자동 검증됩니다
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400">
                  💡 WoRMS는 매주 검증을 권장합니다 (검증 제한 없음)
                </p>
              </div>
            ) : selectedDatabase === 'col' ? (
              <div className="space-y-1">
                <p className="text-xs text-green-600 dark:text-green-400">
                  ✓ CoL은 실시간 API를 통해 자동 검증됩니다
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400">
                  💡 CoL은 2개월마다 검증을 권장합니다 (Supabase 데이터 기반)
                </p>
              </div>
            ) : selectedDatabase === 'lpsn' ? (
              <div className="space-y-1">
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  ℹ LPSN은 수동 검증만 지원됩니다
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400">
                  💡 LPSN은 2개월마다 검증을 권장합니다 (Supabase 데이터 기반)
                </p>
                {database !== 'lpsn' && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                    ⚠️ 다른 DB로 검증하셨습니다. 추가 후 "모니터링 대시보드 → 모두 재검증"을 눌러주세요.
                  </p>
                )}
              </div>
            ) : null}

            <p className="text-xs text-gray-500">
              수동 선택 시 "모두 재검증" 버튼으로만 검증합니다
            </p>
          </div>

          {/* 메모 */}
          <div className="space-y-2">
            <Label htmlFor="note">메모 (선택사항)</Label>
            <Textarea
              id="note"
              placeholder="예: 논문 작성 중, 신종 후보, 재분류 확인 필요 등"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
            />
          </div>

          {/* 태그 */}
          <div className="space-y-2">
            <Label htmlFor="tags">태그 (선택사항)</Label>
            <div className="flex gap-2">
              <Input
                id="tags"
                placeholder="태그 입력 후 Enter"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddTag}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {tags.map((tag, index) => (
                  <Badge
                    key={`${tag}-${index}`}
                    variant="secondary"
                    className="gap-1 cursor-pointer hover:bg-gray-300"
                    onClick={() => handleRemoveTag(tag)}
                    onKeyDown={(e) => {
                      if (e.key === 'Delete' || e.key === 'Backspace') {
                        handleRemoveTag(tag);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${tag} 태그 삭제`}
                  >
                    {tag}
                    <X className="h-3 w-3" />
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            취소
          </Button>
          <Button onClick={handleAdd} disabled={isAdding || (limitPolicy?.canAdd === false)}>
            {isAdding ? '추가 중...' : '추가'}
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Toast 알림 */}
      <ToastContainer toasts={toast.toasts} onDismiss={toast.dismiss} />
    </Dialog>
  );
}