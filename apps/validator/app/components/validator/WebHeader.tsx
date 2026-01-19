/**
 * 웹 앱 전용 헤더
 *
 * ⚠️ 주의: 이 컴포넌트는 웹 브라우저에서만 사용됩니다.
 * 데스크탑 앱에서는 표시되지 않습니다.
 */
import { Button } from "@/components/ui/button";
import { HelpCircle, Settings } from "lucide-react";
import { useSettings } from '@/app/hooks/useSettings';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface WebHeaderProps {
  onShowUserGuide: () => void;
  isMobile?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  onThemeChange?: (theme: 'light' | 'dark' | 'auto') => void;
}

export default function WebHeader({
  onShowUserGuide,
  isMobile = false,
  theme = 'auto',
  onThemeChange
}: WebHeaderProps) {
  const { koreanNameDataSource, setKoreanNameDataSource } = useSettings();

  // 디버그: 현재 설정값 확인
  console.log('[WebHeader] koreanNameDataSource:', koreanNameDataSource);
  console.log('[WebHeader] theme:', theme);

  // isMobile은 나중에 모바일 UI 최적화에 사용 예정
  console.log('isMobile:', isMobile);

  return (
    <div className="mb-4">
      {/* 버튼 영역 - 상단 우측 */}
      <div className="flex justify-end items-center gap-2 mb-3">
        {/* 설정 - 모바일에서도 표시 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="flex items-center gap-2 bg-transparent hover:bg-white/20"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">설정</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 bg-white dark:bg-gray-800">
            <DropdownMenuLabel>국명 DB</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={koreanNameDataSource}
              onValueChange={(value) => {
                console.log('[WebHeader] RadioGroup onValueChange:', value);
                setKoreanNameDataSource(value as 'NIBR' | 'MBRIS');
              }}
            >
              <DropdownMenuRadioItem value="MBRIS">
                MBRIS (16,216종)
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="NIBR">
                NIBR (61,230종)
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>

            <DropdownMenuSeparator />

            <DropdownMenuLabel>테마</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={theme}
              onValueChange={(value) => onThemeChange?.(value as 'light' | 'dark' | 'auto')}
            >
              <DropdownMenuRadioItem value="light">라이트</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">다크</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="auto">자동</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* 도움말 */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onShowUserGuide}
          className="flex items-center gap-2 bg-transparent hover:bg-white/20"
        >
          <HelpCircle className="w-4 h-4" />
          <span className="hidden sm:inline">도움말</span>
        </Button>
      </div>

      {/* 제목 영역 - 버튼 아래, 중앙 정렬 */}
      <h1 className="text-2xl font-bold text-foreground text-center">NIFS 학명 검증 도우미</h1>
    </div>
  );
}