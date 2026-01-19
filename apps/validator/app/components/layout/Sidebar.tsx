'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { mainNavigation } from '@/app/config/navigation';
import { Fish, PanelLeftClose, PanelLeft } from 'lucide-react';

interface SidebarProps {
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
}

export function Sidebar({ collapsed = false, onCollapsedChange }: SidebarProps) {
  const pathname = usePathname();

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          'flex flex-col border-r border-border/50 bg-gradient-to-b from-background to-muted/20 transition-all duration-300',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        {/* 로고 영역 */}
        <div className={cn(
          'flex h-16 items-center border-b border-border/50 px-4',
          collapsed ? 'justify-center' : 'justify-between'
        )}>
          <Link href="/" className="flex items-center gap-3 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 shadow-md shadow-cyan-500/20 group-hover:shadow-lg group-hover:shadow-cyan-500/30 transition-shadow">
              <Fish className="h-5 w-5 text-white" />
            </div>
            {!collapsed && (
              <span className="font-bold text-lg bg-gradient-to-r from-cyan-600 to-blue-600 bg-clip-text text-transparent">
                FisheryON
              </span>
            )}
          </Link>
          {!collapsed && onCollapsedChange && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={() => onCollapsedChange(true)}
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* 네비게이션 */}
        <ScrollArea className="flex-1 py-4">
          <nav className="space-y-6 px-3">
            {mainNavigation.map((section) => (
              <div key={section.id} className="space-y-1">
                {/* 섹션 라벨 */}
                {section.label && !collapsed && (
                  <div className="px-3 py-2">
                    <span className="text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-wider">
                      {section.label}
                    </span>
                  </div>
                )}
                {section.label && collapsed && (
                  <div className="my-3 mx-2 border-t border-border/50" />
                )}

                {/* 메뉴 아이템 */}
                {section.items.map((item) => {
                  const isActive = pathname === item.href ||
                    (item.href !== '/' && pathname.startsWith(item.href));
                  const Icon = item.icon;

                  const linkContent = (
                    <Link
                      href={item.href}
                      className={cn(
                        'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-200',
                        collapsed && 'justify-center px-2',
                        isActive
                          ? 'bg-gradient-to-r from-cyan-500/10 to-blue-500/10 text-cyan-700 dark:text-cyan-400 font-medium'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                      )}
                    >
                      {/* 활성 표시 바 */}
                      {isActive && (
                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-gradient-to-b from-cyan-500 to-blue-600 rounded-r-full" />
                      )}
                      <Icon className={cn(
                        'h-5 w-5 shrink-0 transition-colors',
                        isActive
                          ? 'text-cyan-600 dark:text-cyan-400'
                          : 'text-muted-foreground group-hover:text-foreground'
                      )} />
                      {!collapsed && <span>{item.label}</span>}
                      {!collapsed && item.badge && (
                        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-1.5 text-[10px] font-semibold text-white shadow-sm">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );

                  if (collapsed) {
                    return (
                      <Tooltip key={item.id}>
                        <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                        <TooltipContent
                          side="right"
                          className="flex flex-col gap-1 bg-popover/95 backdrop-blur-sm border-border/50"
                        >
                          <span className="font-medium">{item.label}</span>
                          {item.description && (
                            <span className="text-xs text-muted-foreground">
                              {item.description}
                            </span>
                          )}
                        </TooltipContent>
                      </Tooltip>
                    );
                  }

                  return <div key={item.id}>{linkContent}</div>;
                })}
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* 접기 버튼 (접힌 상태) */}
        {collapsed && onCollapsedChange && (
          <div className="border-t border-border/50 p-3">
            <Button
              variant="ghost"
              size="icon"
              className="w-full h-9 text-muted-foreground hover:text-foreground hover:bg-accent"
              onClick={() => onCollapsedChange(false)}
            >
              <PanelLeft className="h-4 w-4" />
            </Button>
          </div>
        )}
      </aside>
    </TooltipProvider>
  );
}
