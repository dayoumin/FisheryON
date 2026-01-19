import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileValidationState, ManualValidationState } from "./types";
import { X } from "lucide-react";
import { GlassCard, ProgressIndicator as CommonProgress } from "@/app/components/common";
import { typography } from "@/app/components/design-tokens";

interface ProgressIndicatorProps {
  isLoading: boolean;
  activeTab: string;
  manualValidation: ManualValidationState;
  fileValidation: FileValidationState;
  onCancel?: () => void;
}

export default function ProgressIndicator({
  isLoading,
  activeTab,
  manualValidation,
  fileValidation,
  onCancel
}: ProgressIndicatorProps) {
  if (!isLoading) return null;

  const isManual = activeTab === "manual";
  const { directProgress, currentItemName, totalItems } = manualValidation;
  const { progress, currentProcessingName, totalItems: fileTotalItems } = fileValidation;

  const currentCount = isManual 
    ? Math.ceil(directProgress * totalItems / 100)
    : Math.ceil(progress * fileTotalItems / 100);
  
  const total = isManual ? totalItems : fileTotalItems;
  const currentName = isManual ? currentItemName : currentProcessingName;

  return (
    <GlassCard className="mb-3">
      <CardHeader className="pb-2 pt-4">
        <CardTitle className={typography.small.className}>
          {isManual ? "학명 검증 진행 중..." : "파일 검증 진행 중..."}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-2 pb-4">
        <div className="space-y-3">
          <CommonProgress
            current={currentCount}
            total={total}
            message={`검증 중: ${currentName}`}
          />
          {onCancel && (
            <div className="flex justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={onCancel}
                className="mt-2"
              >
                <X className="h-4 w-4 mr-1" />
                취소
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </GlassCard>
  );
}
