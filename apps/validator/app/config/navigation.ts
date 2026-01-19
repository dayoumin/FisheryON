import {
  LayoutDashboard,
  CheckCircle,
  BookOpen,
  FileSearch,
  TrendingUp,
  Settings,
  Bell,
  MessageSquare,
  Star,
} from 'lucide-react';
import type { NavSection } from '@/app/types/navigation';

export const mainNavigation: NavSection[] = [
  {
    id: 'main',
    items: [
      {
        id: 'dashboard',
        label: '대시보드',
        href: '/',
        icon: LayoutDashboard,
        description: '전체 현황 및 요약',
      },
    ],
  },
  {
    id: 'tools',
    label: '연구 도구',
    items: [
      {
        id: 'validate',
        label: '학명검증',
        href: '/validate',
        icon: CheckCircle,
        description: 'WoRMS, CoL, LPSN 기반 학명 검증',
      },
      {
        id: 'first-record',
        label: '최초기록',
        href: '/first-record',
        icon: BookOpen,
        description: '한국 최초 서식 기록 문헌 검색',
      },
      {
        id: 'literature',
        label: '문헌정보',
        href: '/literature',
        icon: FileSearch,
        description: '논문, 문헌 검색 및 분석',
      },
    ],
  },
  {
    id: 'trends',
    label: '연구동향',
    items: [
      {
        id: 'trends-weekly',
        label: '위클리 브리핑',
        href: '/trends',
        icon: TrendingUp,
        description: '이번 주 수산연구 동향',
      },
      {
        id: 'trends-ask',
        label: '동향 질문하기',
        href: '/trends/ask',
        icon: MessageSquare,
        description: '궁금한 동향을 AI에게 질문',
      },
      {
        id: 'trends-following',
        label: '팔로잉',
        href: '/trends/following',
        icon: Star,
        description: '관심 종/키워드 새 소식',
      },
    ],
  },
  {
    id: 'system',
    items: [
      {
        id: 'notifications',
        label: '알림',
        href: '/notifications',
        icon: Bell,
        description: '새 소식 알림',
      },
      {
        id: 'settings',
        label: '설정',
        href: '/settings',
        icon: Settings,
        description: '관심 키워드, 소스 관리',
      },
    ],
  },
];

export const getNavItemById = (id: string) => {
  for (const section of mainNavigation) {
    for (const item of section.items) {
      if (item.id === id) return item;
      if (item.children) {
        const child = item.children.find((c) => c.id === id);
        if (child) return child;
      }
    }
  }
  return null;
};
