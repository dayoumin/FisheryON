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
import { Plus, X } from 'lucide-react';
import { MonitoringStorage } from '@/app/lib/monitoring-storage';
import { MonitoringItem, CheckInterval } from '@/app/types/monitoring';
import { useTagManager } from '@/app/hooks/useTagManager';
import { useToast } from '@/app/hooks/useToast';
import { ToastContainer } from '@/app/components/ui/toast';

interface EditMonitoringDialogProps {
  item: MonitoringItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

export default function EditMonitoringDialog({
  item,
  open,
  onOpenChange,
  onUpdate,
}: EditMonitoringDialogProps) {
  const [checkInterval, setCheckInterval] = useState<CheckInterval>(item.checkInterval);
  const [note, setNote] = useState<string>(item.note ?? '');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // 커스텀 훅 사용
  const { tags, tagInput, setTagInput, handleAddTag, handleRemoveTag, setTagsWithInput } = useTagManager(item.tags);
  const toast = useToast();

  // item이 변경될 때마다 폼 초기화
  useEffect(() => {
    setCheckInterval(item.checkInterval);
    setNote(item.note ?? '');
    setTagsWithInput(item.tags);
  }, [item, setTagsWithInput]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await MonitoringStorage.update(item.id, {
        checkInterval,
        note: note.trim() !== '' ? note.trim() : undefined,
        tags,
      });

      onOpenChange(false);
      onUpdate();
      toast.success('모니터링 설정이 업데이트되었습니다.');
    } catch (error) {
      console.error('Failed to update monitoring:', error);
      const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다';
      toast.error(`업데이트 실패: ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>모니터링 설정 수정</DialogTitle>
          <DialogDescription>
            검증 주기, 메모, 태그를 수정할 수 있습니다
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto px-1">
          {/* 학명 정보 (읽기 전용) */}
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="font-semibold italic text-lg mb-1">
              {item.scientificName}
            </div>
            <div className="flex gap-2 text-sm text-gray-600">
              <Badge variant="outline">{item.database.toUpperCase()}</Badge>
              {item.currentAcceptedName && (
                <span className="italic">→ {item.currentAcceptedName}</span>
              )}
            </div>
          </div>

          {/* 검증 주기 */}
          <div className="space-y-2">
            <Label htmlFor="edit-interval">검증 주기</Label>
            <Select value={checkInterval} onValueChange={(value) => setCheckInterval(value as CheckInterval)}>
              <SelectTrigger id="edit-interval">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">매일</SelectItem>
                <SelectItem value="weekly">매주</SelectItem>
                <SelectItem value="bimonthly">2개월마다</SelectItem>
                <SelectItem value="monthly">매월</SelectItem>
                <SelectItem value="manual">수동</SelectItem>
              </SelectContent>
            </Select>

            {/* 데이터베이스별 실시간 검증 안내 */}
            {item.database === 'worms' ? (
              <p className="text-xs text-green-600 dark:text-green-400">
                ✓ WoRMS는 실시간 API를 통해 자동 검증됩니다
              </p>
            ) : (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                ℹ {item.database.toUpperCase()}는 수동 검증만 지원됩니다 (주기 설정이 "매일"이어도 "모두 재검증" 버튼으로만 검증)
              </p>
            )}
          </div>

          {/* 메모 */}
          <div className="space-y-2">
            <Label htmlFor="edit-note">메모</Label>
            <Textarea
              id="edit-note"
              placeholder="예: 논문 작성 중, 신종 후보, 재분류 확인 필요 등"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
            />
          </div>

          {/* 태그 */}
          <div className="space-y-2">
            <Label htmlFor="edit-tags">태그</Label>
            <div className="flex gap-2">
              <Input
                id="edit-tags"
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? '저장 중...' : '저장'}
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Toast 알림 */}
      <ToastContainer toasts={toast.toasts} onDismiss={toast.dismiss} />
    </Dialog>
  );
}
