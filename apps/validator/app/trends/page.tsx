'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Link from 'next/link';
import {
  TrendingUp,
  MessageSquare,
  Star,
  Newspaper,
  Bot,
  Sparkles,
  Construction,
  Settings,
} from 'lucide-react';

export default function TrendsPage() {
  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="h-6 w-6" />
            연구동향
          </h1>
          <p className="text-muted-foreground">
            수산연구 동향을 한눈에
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/settings">
            <Settings className="h-4 w-4 mr-2" />
            관심 설정
          </Link>
        </Button>
      </div>

      {/* 탭 네비게이션 */}
      <Tabs defaultValue="weekly" className="space-y-4">
        <TabsList>
          <TabsTrigger value="weekly" className="gap-2">
            <Newspaper className="h-4 w-4" />
            위클리 브리핑
          </TabsTrigger>
          <TabsTrigger value="ask" className="gap-2">
            <MessageSquare className="h-4 w-4" />
            동향 질문하기
          </TabsTrigger>
          <TabsTrigger value="following" className="gap-2">
            <Star className="h-4 w-4" />
            팔로잉
          </TabsTrigger>
        </TabsList>

        {/* 위클리 브리핑 */}
        <TabsContent value="weekly" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>2026년 1월 3주차 수산연구 동향</CardTitle>
              <CardDescription>
                관심 키워드: 설정에서 키워드를 추가하세요
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <Construction className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium">서비스 준비 중</p>
                <p className="text-sm mt-2">
                  곧 매주 수산연구 동향을 자동으로 요약해 드립니다.
                </p>
                <div className="mt-6 space-y-2 text-sm text-left max-w-md mx-auto">
                  <p className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    WoRMS 신종 등록 현황
                  </p>
                  <p className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-primary" />
                    AI + 수산 연구 동향
                  </p>
                  <p className="flex items-center gap-2">
                    <Newspaper className="h-4 w-4 text-primary" />
                    주요 논문 하이라이트
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 동향 질문하기 */}
        <TabsContent value="ask" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                동향 질문하기
              </CardTitle>
              <CardDescription>
                궁금한 연구 동향을 AI에게 질문하세요
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <Construction className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium">서비스 준비 중</p>
                <p className="text-sm mt-2 max-w-md mx-auto">
                  &quot;어류 분류학 최신 동향 알려줘&quot;<br />
                  &quot;참돔 양식 AI 연구 현황은?&quot;<br />
                  같은 질문에 실시간으로 답변해 드립니다.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 팔로잉 */}
        <TabsContent value="following" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="h-5 w-5" />
                팔로잉
              </CardTitle>
              <CardDescription>
                관심 종, 키워드, 소스를 팔로우하고 새 소식을 받으세요
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <Star className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium">팔로우한 항목이 없습니다</p>
                <p className="text-sm mt-2">
                  관심 종, 키워드, 연구자를 팔로우하면<br />
                  새 소식이 있을 때 알려드립니다.
                </p>
                <Button asChild className="mt-4">
                  <Link href="/settings">
                    팔로우 설정하기
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
