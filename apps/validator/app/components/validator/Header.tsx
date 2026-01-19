import { Button } from "@/components/ui/button"
import { HelpCircle, CheckCircle } from "lucide-react"

interface HeaderProps {
  onShowGuide?: () => void
}

export default function Header({ onShowGuide }: HeaderProps) {

  return (
    <>
    <header className="bg-gradient-to-r from-white to-blue-50 border-b shadow-sm">
      <div className="container mx-auto p-4 max-w-7xl">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2 sm:gap-4">
            {/* 로고 */}
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
            </div>
            
            <div>
              <h1 className="text-lg sm:text-xl md:text-2xl font-semibold">
                <span className="hidden sm:inline">학명 검증 도우미</span>
                <span className="sm:hidden">학명검증</span>
              </h1>
            </div>
          </div>
          
            <div className="flex items-center gap-2">
              {/* 도움말 버튼 */}
              {onShowGuide && (
                <Button
                  variant="outline"
                  onClick={onShowGuide}
                  className="flex items-center gap-1 sm:gap-2"
                  size="sm"
                >
                  <HelpCircle className="h-4 w-4" />
                  <span className="hidden sm:inline">도움말</span>
                </Button>
              )}

            </div>
        </div>
      </div>
    </header>
    </>
  );
}
