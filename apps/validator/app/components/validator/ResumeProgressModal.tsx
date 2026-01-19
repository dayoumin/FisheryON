"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ValidationProgress, ProgressStorage } from "@/app/services/progressStorage";
import { ValidationResult } from "@/app/lib/types";
import { 
  FileText, 
  Clock, 
  Database, 
  PlayCircle, 
  RotateCcw,
  Download
} from "lucide-react";

interface ResumeProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  progress: ValidationProgress;
  onResume: (progress: ValidationProgress) => void;
  onRestart: () => void;
  onDownloadPartial: (results: ValidationResult[]) => void;
}

export default function ResumeProgressModal({
  isOpen,
  onClose,
  progress,
  onResume,
  onRestart,
  onDownloadPartial
}: ResumeProgressModalProps) {
  const [isResuming, setIsResuming] = useState(false);
  
  const percentage = ProgressStorage.calculatePercentage(progress);
  const elapsedTime = new Date(progress.timestamp).toLocaleString('ko-KR');
  
  const getDatabaseName = (db: string) => {
    switch (db) {
      case 'worms': return 'WoRMS';
      case 'col': return 'Catalogue of Life';
      case 'lpsn': return 'LPSN';
      default: return db;
    }
  };

  const handleResume = async () => {
    setIsResuming(true);
    onResume(progress);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PlayCircle className="h-5 w-5 text-primary" />
            이전 작업 발견
          </DialogTitle>
          <DialogDescription>
            완료되지 않은 검증 작업이 있습니다. 어떻게 하시겠습니까?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* 작업 정보 */}
          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">데이터베이스</span>
              <Badge variant="secondary">
                <Database className="mr-1 h-3 w-3" />
                {getDatabaseName(progress.database)}
              </Badge>
            </div>
            
            {progress.fileName && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">파일명</span>
                <span className="flex items-center gap-1 text-sm">
                  <FileText className="h-3 w-3" />
                  {progress.fileName}
                </span>
              </div>
            )}
            
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">시작 시간</span>
              <span className="flex items-center gap-1 text-sm">
                <Clock className="h-3 w-3" />
                {elapsedTime}
              </span>
            </div>
          </div>

          {/* 진행 상황 */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>진행률</span>
              <span className="font-medium">
                {progress.processed} / {progress.total}개 ({percentage}%)
              </span>
            </div>
            <Progress value={percentage} className="h-2" />
          </div>

          {/* 상태 정보 */}
          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="rounded-lg bg-green-50 p-3 dark:bg-green-950">
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                {progress.processed}
              </div>
              <div className="text-xs text-muted-foreground">완료됨</div>
            </div>
            <div className="rounded-lg bg-orange-50 p-3 dark:bg-orange-950">
              <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                {progress.remaining.length}
              </div>
              <div className="text-xs text-muted-foreground">남음</div>
            </div>
          </div>

          {progress.estimatedTimeRemaining && (
            <div className="text-center text-sm text-muted-foreground">
              예상 남은 시간: {progress.estimatedTimeRemaining}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onDownloadPartial(progress.results)}
            disabled={progress.processed === 0}
          >
            <Download className="mr-2 h-4 w-4" />
            완료분 다운로드
          </Button>
          <Button
            variant="outline"
            onClick={onRestart}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            새로 시작
          </Button>
          <Button
            onClick={handleResume}
            disabled={isResuming}
          >
            <PlayCircle className="mr-2 h-4 w-4" />
            이어서 하기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}