/**
 * 문헌정보 페이지 - 빠른 문헌 검색
 *
 * 학명/키워드로 5개 소스 통합 검색
 */

'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  FileSearch,
  Search,
  Loader2,
  ExternalLink,
  ChevronDown,
  Filter,
  Download,
  AlertCircle,
  Calendar,
  MapPin,
  Users,
} from 'lucide-react';
import type { LiteratureItem } from '@/app/services/first-record/literature';

export default function LiteraturePage() {
  // 검색 폼
  const [query, setQuery] = useState('');
  const [keywords, setKeywords] = useState('');
  const [keywordOperator, setKeywordOperator] = useState<'AND' | 'OR'>('OR');
  const [excludeKeywords, setExcludeKeywords] = useState('');
  const [yearFrom, setYearFrom] = useState<number | ''>('');
  const [yearTo, setYearTo] = useState<number | ''>('');
  const [includeKoreaKeyword, setIncludeKoreaKeyword] = useState(false);

  // 소스 선택
  const [availableSources, setAvailableSources] = useState<string[]>([]);
  const [selectedSources, setSelectedSources] = useState({
    openalex: true,
    gbif: false,
    obis: false,
    nanet: true,
    pubmed: true,
  });

  // 검색 상태
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<LiteratureItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  // 필터 상태
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'year' | 'citations' | 'relevance'>('relevance');

  // 사용 가능한 소스 확인
  useEffect(() => {
    checkAvailableSources();
  }, []);

  async function checkAvailableSources() {
    try {
      const response = await fetch('/api/first-record/literature');
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.sources) {
          setAvailableSources(data.sources);
        }
      }
    } catch (error) {
      console.error('Failed to fetch available sources:', error);
    }
  }

  // 검색 실행
  async function handleSearch() {
    if (!query.trim()) {
      setError('검색어를 입력하세요');
      return;
    }

    const sources = Object.entries(selectedSources)
      .filter(([, enabled]) => enabled)
      .map(([source]) => source);

    if (sources.length === 0) {
      setError('최소 하나의 데이터베이스를 선택하세요');
      return;
    }

    setIsSearching(true);
    setError(null);
    setResults([]);

    try {
      const keywordList = keywords
        .split('\n')
        .map(k => k.trim())
        .filter(Boolean);

      const excludeKeywordList = excludeKeywords
        .split('\n')
        .map(k => k.trim())
        .filter(Boolean);

      const response = await fetch('/api/first-record/literature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          synonyms: [query.trim()],
          options: {
            sources,
            yearFrom: yearFrom || undefined,
            yearTo: yearTo || undefined,
            maxResultsPerSource: 20,
            keywords: keywordList,
            keywordOperator,
            excludeKeywords: excludeKeywordList,
            includeKoreaKeyword,
          },
        }),
      });

      if (!response.ok) {
        throw new Error('검색 실패');
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error('검색 중 오류 발생');
      }

      setResults(data.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '검색 중 오류 발생');
    } finally {
      setIsSearching(false);
    }
  }

  // 필터링 및 정렬된 결과
  const filteredResults = results
    .filter(item => sourceFilter === 'all' || item.source === sourceFilter)
    .sort((a, b) => {
      if (sortBy === 'year') {
        return (b.year ?? 0) - (a.year ?? 0);
      }
      if (sortBy === 'citations') {
        return (b.citedByCount ?? 0) - (a.citedByCount ?? 0);
      }
      return 0; // relevance (원래 순서 유지)
    });

  // 소스별 카운트
  const sourceCounts = results.reduce((acc, item) => {
    acc[item.source] = (acc[item.source] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // 결과 다운로드
  function handleDownload() {
    const data = {
      query: query.trim(),
      timestamp: new Date().toISOString(),
      totalResults: results.length,
      results: filteredResults,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `literature_${query.replace(/\s+/g, '_')}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileSearch className="h-6 w-6" />
          문헌정보
        </h1>
        <p className="text-muted-foreground">
          학명, 키워드로 문헌을 빠르게 검색
        </p>
      </div>

      {/* 검색 폼 */}
      <Card>
        <CardHeader>
          <CardTitle>문헌 검색</CardTitle>
          <CardDescription>
            학명이나 키워드를 입력하여 5개 데이터베이스에서 문헌을 검색합니다
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* 1. 검색어 */}
          <div className="space-y-2">
            <Label>검색어 (학명, 키워드, 주제)</Label>
            <Input
              placeholder="예: Sebastes schlegelii, aquaculture Korea, fisheries management"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
          </div>

          {/* 2. 고급 옵션 */}
          <Collapsible>
            <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium hover:underline">
              <Filter className="h-4 w-4" />
              고급 검색 옵션
              <ChevronDown className="h-4 w-4" />
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-4 space-y-4">
              {/* 키워드 필터 */}
              <div className="space-y-3 p-4 border rounded-md bg-muted/30">
                <Label className="text-base font-semibold">키워드 필터</Label>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">추가 키워드 (줄바꿈으로 구분)</Label>
                    <Select
                      value={keywordOperator}
                      onValueChange={(v) => setKeywordOperator(v as 'AND' | 'OR')}
                    >
                      <SelectTrigger className="w-24 h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="OR">OR</SelectItem>
                        <SelectItem value="AND">AND</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <textarea
                    placeholder={'예:\nfirst record\ninvasive\nintroduced'}
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    className="w-full min-h-[80px] p-2 text-sm border rounded-md resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-sm">제외 키워드 (NOT)</Label>
                  <textarea
                    placeholder={'예:\nreview\nmeta-analysis'}
                    value={excludeKeywords}
                    onChange={(e) => setExcludeKeywords(e.target.value)}
                    className="w-full min-h-[60px] p-2 text-sm border rounded-md resize-none"
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="korea-kw"
                    checked={includeKoreaKeyword}
                    onCheckedChange={(checked) => setIncludeKoreaKeyword(!!checked)}
                  />
                  <label htmlFor="korea-kw" className="text-sm cursor-pointer">
                    한국 관련 키워드 자동 추가 (Korea, Korean, 한국 등)
                  </label>
                </div>
              </div>

              {/* 데이터베이스 선택 */}
              <div className="space-y-3 p-4 border rounded-md bg-muted/30">
                <Label className="text-base font-semibold">검색 대상 데이터베이스</Label>
                <div className="space-y-2">
                  {Object.entries(selectedSources).map(([source, enabled]) => {
                    const isAvailable = availableSources.length === 0 || availableSources.includes(source);
                    const isDisabled = !isAvailable;

                    return (
                      <div key={source} className="flex items-center space-x-2">
                        <Checkbox
                          id={`src-${source}`}
                          checked={enabled}
                          disabled={isDisabled}
                          onCheckedChange={(checked) =>
                            setSelectedSources({
                              ...selectedSources,
                              [source]: !!checked,
                            })
                          }
                        />
                        <label
                          htmlFor={`src-${source}`}
                          className={`text-sm ${
                            isDisabled ? 'cursor-not-allowed text-muted-foreground' : 'cursor-pointer'
                          }`}
                        >
                          <span className="font-mono uppercase">{source}</span>
                          {source === 'openalex' && ' - 현대 논문'}
                          {source === 'gbif' && ' - 표본 기록'}
                          {source === 'obis' && ' - 해양 출현'}
                          {source === 'nanet' && ' - 한국 논문'}
                          {source === 'pubmed' && ' - 생물의학'}
                          {isDisabled && (
                            <span className="ml-2 text-xs text-red-500">(API Key 필요)</span>
                          )}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 연도 범위 */}
              <div className="space-y-2">
                <Label className="text-sm">연도 범위</Label>
                <div className="flex gap-2 items-center">
                  <Input
                    type="number"
                    placeholder="시작"
                    value={yearFrom}
                    onChange={(e) => setYearFrom(e.target.value ? parseInt(e.target.value) : '')}
                    className="w-32"
                  />
                  <span>~</span>
                  <Input
                    type="number"
                    placeholder="종료"
                    value={yearTo}
                    onChange={(e) => setYearTo(e.target.value ? parseInt(e.target.value) : '')}
                    className="w-32"
                  />
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* 검색 버튼 */}
          <Button onClick={handleSearch} disabled={isSearching} className="w-full" size="lg">
            {isSearching ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                검색 중...
              </>
            ) : (
              <>
                <Search className="h-4 w-4 mr-2" />
                검색
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* 에러 메시지 */}
      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <span className="font-medium">{error}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 검색 결과 */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>검색 결과</CardTitle>
                <CardDescription>
                  총 {results.length}건 (필터링: {filteredResults.length}건)
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4 mr-2" />
                다운로드
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 필터 및 정렬 */}
            <div className="flex gap-4 items-center flex-wrap">
              {/* 소스 필터 */}
              <div className="flex gap-2 items-center">
                <Label className="text-sm">소스:</Label>
                <Select value={sourceFilter} onValueChange={setSourceFilter}>
                  <SelectTrigger className="w-32 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체 ({results.length})</SelectItem>
                    {Object.entries(sourceCounts).map(([source, count]) => (
                      <SelectItem key={source} value={source}>
                        {source.toUpperCase()} ({count})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 정렬 */}
              <div className="flex gap-2 items-center">
                <Label className="text-sm">정렬:</Label>
                <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
                  <SelectTrigger className="w-32 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="relevance">관련도</SelectItem>
                    <SelectItem value="year">최신순</SelectItem>
                    <SelectItem value="citations">인용순</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* 결과 목록 */}
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {filteredResults.map((item) => (
                <Collapsible key={item.id} className="rounded-md border">
                  <div className="p-3 space-y-2">
                    {/* 제목 및 기본 정보 */}
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium line-clamp-2">{item.title}</p>
                        <div className="flex gap-2 mt-1 text-sm text-muted-foreground flex-wrap">
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              item.source === 'nanet'
                                ? 'border-blue-500 text-blue-700 dark:text-blue-400'
                                : item.source === 'pubmed'
                                ? 'border-green-500 text-green-700 dark:text-green-400'
                                : ''
                            }`}
                          >
                            {item.source.toUpperCase()}
                          </Badge>
                          {item.year && <span>{item.year}</span>}
                          {item.citedByCount !== undefined && (
                            <span>인용 {item.citedByCount}회</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 상세 정보 토글 */}
                    <div className="flex gap-2">
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                        >
                          원문 보기
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}

                      {(item.abstract || item.locality || item.authors?.length > 0) && (
                        <CollapsibleTrigger className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                          상세 정보
                          <ChevronDown className="h-3 w-3" />
                        </CollapsibleTrigger>
                      )}
                    </div>

                    {/* Collapsible 상세 정보 */}
                    <CollapsibleContent className="pt-3 border-t space-y-2 text-sm">
                      {item.authors && item.authors.length > 0 && (
                        <div className="flex items-start gap-2">
                          <Users className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                          <div className="space-y-1 flex-1">
                            <p className="font-medium text-xs">저자</p>
                            <p className="text-muted-foreground text-xs">
                              {item.authors.slice(0, 5).join(', ')}
                              {item.authors.length > 5 && ` 외 ${item.authors.length - 5}명`}
                            </p>
                          </div>
                        </div>
                      )}

                      {item.abstract && (
                        <div className="space-y-1">
                          <p className="font-medium text-xs">초록</p>
                          <p className="text-muted-foreground text-xs line-clamp-4">
                            {item.abstract}
                          </p>
                        </div>
                      )}

                      {(item.source === 'gbif' || item.source === 'obis') && (
                        <>
                          {item.locality && (
                            <div className="flex items-start gap-2">
                              <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                              <div className="space-y-1 flex-1">
                                <p className="font-medium text-xs">채집지</p>
                                <p className="text-muted-foreground text-xs">{item.locality}</p>
                              </div>
                            </div>
                          )}

                          {item.eventDate && (
                            <div className="flex items-start gap-2">
                              <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                              <div className="space-y-1 flex-1">
                                <p className="font-medium text-xs">채집 날짜</p>
                                <p className="text-muted-foreground text-xs">{item.eventDate}</p>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
