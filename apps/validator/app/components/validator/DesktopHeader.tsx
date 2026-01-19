/**
 * 데스크탑 앱 전용 고정 헤더
 * 
 * ⚠️ 주의: 이 컴포넌트는 데스크탑 앱(Electron/Tauri)에서만 사용됩니다.
 * 웹 앱에서는 표시되지 않습니다.
 */
import { Button } from "@/components/ui/button";
import { HelpCircle } from "lucide-react";
import DatabaseSelector from "./DatabaseSelector";

interface DesktopHeaderProps {
  selectedDatabase: string;
  onDatabaseChange: (database: string) => void;
  onShowUserGuide: () => void;
}

export default function DesktopHeader({ 
  selectedDatabase, 
  onDatabaseChange, 
  onShowUserGuide 
}: DesktopHeaderProps) {
  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm border-b dark:border-gray-700 shadow-sm">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-[900px]">
        <div className="flex items-center justify-between h-14">
          {/* 제목 */}
          <h1 className="text-xl font-bold text-foreground dark:text-gray-100">학명 검증 도우미</h1>

          {/* 우측 컨트롤 */}
          <div className="flex items-center gap-3">
            {/* 컴팩트한 데이터베이스 선택기 */}
            <DatabaseSelector
              selectedDatabase={selectedDatabase}
              onDatabaseChange={onDatabaseChange}
              isCompact={true}
            />

            {/* 가이드 버튼 */}
            <Button
              variant="outline"
              size="sm"
              onClick={onShowUserGuide}
              className="flex items-center gap-2"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">가이드</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}