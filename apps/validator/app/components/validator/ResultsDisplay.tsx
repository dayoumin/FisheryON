import { ResultsDisplayProps } from "./types"
import {
  CardContent,
} from "@/components/ui/card"
import { DataTable } from "./results/data-table"
import { createColumns } from "./results/columns"
import { GlassCard } from "@/app/components/common"
import { Search } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { ValidationResult } from "@/app/lib/types"
import { LAYOUT_HEIGHTS } from "@/app/lib/ui-constants"

interface ResultsDisplayExtendedProps extends ResultsDisplayProps {
  selectedDatabase: string;
  onClearResults: () => void;
  onRetryValidation?: (scientificName: string) => void;
  showDownloadButton?: boolean; // 플랫폼별 다운로드 버튼 표시 여부
  hasSearched?: boolean; // 검색 상태 표시용
  fileName?: string; // 업로드된 파일명
  isDesktop?: boolean; // 데스크탑 앱 여부
  onAddToMonitoring?: (scientificName: string, result: ValidationResult) => void; // 모니터링 추가 콜백
}

export default function ResultsDisplay({
  results,
  validCount,
  invalidCount,
  onDownloadExcel,
  selectedDatabase,
  onClearResults,
  showDownloadButton = true, // 기본값은 true (웹 호환성)
  hasSearched = false,
  fileName,
  isDesktop = false,
  onAddToMonitoring,
}: ResultsDisplayExtendedProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const columns = useMemo(
    () => createColumns(selectedDatabase, undefined, isMobile, isDesktop, onAddToMonitoring),
    [selectedDatabase, isMobile, isDesktop, onAddToMonitoring]
  );

  // 검증 결과가 없고 검색도 하지 않은 경우 플레이스홀더 표시
  if (results.length === 0 && !hasSearched) {
    return (
      <div className={`${LAYOUT_HEIGHTS.emptyState} flex items-center justify-center py-4`}>
        <div className="text-center space-y-2">
          <Search className="w-12 h-12 mx-auto text-gray-300" />
          <div>
            {isMobile ? (
              <>
                <p className="text-sm text-gray-400">학명을 입력하여</p>
                <p className="text-sm text-gray-400">검증을 시작하세요</p>
              </>
            ) : (
              <>
                <p className="text-sm text-gray-400">학명을 입력하거나 파일을 업로드하여</p>
                <p className="text-sm text-gray-400">검증을 시작하세요</p>
              </>
            )}
          </div>
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs text-gray-300">국명 검증 후 학명 검색도 가능합니다.</p>
          </div>
        </div>
      </div>
    );
  }

  // 검증 결과가 없지만 검색은 한 경우
  if (results.length === 0 && hasSearched) {
    return null;
  }

  return (
    <GlassCard className="mt-2">
      <CardContent className="pt-4">
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <div className="inline-block min-w-full align-middle">
            <DataTable 
              columns={columns} 
              data={results} 
              onClearResults={onClearResults}
              onDownloadExcel={showDownloadButton ? onDownloadExcel : undefined}
              totalCount={results.length}
              validCount={validCount}
              invalidCount={invalidCount}
              fileName={fileName}
            />
          </div>
        </div>
      </CardContent>
    </GlassCard>
  );
}