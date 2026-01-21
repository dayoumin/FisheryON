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
  Mail,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { Keyword } from '@/app/db';
import type {
  GetKeywordsResponse,
  PostKeywordResponse,
  DeleteKeywordResponse,
  PatchKeywordResponse,
} from '@/app/types/api';
import type { EmailSubscription } from '@/app/db/schema';

export default function SettingsPage() {
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  // Email subscription state
  const [emailSubscription, setEmailSubscription] = useState<EmailSubscription | null>(null);
  const [subscriptionEmail, setSubscriptionEmail] = useState('');
  const [subscriptionFrequency, setSubscriptionFrequency] = useState<'daily' | 'weekly'>('weekly');
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);

  // 키워드 및 구독 정보 로드
  useEffect(() => {
    loadKeywords();
    loadSubscription();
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

  // 이메일 구독 관리
  async function loadSubscription() {
    try {
      // TODO: userId를 실제 인증에서 가져오기
      const userId = 'temp-user-id';
      const response = await fetch(`/api/subscriptions?userId=${userId}`);
      const data = await response.json();

      if (data.success && data.subscriptions.length > 0) {
        const sub = data.subscriptions[0];
        setEmailSubscription(sub);
        setSubscriptionEmail(sub.email);
        setSubscriptionFrequency(sub.frequency as 'daily' | 'weekly');
      }
    } catch (err) {
      console.error('Failed to load subscription:', err);
    }
  }

  async function saveSubscription() {
    setSubscriptionLoading(true);
    setError(null);

    try {
      // TODO: userId를 실제 인증에서 가져오기
      const userId = 'temp-user-id';

      const enabledKeywords = keywords.filter((k) => k.enabled).map((k) => k.keyword);

      const response = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          email: subscriptionEmail,
          frequency: subscriptionFrequency,
          customKeywords: enabledKeywords,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setEmailSubscription(data.subscription);
        setError(null);
        alert('구독이 설정되었습니다!');
      } else {
        throw new Error(data.error || 'Failed to save subscription');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '구독 설정 실패');
    } finally {
      setSubscriptionLoading(false);
    }
  }

  async function cancelSubscription() {
    if (!confirm('이메일 구독을 취소하시겠습니까?')) return;

    setSubscriptionLoading(true);
    setError(null);

    try {
      // TODO: userId를 실제 인증에서 가져오기
      const userId = 'temp-user-id';

      const response = await fetch(`/api/subscriptions?userId=${userId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (data.success) {
        setEmailSubscription(null);
        setSubscriptionEmail('');
        alert('구독이 취소되었습니다');
      } else {
        throw new Error(data.error || 'Failed to cancel subscription');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '구독 취소 실패');
    } finally {
      setSubscriptionLoading(false);
    }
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
          {/* 이메일 구독 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                이메일 구독
              </CardTitle>
              <CardDescription>
                관심 키워드의 최신 연구 동향을 이메일로 받아보세요
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 이메일 입력 */}
              <div className="space-y-2">
                <Label htmlFor="subscription-email">이메일 주소</Label>
                <Input
                  id="subscription-email"
                  type="email"
                  placeholder="your.email@example.com"
                  value={subscriptionEmail}
                  onChange={(e) => setSubscriptionEmail(e.target.value)}
                />
              </div>

              {/* 주기 선택 */}
              <div className="space-y-2">
                <Label>발송 주기</Label>
                <RadioGroup value={subscriptionFrequency} onValueChange={(v) => setSubscriptionFrequency(v as 'daily' | 'weekly')}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="daily" id="daily" />
                    <Label htmlFor="daily" className="font-normal cursor-pointer">
                      매일 (오전 9시)
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="weekly" id="weekly" />
                    <Label htmlFor="weekly" className="font-normal cursor-pointer">
                      주간 (매주 월요일 오전 9시)
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              {/* 키워드 미리보기 */}
              <div className="space-y-2">
                <Label>구독 키워드</Label>
                <div className="flex flex-wrap gap-2">
                  {keywords.filter((k) => k.enabled).length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      활성화된 관심 키워드가 없습니다. 관심 키워드 탭에서 추가하세요.
                    </p>
                  ) : (
                    keywords
                      .filter((k) => k.enabled)
                      .map((k) => (
                        <Badge key={k.id} variant="secondary">
                          {k.keyword}
                        </Badge>
                      ))
                  )}
                </div>
              </div>

              {/* 구독 상태 */}
              {emailSubscription && emailSubscription.enabled && (
                <div className="bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 rounded-md p-3">
                  <p className="text-sm text-emerald-800 dark:text-emerald-200">
                    ✓ 구독 중: {emailSubscription.email} ({emailSubscription.frequency === 'daily' ? '매일' : '주간'})
                  </p>
                  {emailSubscription.lastSentAt && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                      마지막 발송: {new Date(emailSubscription.lastSentAt).toLocaleString('ko-KR')}
                    </p>
                  )}
                </div>
              )}

              {/* 버튼 */}
              <div className="flex gap-2">
                <Button
                  onClick={saveSubscription}
                  disabled={subscriptionLoading || !subscriptionEmail}
                  className="flex-1"
                >
                  {subscriptionLoading ? '저장 중...' : emailSubscription ? '구독 수정' : '구독하기'}
                </Button>
                {emailSubscription && emailSubscription.enabled && (
                  <Button
                    onClick={cancelSubscription}
                    disabled={subscriptionLoading}
                    variant="outline"
                  >
                    구독 취소
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 앱 내 알림 */}
          <Card>
            <CardHeader>
              <CardTitle>앱 내 알림</CardTitle>
              <CardDescription>
                앱에서 받을 알림을 설정하세요
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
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
