'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Menu, Search, Bell, Sun, Moon, HelpCircle, Fish } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { useState, useEffect } from 'react';

interface HeaderProps {
  title?: string;
}

export function Header({ title }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>('auto');

  useEffect(() => {
    const saved = localStorage.getItem('theme') as 'light' | 'dark' | 'auto' | null;
    if (saved) {
      setTheme(saved);
    }
  }, []);

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'auto') => {
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);

    let effectiveTheme = newTheme;
    if (newTheme === 'auto') {
      const now = new Date();
      const koreaHour = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Seoul' })).getHours();
      effectiveTheme = (koreaHour >= 7 && koreaHour < 19) ? 'light' : 'dark';
    }

    if (effectiveTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  return (
    <header className="sticky top-0 z-50 flex h-16 items-center gap-4 border-b border-border/50 bg-background/80 backdrop-blur-md px-4 lg:px-6">
      {/* 모바일 메뉴 */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden">
            <Menu className="h-5 w-5" />
            <span className="sr-only">메뉴 열기</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-64">
          <Sidebar />
        </SheetContent>
      </Sheet>

      {/* 모바일 로고 */}
      <Link href="/" className="flex items-center gap-2 lg:hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600">
          <Fish className="h-4 w-4 text-white" />
        </div>
        <span className="font-bold text-base bg-gradient-to-r from-cyan-600 to-blue-600 bg-clip-text text-transparent">
          FisheryON
        </span>
      </Link>

      {/* 페이지 타이틀 - 데스크톱에서만 */}
      {title && (
        <h1 className="hidden lg:block text-lg font-semibold text-foreground">{title}</h1>
      )}

      {/* 우측 영역 */}
      <div className="ml-auto flex items-center gap-1">
        {/* 검색 버튼 */}
        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground">
          <Search className="h-[18px] w-[18px]" />
          <span className="sr-only">검색</span>
        </Button>

        {/* 알림 버튼 */}
        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground relative" asChild>
          <Link href="/notifications">
            <Bell className="h-[18px] w-[18px]" />
            <span className="sr-only">알림</span>
          </Link>
        </Button>

        {/* 도움말 */}
        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground">
          <HelpCircle className="h-[18px] w-[18px]" />
          <span className="sr-only">도움말</span>
        </Button>

        {/* 테마 변경 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground">
              {theme === 'dark' ? (
                <Moon className="h-[18px] w-[18px]" />
              ) : (
                <Sun className="h-[18px] w-[18px]" />
              )}
              <span className="sr-only">테마 변경</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem
              onClick={() => handleThemeChange('light')}
              className={theme === 'light' ? 'bg-accent' : ''}
            >
              <Sun className="h-4 w-4 mr-2" />
              라이트 모드
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleThemeChange('dark')}
              className={theme === 'dark' ? 'bg-accent' : ''}
            >
              <Moon className="h-4 w-4 mr-2" />
              다크 모드
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => handleThemeChange('auto')}
              className={theme === 'auto' ? 'bg-accent' : ''}
            >
              자동 (시간 기반)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
