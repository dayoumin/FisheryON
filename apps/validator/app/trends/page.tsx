'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  TrendingUp,
  MessageSquare,
  Star,
  Newspaper,
  Construction,
  Settings,
  ExternalLink,
  Calendar,
  Users,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import type { TrendItem } from '@/app/types/trends';

export default function TrendsPage() {
  const router = useRouter();
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keywords, setKeywords] = useState<string[]>([]);

  // 컴포넌트 마운트 시 키워드 조회 및 데이터 수집
  useEffect(() => {
    loadKeywordsAndCollect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadKeywordsAndCollect() {
    setLoading(true);
    setError(null);

    try {
      // 1. 조직 키워드 조회
      const keywordsResponse = await fetch('/api/keywords/organization');
      const keywordsData = await keywordsResponse.json();

      if (keywordsData.error) {
        throw new Error(keywordsData.error);
      }

      const orgKeywords = keywordsData.keywords.map((k: { keyword: string }) => k.keyword);
      setKeywords(orgKeywords);

      // 키워드가 없으면 중단
      if (orgKeywords.length === 0) {
        setLoading(false);
        return;
      }

      // 2. 동향 수집
      await collectTrends(orgKeywords);
    } catch (err) {
      setError(err instanceof Error ? err.message : '알 수 없는 오류');
      setLoading(false);
    }
  }

  async function collectTrends(keywordsToUse?: string[]) {
    const targetKeywords = keywordsToUse || keywords;

    if (targetKeywords.length === 0) {
      setError('설정된 키워드가 없습니다');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // 최근 1개월
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const fromDate = oneMonthAgo.toISOString().split('T')[0];

      const response = await fetch('/api/trends/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keywords: targetKeywords,
          fromDate,
          limit: 10,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '수집 실패');
      }

      const data = await response.json();

      // 모든 결과 병합
      const allTrends = data.results.flatMap((r: { trends: TrendItem[] }) => r.trends);
      setTrends(allTrends);
    } catch (err) {
      setError(err instanceof Error ? err.message : '알 수 없는 오류');
    } finally {
      setLoading(false);
    }
  }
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
          <TabsTrigger
            value="following"
            className="gap-2"
            onClick={() => router.push('/trends/following')}
          >
            <Star className="h-4 w-4" />
            팔로잉
          </TabsTrigger>
        </TabsList>

        {/* 위클리 브리핑 */}
        <TabsContent value="weekly" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>최근 1개월 연구 동향</CardTitle>
              <CardDescription>
                {keywords.length > 0 ? (
                  <>키워드: {keywords.join(', ')}</>
                ) : (
                  '조직 키워드를 불러오는 중...'
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading && (
                <div className="text-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-muted-foreground">동향 수집 중...</p>
                </div>
              )}

              {error && (
                <div className="text-center py-12 text-destructive">
                  <p className="text-lg font-medium">오류 발생</p>
                  <p className="text-sm mt-2">{error}</p>
                  <Button onClick={() => collectTrends()} className="mt-4">
                    다시 시도
                  </Button>
                </div>
              )}

              {!loading && !error && trends.length === 0 && keywords.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <Settings className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">조직 키워드가 없습니다</p>
                  <p className="text-sm mt-2">
                    관리자가 조직 키워드를 설정하면 동향을 확인할 수 있습니다
                  </p>
                </div>
              )}

              {!loading && !error && trends.length === 0 && keywords.length > 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <Newspaper className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p>수집된 논문이 없습니다</p>
                </div>
              )}

              {!loading && trends.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                      총 {trends.length}개의 논문
                    </p>
                    <Button onClick={() => collectTrends()} variant="outline" size="sm">
                      새로고침
                    </Button>
                  </div>

                  {trends.map((trend) => (
                    <Card key={trend.id} className="border-l-4 border-l-primary">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <CardTitle className="text-base line-clamp-2">
                              <a
                                href={trend.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline flex items-start gap-2"
                              >
                                {trend.title}
                                <ExternalLink className="h-4 w-4 flex-shrink-0 mt-0.5" />
                              </a>
                            </CardTitle>
                            <div className="flex flex-wrap items-center gap-2 mt-2 text-sm text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {trend.publicationYear}
                              </div>
                              {trend.citationCount !== undefined && (
                                <Badge variant="secondary" className="text-xs">
                                  인용 {trend.citationCount}회
                                </Badge>
                              )}
                              {trend.matchedKeywords.map((kw) => (
                                <Badge key={kw} variant="outline" className="text-xs">
                                  {kw}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 space-y-2">
                        {trend.authors.length > 0 && (
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Users className="h-3 w-3" />
                            {trend.authors.slice(0, 3).join(', ')}
                            {trend.authors.length > 3 && ' et al.'}
                          </div>
                        )}
                        {trend.journal && (
                          <p className="text-sm text-muted-foreground">
                            {trend.journal}
                          </p>
                        )}
                        {trend.description && (
                          <p className="text-sm line-clamp-2">{trend.description}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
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
