'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Settings,
  Tags,
  Globe,
  Bell,
  Plus,
  X,
  Construction,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import type { Keyword } from '@/app/db';
import type {
  GetKeywordsResponse,
  PostKeywordResponse,
  DeleteKeywordResponse,
  PatchKeywordResponse,
} from '@/app/types/api';

export default function SettingsPage() {
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  // 키워드 목록 로드
  useEffect(() => {
    loadKeywords();
  }, []);

  // 에러 메시지 5초 후 자동 사라짐
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  async function loadKeywords() {
    try {
      const response = await fetch('/api/keywords');
      const data = (await response.json()) as GetKeywordsResponse;

      if ('error' in data) {
        throw new Error(data.error);
      }

      // 최신순 정렬
      const sorted = data.keywords.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setKeywords(sorted);
    } catch (err) {
      console.error('Failed to load keywords:', err);
      setError('키워드를 불러오는데 실패했습니다');
    }
  }

  async function addKeyword() {
    if (!newKeyword.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/keywords', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: newKeyword.trim() }),
      });

      const data = (await response.json()) as PostKeywordResponse;

      if ('error' in data) {
        throw new Error(data.error);
      }

      setKeywords([...keywords, data.keyword]);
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
      const response = await fetch(`/api/keywords/${id}`, {
        method: 'DELETE',
      });

      const data = (await response.json()) as DeleteKeywordResponse;

      if ('error' in data) {
        throw new Error(data.error);
      }

      setKeywords(keywords.filter((k) => k.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : '키워드 삭제 실패');
    } finally {
      setLoading(false);
    }
  }

  async function toggleKeyword(id: string, enabled: boolean) {
    setLoadingIds((prev) => new Set(prev).add(id));
    setError(null);

    try {
      const response = await fetch(`/api/keywords/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });

      const data = (await response.json()) as PatchKeywordResponse;

      if ('error' in data) {
        throw new Error(data.error);
      }

      setKeywords(keywords.map((k) => (k.id === id ? data.keyword : k)));
    } catch (err) {
      setError(err instanceof Error ? err.message : '키워드 수정 실패');
    } finally {
      setLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function addRecommendedKeyword(kw: string) {
    setNewKeyword(kw);
    // 약간의 지연 후 자동 추가 (UX 개선)
    setTimeout(() => addKeyword(), 100);
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="h-6 w-6" />
          설정
        </h1>
        <p className="text-muted-foreground">
          관심 키워드, 소스, 알림을 관리하세요
        </p>
      </div>

      {/* 탭 */}
      <Tabs defaultValue="keywords" className="space-y-4">
        <TabsList>
          <TabsTrigger value="keywords" className="gap-2">
            <Tags className="h-4 w-4" />
            관심 키워드
          </TabsTrigger>
          <TabsTrigger value="sources" className="gap-2">
            <Globe className="h-4 w-4" />
            커스텀 소스
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2">
            <Bell className="h-4 w-4" />
            알림
          </TabsTrigger>
        </TabsList>

        {/* 관심 키워드 */}
        <TabsContent value="keywords" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>관심 키워드</CardTitle>
              <CardDescription>
                동향 서비스에서 이 키워드와 관련된 소식을 우선 표시합니다
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 에러 표시 */}
              {error && (
                <div className="bg-destructive/10 text-destructive px-4 py-2 rounded-md text-sm">
                  {error}
                </div>
              )}

              {/* 키워드 입력 */}
              <div className="flex gap-2">
                <Input
                  placeholder="키워드 입력 (예: AI aquaculture, 참돔 양식)..."
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addKeyword()}
                  disabled={loading}
                />
                <Button onClick={addKeyword} disabled={loading}>
                  <Plus className="h-4 w-4 mr-2" />
                  추가
                </Button>
              </div>

              {/* 키워드 목록 */}
              <div className="space-y-2">
                {keywords.map((keyword) => (
                  <div
                    key={keyword.id}
                    className="flex items-center justify-between p-2 rounded-md border bg-card"
                  >
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={keyword.enabled}
                        onCheckedChange={(checked) => toggleKeyword(keyword.id, checked)}
                        disabled={loadingIds.has(keyword.id) || loading}
                      />
                      <span className={keyword.enabled ? '' : 'text-muted-foreground'}>
                        {keyword.keyword}
                      </span>
                      {loadingIds.has(keyword.id) && (
                        <span className="text-xs text-muted-foreground">처리 중...</span>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeKeyword(keyword.id)}
                      disabled={loading}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                {keywords.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    추가된 키워드가 없습니다
                  </p>
                )}
              </div>

              {/* 추천 키워드 */}
              <div>
                <Label className="text-sm text-muted-foreground">추천 키워드</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {['AI aquaculture', 'eDNA fish', '기후변화 수산업', '해양보호구역', '참돔 양식'].map(
                    (kw) => (
                      <Badge
                        key={kw}
                        variant="outline"
                        className="cursor-pointer hover:bg-accent"
                        onClick={() => addRecommendedKeyword(kw)}
                      >
                        + {kw}
                      </Badge>
                    )
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 커스텀 소스 */}
        <TabsContent value="sources" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>커스텀 소스</CardTitle>
              <CardDescription>
                동향 서비스에서 수집할 추가 소스를 설정하세요
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <Construction className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>커스텀 소스 관리 기능 준비 중</p>
                <p className="text-sm mt-2">
                  RSS 피드, 웹페이지 등을 추가할 수 있습니다
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 알림 설정 */}
        <TabsContent value="notifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>알림 설정</CardTitle>
              <CardDescription>
                알림 수신 방법과 주기를 설정하세요
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>위클리 브리핑</Label>
                  <p className="text-sm text-muted-foreground">
                    매주 월요일 연구 동향 요약
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>팔로잉 알림</Label>
                  <p className="text-sm text-muted-foreground">
                    팔로우한 항목에 새 소식이 있을 때
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>신종 등록 알림</Label>
                  <p className="text-sm text-muted-foreground">
                    WoRMS에 새로운 종이 등록될 때
                  </p>
                </div>
                <Switch />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
