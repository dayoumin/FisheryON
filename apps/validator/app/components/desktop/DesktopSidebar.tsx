/**
 * 데스크탑 앱 전용 사이드바 네비게이션
 * 
 * ⚠️ 주의: 이 컴포넌트는 데스크탑 앱(Electron/Tauri)에서만 사용됩니다.
 * 웹 앱에서는 표시되지 않습니다.
 */
'use client';

import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import {
  Search,
  Settings,
  ChevronLeft,
  ChevronRight,
  Microscope,
  Activity,
  Calendar
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DesktopSidebarProps {
  currentView: string;
  onViewChange: (view: string) => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  {
    id: 'validator',
    label: '학명 검증',
    icon: Search
  },
  {
    id: 'scheduler',
    label: '자동 검증',
    icon: Calendar
  },
  {
    id: 'monitoring',
    label: '모니터링',
    icon: Activity
  },
  {
    id: 'settings',
    label: '설정',
    icon: Settings
  }
];


export default function DesktopSidebar({
  currentView,
  onViewChange
}: DesktopSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [unreadChanges, setUnreadChanges] = useState(0);

  // 모니터링 변경사항 이벤트 리스너
  useEffect(() => {
    const handleMonitoringChanges = (event: CustomEvent) => {
      setUnreadChanges(event.detail.count || 0);
    };

    window.addEventListener('monitoring-changes', handleMonitoringChanges as EventListener);

    return () => {
      window.removeEventListener('monitoring-changes', handleMonitoringChanges as EventListener);
    };
  }, []);

  // 모니터링 뷰 선택시 카운터 초기화
  useEffect(() => {
    if (currentView === 'monitoring') {
      setUnreadChanges(0);
    }
  }, [currentView]);

  const handleNavClick = (itemId: string) => {
    onViewChange(itemId);
  };

  return (
    <div className={cn(
      "desktop-sidebar",
      isCollapsed ? "collapsed" : "expanded"
    )}>
      {/* 헤더 */}
      <div className="sidebar-header">
        {!isCollapsed && (
          <div className="flex items-center desktop-gap-2">
            <Microscope className="desktop-icon-md" style={{ color: '#60a5fa' }} />
            <h1 className="desktop-section-title" style={{ color: '#e2e8f0', margin: 0 }}>학명 검증</h1>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="text-slate-400 hover:text-white hover:bg-slate-700 p-1 h-8 w-8"
          title={isCollapsed ? "메뉴 펼치기" : "메뉴 접기"}
        >
          {isCollapsed ?
            <ChevronRight className="desktop-icon-sm" /> :
            <ChevronLeft className="desktop-icon-sm" />
          }
        </Button>
      </div>

      {/* 네비게이션 메뉴 */}
      <nav className="flex-1 p-2">
        <div className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            
            return (
              <button
                key={item.id}
                className={cn(
                  "sidebar-nav-item",
                  isActive && "active",
                  isCollapsed && "justify-center"
                )}
                onClick={() => handleNavClick(item.id)}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className="desktop-icon-sm" />
                {!isCollapsed && (
                  <span className="flex-1">{item.label}</span>
                )}
                {/* 모니터링 변경 알림 배지 */}
                {item.id === 'monitoring' && unreadChanges > 0 && (
                  <div className={cn(
                    "absolute bg-red-500 text-white rounded-full flex items-center justify-center text-xs font-bold",
                    isCollapsed
                      ? "top-1 right-1 w-2 h-2"
                      : "right-2 w-5 h-5"
                  )}>
                    {!isCollapsed && unreadChanges}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </nav>



      {/* 앱 정보 */}
      {!isCollapsed && (
        <div className="p-3 border-t border-slate-700 text-center">
          <div className="desktop-small-text text-slate-400">
            Scientific Name Validator
          </div>
          <div className="desktop-small-text text-slate-500 mt-0.5">
            Desktop v1.0
          </div>
        </div>
      )}
    </div>
  );
}