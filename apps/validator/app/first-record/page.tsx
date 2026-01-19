'use client';

import { useState, useCallback, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  BookOpen,
  Search,
  FileSpreadsheet,
  ExternalLink,
  ChevronDown,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Upload,
  RotateCcw,
  Copy,
  Library,
  FileText,
} from 'lucide-react';
import type { BatchItemWithLiterature, LiteratureItem } from '@/app/types/first-record';

type BatchItemStatus = 'pending' | 'processing' | 'completed' | 'error';
type LiteratureStatus = 'idle' | 'searching' | 'completed' | 'error';

export default function FirstRecordPage() {
  // 상태 관리
  const [items, setItems] = useState<BatchItemWithLiterature[]>([]);
  const [status, setStatus] = useState<'idle' | 'running' | 'completed'>('idle');
  const [manualInput, setManualInput] = useState('');
  const [includeKoreaKeywords, setIncludeKoreaKeywords] = useState(true);
  const [yearFrom, setYearFrom] = useState('');
  const [yearTo, setYearTo] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const completed = items.filter(i => i.status === 'completed').length;
  const hasItems = items.length > 0;

  // 파일 업로드 핸들러
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    const lines = text.split('\n')
      .map(line => line.split(',')[0]?.trim() || line.trim())
      .filter(line => line && !line.toLowerCase().includes('scientific'));

    if (lines.length === 0) {
      alert('파일에서 학명을 찾을 수 없습니다.');
      return;
    }

    setItems(lines.map((name, i) => ({
      id: `file-${i}-${Date.now()}`,
      inputName: name,
      status: 'pending' as BatchItemStatus,
    })));
    setStatus('idle');

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 수동 입력 추가
  const handleAdd = () => {
    const names = manualInput.split('\n').map(n => n.trim()).filter(Boolean);
    if (!names.length) return;

    setItems(prev => [
      ...prev,
      ...names.map((name, i) => ({
        id: `manual-${i}-${Date.now()}`,
        inputName: name,
        status: 'pending' as BatchItemStatus,
      }))
    ]);
    setManualInput('');
  };

  // 검색 실행
  const runSearch = useCallback(async () => {
    if (!items.length) return;
    abortRef.current = new AbortController();
    setStatus('running');

    for (const item of items.filter(i => i.status === 'pending')) {
      if (abortRef.current.signal.aborted) break;

      setItems(prev => prev.map(i =>
        i.id === item.id ? { ...i, status: 'processing' as BatchItemStatus } : i
      ));

      try {
        const res = await fetch('/api/first-record/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scientificName: item.inputName,
            options: {
              yearFrom: yearFrom ? parseInt(yearFrom) : undefined,
              yearTo: yearTo ? parseInt(yearTo) : undefined,
              includeKoreaKeywords,
            }
          }),
        });

        if (res.status === 429) {
          setItems(prev => prev.map(i =>
            i.id === item.id ? {
              ...i,
              status: 'error' as BatchItemStatus,
              error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.'
            } : i
          ));
          await new Promise(r => setTimeout(r, 3000));
          continue;
        }

        const data = await res.json();

        setItems(prev => prev.map(i =>
          i.id === item.id ? {
            ...i,
            status: data.success ? 'completed' as BatchItemStatus : 'error' as BatchItemStatus,
            acceptedName: data.acceptedName,
            aphiaId: data.aphiaId,
            synonymCount: data.synonyms?.length,
            synonyms: data.synonyms,
            searchUrls: data.searchUrls,
            error: data.error,
          } : i
        ));
      } catch {
        setItems(prev => prev.map(i =>
          i.id === item.id ? { ...i, status: 'error' as BatchItemStatus, error: '네트워크 오류' } : i
        ));
      }

      await new Promise(r => setTimeout(r, 500));
    }
    setStatus('completed');
  }, [items, yearFrom, yearTo, includeKoreaKeywords]);

  // 초기화
  const reset = () => {
    abortRef.current?.abort();
    setItems([]);
    setStatus('idle');
  };

  // 클립보드 복사
  const copyToClipboard = async () => {
    const completedItems = items.filter(i => i.status === 'completed');
    if (!completedItems.length) return;

    const text = completedItems.map(item => {
      const synonymNames = item.synonyms?.map(s => s.name).join(', ') || '';
      return `${item.inputName}\t${item.acceptedName || ''}\t${item.aphiaId || ''}\t${synonymNames}`;
    }).join('\n');

    const header = '입력학명\t유효학명\tAphiaID\t이명목록';
    await navigator.clipboard.writeText(header + '\n' + text);
    alert('클립보드에 복사되었습니다.');
  };

  // 문헌 검색
  const searchLiterature = useCallback(async (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    if (!item?.synonyms || item.synonyms.length === 0) return;

    // 상태 업데이트: 검색 시작
    setItems(prev => prev.map(i =>
      i.id === itemId ? { ...i, literatureStatus: 'searching' as LiteratureStatus } : i
    ));

    try {
      // 검색할 학명 목록 (유효명 + 이명)
      const synonymNames = [
        item.acceptedName || item.inputName,
        ...item.synonyms.map(s => s.name)
      ];

      const res = await fetch('/api/first-record/literature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          synonyms: synonymNames,
          options: {
            yearFrom: yearFrom ? parseInt(yearFrom) : undefined,
            yearTo: yearTo ? parseInt(yearTo) : undefined,
            includeKoreaKeyword: includeKoreaKeywords,
            maxResultsPerSource: 20,
          }
        }),
      });

      const data = await res.json();

      if (data.success) {
        setItems(prev => prev.map(i =>
          i.id === itemId ? {
            ...i,
            literatureStatus: 'completed' as LiteratureStatus,
            literature: data.items,
          } : i
        ));
      } else {
        throw new Error(data.error || '검색 실패');
      }
    } catch (error) {
      setItems(prev => prev.map(i =>
        i.id === itemId ? {
          ...i,
          literatureStatus: 'error' as LiteratureStatus,
          literatureError: error instanceof Error ? error.message : '검색 중 오류 발생',
        } : i
      ));
    }
  }, [items, yearFrom, yearTo, includeKoreaKeywords]);

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BookOpen className="h-6 w-6" />
          최초기록
        </h1>
        <p className="text-muted-foreground">
          한국 최초 서식 기록 문헌 검색을 위한 이명 추출 및 검색 URL 생성
        </p>
      </div>

      {/* 1. 입력 영역 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-5 w-5" />
            학명 입력
          </CardTitle>
          <CardDescription>
            파일을 업로드하거나 학명을 직접 입력하세요
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 파일 업로드 */}
          <div>
            <Label htmlFor="file-upload">파일 업로드 (CSV, TXT)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="file-upload"
                type="file"
                accept=".csv,.txt,.xlsx"
                ref={fileInputRef}
                onChange={handleFileUpload}
                disabled={status === 'running'}
                className="flex-1"
              />
            </div>
          </div>

          {/* 수동 입력 */}
          <div>
            <Label htmlFor="manual-input">직접 입력 (줄바꿈으로 구분)</Label>
            <div className="flex gap-2 mt-1">
              <Textarea
                id="manual-input"
                placeholder="Sebastes schlegelii&#10;Pagrus major&#10;..."
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                disabled={status === 'running'}
                rows={3}
                className="flex-1"
              />
              <Button
                onClick={handleAdd}
                disabled={!manualInput.trim() || status === 'running'}
                variant="outline"
              >
                <Upload className="h-4 w-4 mr-2" />
                추가
              </Button>
            </div>
          </div>

          {/* 검색 옵션 */}
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2">
                <ChevronDown className="h-4 w-4" />
                검색 옵션
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-4 space-y-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="korea-keywords"
                  checked={includeKoreaKeywords}
                  onCheckedChange={(checked) => setIncludeKoreaKeywords(!!checked)}
                />
                <Label htmlFor="korea-keywords" className="text-sm">
                  한국 관련 키워드 포함 (Korea, 조선, 朝鮮, Busan, Jeju 등)
                </Label>
              </div>
              <div className="flex gap-4">
                <div className="flex-1">
                  <Label htmlFor="year-from" className="text-sm">검색 시작 연도</Label>
                  <Input
                    id="year-from"
                    type="number"
                    placeholder="1800"
                    value={yearFrom}
                    onChange={(e) => setYearFrom(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div className="flex-1">
                  <Label htmlFor="year-to" className="text-sm">검색 종료 연도</Label>
                  <Input
                    id="year-to"
                    type="number"
                    placeholder="2026"
                    value={yearTo}
                    onChange={(e) => setYearTo(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {/* 2. 학명 목록 및 검색 */}
      {hasItems && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                <Search className="h-5 w-5" />
                학명 목록 ({completed}/{items.length})
              </span>
              <div className="flex gap-2">
                {status === 'idle' && (
                  <Button onClick={runSearch} size="sm">
                    <Search className="h-4 w-4 mr-2" />
                    이명 검색 시작
                  </Button>
                )}
                {status === 'running' && (
                  <Button onClick={() => abortRef.current?.abort()} size="sm" variant="destructive">
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    중단
                  </Button>
                )}
                {status === 'completed' && (
                  <>
                    <Button onClick={copyToClipboard} size="sm" variant="outline">
                      <Copy className="h-4 w-4 mr-2" />
                      복사
                    </Button>
                    <Button onClick={reset} size="sm" variant="outline">
                      <RotateCcw className="h-4 w-4 mr-2" />
                      초기화
                    </Button>
                  </>
                )}
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {items.map((item) => (
                <BatchItemCard
                  key={item.id}
                  item={item}
                  onSearchLiterature={searchLiterature}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. 빈 상태 */}
      {!hasItems && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <FileSpreadsheet className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="font-medium">학명을 입력하세요</p>
            <p className="text-sm mt-2">
              파일을 업로드하거나 학명을 직접 입력하면<br />
              WoRMS에서 이명을 추출하고 검색 URL을 생성합니다.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// 배치 아이템 카드 컴포넌트
function BatchItemCard({
  item,
  onSearchLiterature,
}: {
  item: BatchItemWithLiterature;
  onSearchLiterature: (itemId: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [showLiterature, setShowLiterature] = useState(false);

  const statusIcon = {
    pending: null,
    processing: <Loader2 className="h-4 w-4 animate-spin text-primary" />,
    completed: <CheckCircle2 className="h-4 w-4 text-green-500" />,
    error: <AlertCircle className="h-4 w-4 text-destructive" />,
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="border rounded-lg p-3">
        <CollapsibleTrigger asChild>
          <button className="w-full flex items-center justify-between text-left">
            <div className="flex items-center gap-3">
              {statusIcon[item.status]}
              <div>
                <span className="font-medium">{item.inputName}</span>
                {item.acceptedName && item.acceptedName !== item.inputName && (
                  <span className="text-muted-foreground ml-2">
                    → {item.acceptedName}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {item.synonymCount !== undefined && (
                <Badge variant="secondary">{item.synonymCount} 이명</Badge>
              )}
              {item.literature && item.literature.length > 0 && (
                <Badge variant="outline" className="bg-blue-50">
                  {item.literature.length} 문헌
                </Badge>
              )}
              {item.error && (
                <Badge variant="destructive">오류</Badge>
              )}
              <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </div>
          </button>
        </CollapsibleTrigger>

        <CollapsibleContent>
          {item.error && (
            <p className="mt-2 text-sm text-destructive">{item.error}</p>
          )}

          {/* 문헌 검색 버튼 */}
          {item.status === 'completed' && item.synonyms && item.synonyms.length > 0 && (
            <div className="mt-4 flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onSearchLiterature(item.id);
                }}
                disabled={item.literatureStatus === 'searching'}
              >
                {item.literatureStatus === 'searching' ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    문헌 검색 중...
                  </>
                ) : (
                  <>
                    <Library className="h-4 w-4 mr-2" />
                    OpenAlex 문헌 검색
                  </>
                )}
              </Button>
              {item.literatureStatus === 'completed' && item.literature && (
                <span className="text-sm text-muted-foreground">
                  {item.literature.length}건 발견
                </span>
              )}
            </div>
          )}

          {/* 문헌 검색 오류 */}
          {item.literatureError && (
            <p className="mt-2 text-sm text-destructive">{item.literatureError}</p>
          )}

          {/* 문헌 검색 결과 */}
          {item.literature && item.literature.length > 0 && (
            <div className="mt-4">
              <Collapsible open={showLiterature} onOpenChange={setShowLiterature}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 mb-2">
                    <ChevronDown className={`h-4 w-4 transition-transform ${showLiterature ? 'rotate-180' : ''}`} />
                    문헌 목록 ({item.literature.length}건)
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {item.literature.map((lit) => (
                      <LiteratureCard key={lit.id} item={lit} />
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          )}

          {item.status === 'completed' && item.searchUrls && (
            <div className="mt-4 space-y-3">
              <p className="text-sm font-medium">검색 URL (클릭하여 열기):</p>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {item.searchUrls.map((url, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <span className="w-48 truncate font-mono text-xs">{url.name}</span>
                    <a
                      href={url.scholar}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center gap-1"
                    >
                      Scholar <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={url.kci}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center gap-1"
                    >
                      KCI <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {item.status === 'completed' && item.synonyms && item.synonyms.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium mb-2">이명 목록:</p>
              <div className="flex flex-wrap gap-1">
                {item.synonyms.map((syn, i) => (
                  <Badge key={i} variant="outline" className="text-xs">
                    {syn.name}
                    {syn.year && <span className="ml-1 text-muted-foreground">{syn.year}</span>}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

// 문헌 카드 컴포넌트
function LiteratureCard({ item }: { item: LiteratureItem }) {
  const [showAbstract, setShowAbstract] = useState(false);

  return (
    <div className="border rounded-lg p-3 bg-muted/30">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-primary hover:underline line-clamp-2"
          >
            {item.title}
          </a>
          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
            {item.year && <span>{item.year}년</span>}
            {item.journal && (
              <>
                <span>·</span>
                <span className="truncate max-w-[200px]">{item.journal}</span>
              </>
            )}
            {item.citedByCount !== undefined && item.citedByCount > 0 && (
              <>
                <span>·</span>
                <span>인용 {item.citedByCount}</span>
              </>
            )}
          </div>
          {item.authors.length > 0 && (
            <p className="text-xs text-muted-foreground mt-1 truncate">
              {item.authors.slice(0, 3).join(', ')}
              {item.authors.length > 3 && ` 외 ${item.authors.length - 3}명`}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Badge variant="outline" className="text-xs shrink-0">
            {item.source === 'openalex' ? 'OpenAlex' : 'RISS'}
          </Badge>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1 hover:bg-muted rounded"
          >
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* 초록 */}
      {item.abstract && (
        <div className="mt-2">
          <button
            onClick={() => setShowAbstract(!showAbstract)}
            className="text-xs text-primary hover:underline flex items-center gap-1"
          >
            <FileText className="h-3 w-3" />
            {showAbstract ? '초록 접기' : '초록 보기'}
          </button>
          {showAbstract && (
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed bg-background p-2 rounded border">
              {item.abstract.length > 500
                ? item.abstract.substring(0, 500) + '...'
                : item.abstract}
            </p>
          )}
        </div>
      )}

      {/* 검색된 학명 */}
      <div className="mt-2">
        <span className="text-xs text-muted-foreground">
          검색어: <span className="font-mono">{item.searchedName}</span>
        </span>
      </div>
    </div>
  );
}
