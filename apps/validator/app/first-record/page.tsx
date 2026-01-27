/**
 * 최초기록 페이지 - Ollama 통합 4단계 탭 UI
 *
 * Tab 1: 학명 입력 + 검색 전략 선택
 * Tab 2: 문헌 검색 진행 + 결과
 * Tab 3: AI 분석 진행 + 결과
 * Tab 4: 최종 확인 + 다운로드
 */

'use client';

import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Synonym } from '@/app/types/first-record';
import {
  BookOpen,
  Search,
  Brain,
  Loader2,
  ExternalLink,
  ChevronDown,
  MapPin,
  Calendar,
  Download,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import type {
  LiteratureItemWithAnalysis,
  SearchProgress,
  LiteratureAnalysisResult,
} from '@/app/types/first-record';
import {
  buildAbstractAnalysisPrompt,
  parseAnalysisResponse,
  type AbstractAnalysisRequest,
} from '@/app/services/first-record/llm';
import { delay } from '@/app/utils/batchProcessing';
import { logger } from '@/app/utils/logger';
import { toast } from 'sonner';
import { OLLAMA_CONFIG } from '@/app/config/first-record';

// (검색 전략 프리셋 제거 - 키워드 기반 검색으로 대체)

export default function FirstRecordPage() {
  // 현재 탭 (4단계)
  const [currentTab, setCurrentTab] = useState<'input' | 'search' | 'analysis' | 'confirm'>('input');

  // Step 1: 학명 입력
  const [scientificName, setScientificName] = useState('');

  // 이명 검색 옵션
  const [skipSynonymSearch, setSkipSynonymSearch] = useState(false);

  // 키워드 설정
  const [keywords, setKeywords] = useState('');
  const [keywordOperator, setKeywordOperator] = useState<'AND' | 'OR'>('OR');
  const [excludeKeywords, setExcludeKeywords] = useState('');

  // DB 및 검색 옵션
  const [selectedDatabases, setSelectedDatabases] = useState({
    openalex: true,
    gbif: true,
    obis: true,
    nanet: true,  // 한국 논문
    pubmed: true, // 국제 생물의학 논문
  });
  const [yearFrom, setYearFrom] = useState<number | ''>('');
  const [yearTo, setYearTo] = useState<number | ''>('');
  const [maxResultsPerSource, setMaxResultsPerSource] = useState(200);
  const [includeKoreaKeyword, setIncludeKoreaKeyword] = useState(true);

  // Step 2: 검색 & 분석
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<LiteratureItemWithAnalysis[]>([]);
  const [searchProgress, setSearchProgress] = useState<SearchProgress | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Ollama 상태
  const [ollamaConnected, setOllamaConnected] = useState<boolean | null>(null);
  const [ollamaModel, setOllamaModel] = useState(OLLAMA_CONFIG.defaultModel);

  // 사용 가능한 소스 목록
  const [availableSources, setAvailableSources] = useState<string[]>([]);

  // 분석 상태
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzedCount, setAnalyzedCount] = useState(0);
  const [totalToAnalyze, setTotalToAnalyze] = useState(0);
  const [analysisResults, setAnalysisResults] = useState<Map<string, LiteratureAnalysisResult>>(new Map());

  // 초기화: Ollama + 사용 가능한 소스 확인
  useEffect(() => {
    checkOllamaConnection();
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
      logger.error('Failed to fetch available sources:', error);
    }
  }

  async function checkOllamaConnection() {
    try {
      const response = await fetch(`${OLLAMA_CONFIG.baseUrl}/api/tags`);
      if (response.ok) {
        const data = await response.json();
        setOllamaConnected(true);
        // 사용 가능한 모델 확인
        const models = data.models || [];
        const hasDefaultModel = models.some((m: { name: string }) =>
          m.name.includes(OLLAMA_CONFIG.defaultModel)
        );
        if (!hasDefaultModel && models.length > 0) {
          setOllamaModel(models[0].name);
        }
      } else {
        setOllamaConnected(false);
      }
    } catch {
      setOllamaConnected(false);
    }
  }

  // 진행 상황 폴링
  useEffect(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }

    if (!searchProgress?.sessionId || searchProgress.isComplete) {
      return;
    }

    pollingIntervalRef.current = setInterval(async () => {
      try {
        const response = await fetch(
          `/api/first-record/literature/progress/${searchProgress.sessionId}`
        );
        if (response.ok) {
          const data = await response.json();
          if (data.success && data.progress) {
            setSearchProgress(data.progress);
            if (data.progress.isComplete && pollingIntervalRef.current) {
              clearInterval(pollingIntervalRef.current);
              pollingIntervalRef.current = null;
            }
          }
        }
      } catch (error) {
        logger.error('Progress polling error:', error);
      }
    }, 500);

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [searchProgress?.sessionId, searchProgress?.isComplete]);

  // Tab 1 → Tab 2: 검색 시작
  const handleSearch = async () => {
    if (!scientificName.trim()) {
      toast.warning('학명을 입력하세요');
      return;
    }

    const selectedSources = Object.entries(selectedDatabases)
      .filter(([, enabled]) => enabled)
      .map(([source]) => source);

    if (selectedSources.length === 0) {
      toast.warning('최소 하나의 데이터베이스를 선택해주세요');
      return;
    }

    // 탭 2로 이동
    setCurrentTab('search');
    setIsSearching(true);
    setSearchResults([]);
    setSearchProgress(null);
    setAnalysisResults(new Map());

    // 낙관적 UI: 즉시 가짜 진행 상황 표시
    const optimisticProgress: SearchProgress = {
      sessionId: 'optimistic',
      sources: {},
      totalResults: 0,
      completedSources: 0,
      totalSources: selectedSources.length,
      isComplete: false,
    };

    selectedSources.forEach(source => {
      optimisticProgress.sources[source] = {
        status: 'pending',
        resultCount: 0,
        elapsed: 0,
      };
    });

    setSearchProgress(optimisticProgress);

    // 가짜 진행 애니메이션 (500ms마다 랜덤 소스 업데이트)
    const animationTimer = setInterval(() => {
      setSearchProgress(prev => {
        if (!prev || prev.sessionId !== 'optimistic') {
          clearInterval(animationTimer);
          return prev;
        }

        // 랜덤 소스 선택
        const sources = Object.keys(prev.sources);
        const randomSource = sources[Math.floor(Math.random() * sources.length)];
        const currentStatus = prev.sources[randomSource].status;

        // pending → searching으로만 변경 (completed는 실제 결과에서만)
        if (currentStatus === 'pending') {
          return {
            ...prev,
            sources: {
              ...prev.sources,
              [randomSource]: {
                status: 'searching',
                resultCount: 0,
                elapsed: 0,
              },
            },
          };
        }

        return prev;
      });
    }, 500);

    try {
      let synonyms: string[] = [scientificName.trim()];

      // Step 1: WoRMS 이명 검색 (선택적)
      if (!skipSynonymSearch) {
        const searchResponse = await fetch('/api/first-record/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scientificName: scientificName.trim(),
            options: {
              yearFrom,
              yearTo,
              includeKoreaKeyword,
            },
          }),
        });

        if (!searchResponse.ok) {
          const error = await searchResponse.json();
          throw new Error(error.error || 'WoRMS 검색 실패');
        }

        const searchData = await searchResponse.json();

        if (!searchData.success) {
          throw new Error(searchData.error || 'WoRMS에서 해당 학명을 찾을 수 없습니다.');
        }

        // 이명 목록 구성
        synonyms = [
          searchData.acceptedName,
          ...(searchData.synonyms || []).map((s: Synonym) => s.name),
        ];
      }

      // Step 2: 문헌 검색
      // 키워드 조합 처리
      const keywordList = keywords
        .split('\n')
        .map(k => k.trim())
        .filter(Boolean);

      const excludeKeywordList = excludeKeywords
        .split('\n')
        .map(k => k.trim())
        .filter(Boolean);

      const literatureResponse = await fetch('/api/first-record/literature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          synonyms,
          options: {
            yearFrom,
            yearTo,
            includeKoreaKeyword,
            sources: selectedSources,
            maxResultsPerSource,
            keywords: keywordList,
            keywordOperator,
            excludeKeywords: excludeKeywordList,
          },
        }),
      });

      if (!literatureResponse.ok) {
        throw new Error('문헌 검색 실패');
      }

      const literatureData = await literatureResponse.json();

      if (!literatureData.success) {
        throw new Error('문헌 검색 중 오류 발생');
      }

      // 애니메이션 중단
      clearInterval(animationTimer);

      // 최종 진행 상황 조회 (실제 결과로 교체)
      if (literatureData.sessionId) {
        try {
          const progressResponse = await fetch(
            `/api/first-record/literature/progress/${literatureData.sessionId}`
          );
          if (progressResponse.ok) {
            const progressData = await progressResponse.json();
            if (progressData.success && progressData.progress) {
              setSearchProgress(progressData.progress);
            }
          }
        } catch (error) {
          logger.error('Failed to fetch final progress:', error);
        }
      }

      setSearchResults(literatureData.items || []);
      setIsSearching(false);

      if (literatureData.items.length === 0) {
        toast.info('검색된 문헌이 없습니다. 검색 조건을 변경해보세요.');
        setCurrentTab('input');
      } else {
        // Tab 3 (분석)으로 이동
        setCurrentTab('analysis');

        // 검색 완료 후 자동으로 Ollama 분석 시작
        if (ollamaConnected) {
          await analyzeWithOllama(literatureData.items, synonyms);
        } else {
          toast.warning('Ollama가 연결되지 않았습니다. 분석을 건너뜁니다.');
        }
      }
    } catch (error) {
      logger.error('Search error:', error);
      clearInterval(animationTimer);
      setIsSearching(false);
      setSearchProgress(null);
      toast.error(error instanceof Error ? error.message : '검색 중 오류가 발생했습니다');
    }
  };

  // Tab 2/3 → Tab 4: 분석 완료
  async function analyzeWithOllama(
    items: LiteratureItemWithAnalysis[],
    synonyms: string[]
  ) {
    setIsAnalyzing(true);
    setAnalyzedCount(0);
    setTotalToAnalyze(items.length);

    const results = new Map<string, LiteratureAnalysisResult>();

    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      try {
        // 표본 데이터를 텍스트로 변환
        const abstractText = convertItemToText(item);

        const request: AbstractAnalysisRequest = {
          title: item.title,
          abstract: abstractText,
          year: item.year,
          scientificName: synonyms[0],
          synonyms: synonyms.slice(1),
        };

        const prompt = buildAbstractAnalysisPrompt(request);

        // Ollama API 호출
        const response = await fetch(`${OLLAMA_CONFIG.baseUrl}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModel,
            prompt: prompt,
            stream: false,
            options: OLLAMA_CONFIG.generateOptions,
          }),
        });

        if (!response.ok) {
          throw new Error(`Ollama API error: ${response.status}`);
        }

        const data = await response.json();
        const llmResponse = data.response || '';

        // 응답 파싱
        const parsed = parseAnalysisResponse(llmResponse);

        results.set(item.id, {
          isCandidate: parsed.isCandidate,
          confidence: parsed.confidence,
          hasKoreaKeyword: parsed.hasKoreaKeyword,
          hasFirstRecordKeyword: parsed.hasFirstRecordKeyword,
          detectedLocality: parsed.detectedLocality ?? undefined,
          relevantQuotes: parsed.relevantQuotes,
          reasoning: parsed.reasoning,
          processedAt: new Date(),
          modelUsed: ollamaModel,
        });

        setAnalyzedCount(i + 1);
        setAnalysisResults(new Map(results));

        // Rate limit 방지
        if (i < items.length - 1) {
          await delay(OLLAMA_CONFIG.requestDelay);
        }
      } catch (error) {
        logger.error(`[Ollama] Analysis failed for item ${item.id}:`, error);
        // 실패 시 기본 결과 추가
        results.set(item.id, {
          isCandidate: null,
          confidence: 0,
          hasKoreaKeyword: false,
          hasFirstRecordKeyword: false,
          relevantQuotes: [],
          reasoning: error instanceof Error ? error.message : 'Analysis failed',
          processedAt: new Date(),
          modelUsed: ollamaModel,
        });
      }
    }

    setIsAnalyzing(false);
    // 분석 완료 후 Tab 4로 이동
    setCurrentTab('confirm');
  }

  function convertItemToText(item: LiteratureItemWithAnalysis): string {
    if (item.source === 'gbif' || item.source === 'obis') {
      return (
        `Specimen record: ${item.title}. ` +
        `Location: ${item.locality || 'Unknown'}. ` +
        `Date: ${item.eventDate || 'Unknown'}. ` +
        (item.coordinates
          ? `Coordinates: ${item.coordinates.lat}, ${item.coordinates.lng}. `
          : '') +
        `Institution: ${item.institutionCode || 'Unknown'} ${item.catalogNumber || ''}`
      );
    }
    return item.abstract || item.title;
  }

  // 결과 다운로드 (JSON)
  const handleDownloadJson = () => {
    const data = {
      scientificName: scientificName.trim(),
      searchOptions: {
        skipSynonymSearch,
        keywords: keywords.split('\n').filter(Boolean),
        keywordOperator,
        excludeKeywords: excludeKeywords.split('\n').filter(Boolean),
        databases: selectedDatabases,
        yearFrom,
        yearTo,
        maxResultsPerSource,
        includeKoreaKeyword,
      },
      timestamp: new Date().toISOString(),
      results: searchResults.map((item) => ({
        ...item,
        analysis: analysisResults.get(item.id),
      })),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scientificName.replace(/\s+/g, '_')}_analysis_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 결과 다운로드 (Excel)
  const handleDownloadExcel = async () => {
    try {
      const response = await fetch('/api/first-record/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scientificName: scientificName.trim(),
          results: searchResults.map((item) => ({
            ...item,
            analysis: analysisResults.get(item.id),
          })),
        }),
      });

      if (!response.ok) {
        throw new Error('Excel 생성 실패');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${scientificName.replace(/\s+/g, '_')}_first_record_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      logger.error('Excel download error:', error);
      toast.error('Excel 다운로드 중 오류가 발생했습니다');
    }
  };

  // 정렬된 결과 (후보 → 신뢰도 → 연도)
  const sortedResults = [...searchResults].sort((a, b) => {
    const aAnalysis = analysisResults.get(a.id);
    const bAnalysis = analysisResults.get(b.id);

    // 1. 후보 여부
    const aCandidate = aAnalysis?.isCandidate === true ? 1 : 0;
    const bCandidate = bAnalysis?.isCandidate === true ? 1 : 0;
    if (bCandidate !== aCandidate) return bCandidate - aCandidate;

    // 2. 신뢰도
    const aConf = aAnalysis?.confidence ?? 0;
    const bConf = bAnalysis?.confidence ?? 0;
    if (Math.abs(bConf - aConf) > 0.05) return bConf - aConf;

    // 3. 연도 (오래된 순)
    return (a.year ?? 9999) - (b.year ?? 9999);
  });

  // 가장 오래된 후보
  const candidates = sortedResults.filter(
    (item) => analysisResults.get(item.id)?.isCandidate === true
  );
  const oldestCandidateYear =
    candidates.length > 0 ? Math.min(...candidates.map((c) => c.year || 9999)) : null;

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BookOpen className="h-6 w-6" />
          최초기록 문헌검색
        </h1>
        <p className="text-muted-foreground">
          학명 입력 → 문헌 검색 → AI 분석 → 최종 확인
        </p>
      </div>

      {/* Ollama 상태 */}
      {ollamaConnected === false && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Ollama가 연결되지 않았습니다</AlertTitle>
          <AlertDescription>
            <p className="mb-2">
              로컬 AI 분석을 위해 Ollama를 설치하고 실행해주세요.
            </p>
            <div className="space-y-1 text-sm">
              <p>1. 설치: <code className="bg-muted px-1 py-0.5 rounded">winget install Ollama.Ollama</code></p>
              <p>2. 모델 다운로드: <code className="bg-muted px-1 py-0.5 rounded">ollama pull qwen2.5:7b</code></p>
              <p>3. 실행: Ollama 앱 시작</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={checkOllamaConnection}
            >
              다시 확인
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {ollamaConnected === true && (
        <Alert>
          <Brain className="h-4 w-4" />
          <AlertTitle>Ollama 연결됨</AlertTitle>
          <AlertDescription>
            로컬 AI 분석 준비 완료 (모델: {ollamaModel})
          </AlertDescription>
        </Alert>
      )}

      {/* 4단계 탭 */}
      <Tabs value={currentTab} onValueChange={(v) => setCurrentTab(v as typeof currentTab)}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="input" className="flex items-center gap-2">
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">1. 학명 입력</span>
            <span className="sm:hidden">입력</span>
          </TabsTrigger>
          <TabsTrigger value="search" disabled={searchResults.length === 0 && !isSearching} className="flex items-center gap-2">
            {isSearching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <BookOpen className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">2. 문헌 검색</span>
            <span className="sm:hidden">검색</span>
          </TabsTrigger>
          <TabsTrigger value="analysis" disabled={!isAnalyzing && analysisResults.size === 0} className="flex items-center gap-2">
            {isAnalyzing ? (
              <Brain className="h-4 w-4 animate-pulse" />
            ) : (
              <Brain className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">3. AI 분석</span>
            <span className="sm:hidden">분석</span>
          </TabsTrigger>
          <TabsTrigger value="confirm" disabled={analysisResults.size === 0 || isAnalyzing} className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span className="hidden sm:inline">4. 최종 확인</span>
            <span className="sm:hidden">확인</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: 학명 입력 */}
        <TabsContent value="input">
          <Card>
            <CardHeader>
              <CardTitle>최초기록 문헌 검색</CardTitle>
              <CardDescription>
                학명과 키워드를 입력하여 최초기록 후보 문헌을 검색합니다
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 1. 학명 입력 */}
              <div className="space-y-2">
                <Label>학명 (Scientific Name)</Label>
                <Input
                  placeholder="예: Sebastes schlegelii"
                  value={scientificName}
                  onChange={(e) => setScientificName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />

                {/* 이명 검색 건너뛰기 옵션 */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="skip-synonym"
                    checked={skipSynonymSearch}
                    onCheckedChange={(checked) => setSkipSynonymSearch(!!checked)}
                  />
                  <label htmlFor="skip-synonym" className="text-sm cursor-pointer text-muted-foreground">
                    이명 검색 건너뛰기 (학명만으로 검색)
                  </label>
                </div>
              </div>

              {/* 2. 키워드 조합 */}
              <div className="space-y-3 p-4 border rounded-md bg-muted/30">
                <Label className="text-base font-semibold">검색 키워드</Label>

                {/* 추가 키워드 */}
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
                    placeholder={'예:\nfirst record\ninvasive\nintroduced\nnon-native'}
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    className="w-full min-h-[100px] p-2 text-sm border rounded-md resize-none"
                  />
                  <p className="text-xs text-muted-foreground">
                    {keywordOperator === 'OR'
                      ? '키워드 중 하나라도 포함된 문헌을 검색합니다'
                      : '모든 키워드가 포함된 문헌만 검색합니다'}
                  </p>
                </div>

                {/* 제외 키워드 */}
                <div className="space-y-2">
                  <Label className="text-sm">제외 키워드 (NOT, 줄바꿈으로 구분)</Label>
                  <textarea
                    placeholder={'예:\nreview\nmeta-analysis'}
                    value={excludeKeywords}
                    onChange={(e) => setExcludeKeywords(e.target.value)}
                    className="w-full min-h-[60px] p-2 text-sm border rounded-md resize-none"
                  />
                  <p className="text-xs text-muted-foreground">
                    이 키워드가 포함된 문헌은 제외됩니다
                  </p>
                </div>

                {/* 한국 키워드 */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="korea-keywords"
                    checked={includeKoreaKeyword}
                    onCheckedChange={(checked) => setIncludeKoreaKeyword(!!checked)}
                  />
                  <label htmlFor="korea-keywords" className="text-sm cursor-pointer">
                    한국 관련 키워드 자동 추가 (Korea, Korean, 한국 등)
                  </label>
                </div>
              </div>

              {/* 3. 데이터베이스 선택 */}
              <div className="space-y-3 p-4 border rounded-md bg-muted/30">
                <Label className="text-base font-semibold">검색 대상 데이터베이스</Label>
                <div className="space-y-2">
                  {Object.entries(selectedDatabases).map(([db, enabled]) => {
                    const isAvailable = availableSources.length === 0 || availableSources.includes(db);
                    const isDisabled = !isAvailable;

                    return (
                      <div key={db} className="flex items-center space-x-2">
                        <Checkbox
                          id={`db-${db}`}
                          checked={enabled}
                          disabled={isDisabled}
                          onCheckedChange={(checked) =>
                            setSelectedDatabases({
                              ...selectedDatabases,
                              [db]: !!checked,
                            })
                          }
                        />
                        <label
                          htmlFor={`db-${db}`}
                          className={`text-sm ${
                            isDisabled ? 'cursor-not-allowed text-muted-foreground' : 'cursor-pointer'
                          }`}
                        >
                          <span className="font-mono uppercase">{db}</span>
                          {db === 'openalex' && ' - 현대 논문 (2.5억+건, 초록 포함)'}
                          {db === 'gbif' && ' - 표본 기록 (21억+건, 채집 날짜/위치)'}
                          {db === 'obis' && ' - 해양 출현 기록 (1억+건)'}
                          {db === 'nanet' && ' - 한국 국회도서관 논문 (학위논문, 학술지)'}
                          {db === 'pubmed' && ' - 생물의학 논문 (NCBI, 초록 포함)'}
                          {isDisabled && (
                            <span className="ml-2 text-xs text-red-500">(API Key 필요)</span>
                          )}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. 검색 옵션 */}
              <div className="space-y-3 p-4 border rounded-md bg-muted/30">
                <Label className="text-base font-semibold">검색 옵션</Label>

                {/* 연도 범위 */}
                <div className="space-y-2">
                  <Label className="text-sm">연도 범위</Label>
                  <div className="flex gap-2 items-center">
                    <Input
                      type="number"
                      placeholder="시작 연도"
                      value={yearFrom}
                      onChange={(e) =>
                        setYearFrom(e.target.value ? parseInt(e.target.value) : '')
                      }
                      className="w-32"
                    />
                    <span>~</span>
                    <Input
                      type="number"
                      placeholder="종료 연도"
                      value={yearTo}
                      onChange={(e) =>
                        setYearTo(e.target.value ? parseInt(e.target.value) : '')
                      }
                      className="w-32"
                    />
                  </div>
                </div>

                {/* 최대 결과 수 */}
                <div className="space-y-2">
                  <Label className="text-sm">DB당 최대 결과 수</Label>
                  <Input
                    type="number"
                    value={maxResultsPerSource}
                    onChange={(e) =>
                      setMaxResultsPerSource(parseInt(e.target.value) || 100)
                    }
                    className="w-32"
                  />
                </div>
              </div>

              <Button onClick={handleSearch} disabled={isSearching} className="w-full" size="lg">
                {isSearching ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    검색 중...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4 mr-2" />
                    검색 및 분석 시작
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: 문헌 검색 */}
        <TabsContent value="search">
          {isSearching && searchProgress ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  검색 진행 중
                </CardTitle>
                {searchProgress.sessionId === 'optimistic' && (
                  <CardDescription className="text-xs">
                    실시간 진행 상황 표시 • 완료 후 정확한 결과로 업데이트됩니다
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {!searchProgress.isComplete && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">데이터베이스별 검색 진행:</p>
                    {Object.entries(searchProgress.sources).map(([source, progress]) => (
                      <div key={source} className="flex items-center gap-3">
                        <div className="w-20 text-xs font-mono uppercase text-muted-foreground">
                          {source}
                        </div>
                        <div className="flex-1">
                          <Progress
                            value={
                              progress.status === 'completed'
                                ? 100
                                : progress.status === 'searching'
                                ? 50
                                : 0
                            }
                            className={`h-2 ${
                              progress.status === 'searching' && searchProgress.sessionId === 'optimistic'
                                ? 'animate-pulse'
                                : ''
                            }`}
                          />
                        </div>
                        <div className="w-16 text-xs text-right">
                          {progress.status === 'completed' && (
                            <span className="text-green-600">{progress.resultCount}건</span>
                          )}
                          {progress.status === 'searching' && (
                            <span className="text-blue-600">검색중</span>
                          )}
                          {progress.status === 'error' && (
                            <span className="text-red-600">실패</span>
                          )}
                          {progress.status === 'pending' && (
                            <span className="text-gray-400">대기</span>
                          )}
                        </div>
                      </div>
                    ))}
                    <p className="text-xs text-muted-foreground pt-2">
                      {searchProgress.completedSources} / {searchProgress.totalSources} 완료
                    </p>
                  </div>
                )}

                {searchProgress.isComplete && (
                  <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg">
                    <p className="text-sm font-medium text-green-900 dark:text-green-100 mb-2">
                      ✓ 검색 완료!
                    </p>
                    <div className="space-y-1 text-xs text-green-800 dark:text-green-200">
                      {Object.entries(searchProgress.sources).map(([source, progress]) => (
                        <div key={source} className="flex justify-between">
                          <span className="font-mono uppercase">{source}:</span>
                          <span>
                            {progress.status === 'error' ? (
                              <span className="text-red-600">실패</span>
                            ) : (
                              <>
                                {progress.resultCount}건 ({progress.elapsed.toFixed(2)}초)
                              </>
                            )}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-2 border-t border-green-200 dark:border-green-800 font-medium">
                        <span>전체:</span>
                        <span>{searchProgress.totalResults}건</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : searchResults.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>검색 완료</CardTitle>
                <CardDescription>{searchResults.length}건의 문헌을 찾았습니다</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  분석 탭으로 이동하여 AI 분석 결과를 확인하세요
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                검색을 시작하려면 학명 입력 탭으로 돌아가세요
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab 3: AI 분석 */}
        <TabsContent value="analysis">
          {isAnalyzing ? (
            <Card>
              <CardHeader>
                <CardTitle>로컬 AI 분석 중</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center py-8">
                  <Brain className="h-12 w-12 animate-pulse mx-auto mb-4 text-primary" />
                  <p className="text-sm font-medium mb-2">Ollama로 문헌 분석 중...</p>
                  <Progress value={(analyzedCount / totalToAnalyze) * 100} className="w-64 mx-auto" />
                  <p className="text-xs text-muted-foreground mt-2">
                    {analyzedCount} / {totalToAnalyze} 완료
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : analysisResults.size > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>분석 완료</CardTitle>
                <CardDescription>
                  {candidates.length > 0 && `${candidates.length}건의 후보를 발견했습니다`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  최종 확인 탭으로 이동하여 전체 결과를 확인하세요
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                분석을 시작하려면 먼저 문헌을 검색하세요
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab 4: 최종 확인 */}
        <TabsContent value="confirm">
          {searchResults.length > 0 && !isSearching && !isAnalyzing ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>분석 결과</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{searchResults.length}건</Badge>
                    {candidates.length > 0 && (
                      <Badge className="bg-red-500 text-white">
                        후보 {candidates.length}건
                      </Badge>
                    )}
                    <Button variant="outline" size="sm" onClick={handleDownloadExcel}>
                      <Download className="h-4 w-4 mr-2" />
                      Excel
                    </Button>
                    <Button variant="ghost" size="sm" onClick={handleDownloadJson}>
                      JSON
                    </Button>
                  </div>
                </CardTitle>
                <CardDescription>
                  최초기록 후보가 먼저 표시됩니다
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 max-h-[600px] overflow-y-auto">
                {sortedResults.map((item) => {
                  const analysis = analysisResults.get(item.id);
                  const isCandidate = analysis?.isCandidate === true;
                  const isOldestCandidate =
                    isCandidate && item.year === oldestCandidateYear;

                  return (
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
                          {isOldestCandidate && (
                            <Badge className="bg-red-500 text-white flex-shrink-0">
                              ⭐ 유력 최초기록
                            </Badge>
                          )}
                          {isCandidate && !isOldestCandidate && (
                            <Badge variant="destructive" className="flex-shrink-0">
                              후보
                            </Badge>
                          )}
                        </div>

                        {/* 분석 결과 */}
                        {analysis && (
                          <div className="p-2 bg-muted/50 rounded text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-medium">AI 분석:</span>
                              <span className="text-muted-foreground">
                                신뢰도 {(analysis.confidence * 100).toFixed(0)}%
                              </span>
                            </div>
                            <p className="text-muted-foreground">{analysis.reasoning}</p>
                            {analysis.relevantQuotes.length > 0 && (
                              <p className="italic text-muted-foreground">
                                "{analysis.relevantQuotes[0]}"
                              </p>
                            )}
                            {analysis.detectedLocality && (
                              <p className="text-muted-foreground">
                                📍 {analysis.detectedLocality}
                              </p>
                            )}
                          </div>
                        )}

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

                          {(item.abstract ||
                            item.locality ||
                            item.coordinates ||
                            item.eventDate ||
                            item.authors?.length > 0) && (
                            <CollapsibleTrigger className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                              상세 정보
                              <ChevronDown className="h-3 w-3" />
                            </CollapsibleTrigger>
                          )}
                        </div>

                        {/* Collapsible 상세 정보 */}
                        <CollapsibleContent className="pt-3 border-t space-y-2 text-sm">
                          {item.authors && item.authors.length > 0 && (
                            <div className="space-y-1">
                              <p className="font-medium text-xs">저자</p>
                              <p className="text-muted-foreground text-xs">
                                {item.authors.slice(0, 5).join(', ')}
                                {item.authors.length > 5 &&
                                  ` 외 ${item.authors.length - 5}명`}
                              </p>
                            </div>
                          )}

                          {item.source === 'openalex' && item.abstract && (
                            <div className="space-y-1">
                              <p className="font-medium text-xs">초록</p>
                              <p className="text-muted-foreground text-xs line-clamp-3">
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
                                    <p className="text-muted-foreground text-xs">
                                      {item.locality}
                                    </p>
                                  </div>
                                </div>
                              )}

                              {item.coordinates && (
                                <div className="space-y-1">
                                  <p className="font-medium text-xs">좌표</p>
                                  <p className="text-muted-foreground text-xs">
                                    {item.coordinates.lat.toFixed(4)},{' '}
                                    {item.coordinates.lng.toFixed(4)}
                                  </p>
                                </div>
                              )}

                              {item.eventDate && (
                                <div className="flex items-start gap-2">
                                  <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                                  <div className="space-y-1 flex-1">
                                    <p className="font-medium text-xs">채집 날짜</p>
                                    <p className="text-muted-foreground text-xs">
                                      {item.eventDate}
                                    </p>
                                  </div>
                                </div>
                              )}

                              {item.institutionCode && (
                                <div className="space-y-1">
                                  <p className="font-medium text-xs">소장 기관</p>
                                  <p className="text-muted-foreground text-xs">
                                    {item.institutionCode}
                                    {item.catalogNumber && ` - ${item.catalogNumber}`}
                                  </p>
                                </div>
                              )}
                            </>
                          )}
                        </CollapsibleContent>
                      </div>
                    </Collapsible>
                  );
                })}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                분석을 완료하면 결과가 여기에 표시됩니다
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
