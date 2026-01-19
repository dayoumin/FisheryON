'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  CheckCircle,
  BookOpen,
  FileSearch,
  TrendingUp,
  ArrowRight,
  Activity,
  Clock,
  Star,
} from 'lucide-react';

export default function DashboardPage() {
  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold">대시보드</h1>
        <p className="text-muted-foreground">
          수산과학 연구를 위한 통합 플랫폼
        </p>
      </div>

      {/* 퀵 액션 카드 */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link href="/validate">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">학명검증</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                WoRMS, CoL, LPSN 기반 학명 유효성 검증
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/first-record">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">최초기록</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                한국 최초 서식 기록 문헌 검색
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/literature">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">문헌정보</CardTitle>
              <FileSearch className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                논문, 문헌 검색 및 분석
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/trends">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">연구동향</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                이번 주 수산연구 동향
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* 메인 콘텐츠 영역 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 최근 활동 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              최근 활동
            </CardTitle>
            <CardDescription>
              최근 검증 및 검색 기록
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8 text-muted-foreground">
              <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>아직 활동 기록이 없습니다.</p>
              <p className="text-sm mt-2">학명 검증을 시작해보세요!</p>
              <Button asChild className="mt-4">
                <Link href="/validate">
                  학명검증 시작하기
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 팔로잉 알림 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Star className="h-5 w-5" />
              팔로잉 알림
            </CardTitle>
            <CardDescription>
              관심 종/키워드 새 소식
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8 text-muted-foreground">
              <Star className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>팔로우한 항목이 없습니다.</p>
              <p className="text-sm mt-2">관심 종이나 키워드를 팔로우하세요!</p>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/trends/following">
                  팔로우 설정하기
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 이번 주 동향 미리보기 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                이번 주 연구동향
              </CardTitle>
              <CardDescription>
                2026년 1월 3주차 수산연구 동향
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/trends">
                전체 보기
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>동향 서비스 준비 중입니다.</p>
            <p className="text-sm mt-2">곧 수산연구 동향을 제공합니다!</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
