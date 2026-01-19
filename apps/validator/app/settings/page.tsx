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
import { useState } from 'react';

export default function SettingsPage() {
  const [keywords, setKeywords] = useState<string[]>(['어류분류', '해양생태']);
  const [newKeyword, setNewKeyword] = useState('');

  const addKeyword = () => {
    if (newKeyword.trim() && !keywords.includes(newKeyword.trim())) {
      setKeywords([...keywords, newKeyword.trim()]);
      setNewKeyword('');
    }
  };

  const removeKeyword = (keyword: string) => {
    setKeywords(keywords.filter((k) => k !== keyword));
  };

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
              {/* 키워드 입력 */}
              <div className="flex gap-2">
                <Input
                  placeholder="키워드 입력..."
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addKeyword()}
                />
                <Button onClick={addKeyword}>
                  <Plus className="h-4 w-4 mr-2" />
                  추가
                </Button>
              </div>

              {/* 키워드 목록 */}
              <div className="flex flex-wrap gap-2">
                {keywords.map((keyword) => (
                  <Badge key={keyword} variant="secondary" className="gap-1 pr-1">
                    {keyword}
                    <button
                      onClick={() => removeKeyword(keyword)}
                      className="ml-1 hover:bg-muted rounded-full p-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                {keywords.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    추가된 키워드가 없습니다
                  </p>
                )}
              </div>

              {/* 추천 키워드 */}
              <div>
                <Label className="text-sm text-muted-foreground">추천 키워드</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {['AI 양식', '기후변화', 'eDNA', '신종', '해양보호구역'].map((kw) => (
                    <Badge
                      key={kw}
                      variant="outline"
                      className="cursor-pointer hover:bg-accent"
                      onClick={() => {
                        if (!keywords.includes(kw)) {
                          setKeywords([...keywords, kw]);
                        }
                      }}
                    >
                      + {kw}
                    </Badge>
                  ))}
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
