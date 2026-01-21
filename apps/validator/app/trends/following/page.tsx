'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Star,
  Plus,
  X,
  TrendingUp,
  Globe2,
  User,
  Sparkles,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import type { OrganizationKeyword, TrendKeyword } from '@/app/db/schema';

export default function FollowingPage() {
  // 조직 키워드 (읽기 전용)
  const [orgKeywords, setOrgKeywords] = useState<OrganizationKeyword[]>([]);

  // 사용자 팔로잉 키워드
  const [userKeywords, setUserKeywords] = useState<TrendKeyword[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const TEMP_USER_ID = 'temp_user'; // TODO: 실제 인증 구현

  useEffect(() => {
    loadOrganizationKeywords();
    loadUserKeywords();
  }, []);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  async function loadOrganizationKeywords() {
    try {
      const response = await fetch('/api/keywords/organization');
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      setOrgKeywords(data.keywords || []);
    } catch (err) {
      console.error('Failed to load organization keywords:', err);
      setError('조직 키워드를 불러오는데 실패했습니다');
    }
  }

  async function loadUserKeywords() {
    try {
      const response = await fetch(`/api/keywords/trends?userId=${TEMP_USER_ID}`);
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      setUserKeywords(data.keywords || []);
    } catch (err) {
      console.error('Failed to load user keywords:', err);
      setError('팔로잉 키워드를 불러오는데 실패했습니다');
    }
  }

  async function addKeyword() {
    if (!newKeyword.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/keywords/trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: TEMP_USER_ID,
          keyword: newKeyword.trim(),
        }),
      });

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      setUserKeywords([...userKeywords, data.keyword]);
      setNewKeyword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '키워드 추가 실패');
    } finally {
      setLoading(false);
    }
  }

  async function removeKeyword(id: string) {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/keywords/trends?id=${id}&userId=${TEMP_USER_ID}`,
        { method: 'DELETE' }
      );

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      setUserKeywords(userKeywords.filter((k) => k.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : '키워드 삭제 실패');
    } finally {
      setLoading(false);
    }
  }

  function addRecommendedKeyword(kw: string) {
    setNewKeyword(kw);
    setTimeout(() => addKeyword(), 100);
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Star className="h-6 w-6 text-yellow-500" />
          팔로잉
        </h1>
        <p className="text-muted-foreground">
          관심 있는 주제의 최신 동향을 확인하세요
        </p>
      </div>

      {/* 에러 표시 */}
      {error && (
        <div className="bg-destructive/10 text-destructive px-4 py-3 rounded-md text-sm">
          {error}
        </div>
      )}

      {/* 탭 */}
      <Tabs defaultValue="user" className="space-y-4">
        <TabsList>
          <TabsTrigger value="user" className="gap-2">
            <User className="h-4 w-4" />
            내 팔로잉
          </TabsTrigger>
          <TabsTrigger value="organization" className="gap-2">
            <Globe2 className="h-4 w-4" />
            전체 동향
          </TabsTrigger>
        </TabsList>

        {/* 내 팔로잉 */}
        <TabsContent value="user" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>내 팔로잉 키워드</CardTitle>
              <CardDescription>
                관심 있는 종, 주제, 연구 분야를 팔로우하세요
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 키워드 입력 */}
              <div className="flex gap-2">
                <Input
                  placeholder="키워드 입력 (예: Sebastes schlegelii, microplastics)..."
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addKeyword()}
                  disabled={loading}
                />
                <Button onClick={addKeyword} disabled={loading || !newKeyword.trim()}>
                  <Plus className="h-4 w-4 mr-2" />
                  추가
                </Button>
              </div>

              {/* 키워드 목록 */}
              <div className="space-y-2">
                {userKeywords.map((keyword) => (
                  <div
                    key={keyword.id}
                    className="flex items-center justify-between p-3 rounded-md border bg-card hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                      <span className="font-medium">{keyword.keyword}</span>
                      {!keyword.enabled && (
                        <Badge variant="outline" className="text-xs">
                          비활성
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeKeyword(keyword.id)}
                        disabled={loading}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {userKeywords.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    <Star className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p className="font-medium">팔로잉 중인 키워드가 없습니다</p>
                    <p className="text-sm mt-2">
                      관심 있는 주제를 추가하여 최신 동향을 받아보세요
                    </p>
                  </div>
                )}
              </div>

              {/* 추천 키워드 */}
              {userKeywords.length === 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium text-muted-foreground">
                      추천 키워드
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Sebastes schlegelii',
                      'microplastics',
                      'fish disease',
                      'marine heatwave',
                      'sustainable aquaculture',
                    ].map((kw) => (
                      <Badge
                        key={kw}
                        variant="outline"
                        className="cursor-pointer hover:bg-accent hover:border-primary transition-colors"
                        onClick={() => addRecommendedKeyword(kw)}
                      >
                        + {kw}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 전체 동향 (조직 키워드) */}
        <TabsContent value="organization" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>전체 동향 키워드</CardTitle>
              <CardDescription>
                수산과학 전반의 주요 트렌드를 모니터링합니다 (관리자 설정)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {orgKeywords.map((keyword) => (
                  <div
                    key={keyword.id}
                    className="p-3 rounded-md border bg-muted/30"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Globe2 className="h-4 w-4 text-cyan-500" />
                          <span className="font-medium">{keyword.keyword}</span>
                        </div>
                        {keyword.category && (
                          <Badge variant="outline" className="mt-2 text-xs">
                            {keyword.category}
                          </Badge>
                        )}
                        {keyword.description && (
                          <p className="text-xs text-muted-foreground mt-2">
                            {keyword.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {orgKeywords.length === 0 && (
                  <div className="col-span-2 text-center py-12 text-muted-foreground">
                    <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p className="font-medium">설정된 조직 키워드가 없습니다</p>
                    <p className="text-sm mt-2">
                      관리자가 전체 동향 키워드를 설정할 수 있습니다
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
