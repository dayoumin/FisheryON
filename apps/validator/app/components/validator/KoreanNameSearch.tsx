"use client"

import { ClearButton, FormField } from "@/app/components/common"
import { ARIA_LABELS } from "@/app/lib/ui-constants"
import { useSettings } from "@/app/hooks/useSettings"
import { getApiEndpoint } from "@/app/lib/api-config"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Check, CheckSquare, ChevronLeft, ChevronRight, Copy, Info, Loader2, Send, Square } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useKoreanAutoComplete } from "@/app/hooks/useKoreanAutoComplete"
import { useAutoCompleteTextarea } from "@/app/hooks/useAutoCompleteTextarea"
import { isGenusOnly } from "@/app/lib/validators/preprocessInput"
import { useIsMobile } from "@/app/hooks/useIsMobile"

interface KoreanNameSearchProps {
  onScientificNameFound?: (scientificName: string) => void
  onMultipleScientificNamesFound?: (scientificNames: string[]) => void
  initialSearchQuery?: string // 자동 검색을 위한 초기 검색어
}

interface SearchResult {
  id: number
  koreanName: string | null
  scientificName: string
  englishName: string | null
  taxonomy: {
    kingdom: string | null
    phylum: string | null
    class: string | null
    order: string | null
    family: string | null
    genus: string | null
  }
  author: string | null
  year: number | null
  status: {
    endemic: boolean
    protected: boolean
    invasive: boolean
    export_restricted: boolean
    endangered_species: boolean
    marine_protected: boolean
    wildlife_protection: boolean
    natural_monument: boolean
    legal_status: string | null
    legal_references: string[]
  }
}

interface SearchResultsByQuery {
  query: string
  results: SearchResult[]
  total: number
  error?: string
}

const ITEMS_PER_PAGE = 10

/**
 * 학명 첫 단어를 capitalize (속명 정규화)
 * 예: carex → Carex, CAREX → Carex, carex dickinsii → Carex dickinsii
 */
function capitalizeScientificName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return trimmed;

  const parts = trimmed.split(/\s+/);
  const firstWord = parts[0];

  // 첫 단어만 capitalize (속명)
  const capitalizedFirst = firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();

  // 나머지는 소문자로 변환
  const rest = parts.slice(1).map(word => word.toLowerCase());

  return [capitalizedFirst, ...rest].join(' ');
}

export default function KoreanNameSearch({ onScientificNameFound, onMultipleScientificNamesFound, initialSearchQuery }: KoreanNameSearchProps) {
  const { koreanNameDataSource } = useSettings()
  const isMobile = useIsMobile()
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [searchResultsByQuery, setSearchResultsByQuery] = useState<SearchResultsByQuery[]>([])
  const [activeTab, setActiveTab] = useState('all')
  const [currentPage, setCurrentPage] = useState<Record<string, number>>({})
  const [error, setError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [isSingleMode, setIsSingleMode] = useState(true)
  const [selectedNames, setSelectedNames] = useState<Set<string>>(new Set())
  const [selectedClass, setSelectedClass] = useState<string>('all')

  // 자동완성 Hook 사용 (중복 코드 제거)
  const {
    textareaRef,
    dropdownRef,
    suggestions,
    showSuggestions,
    selectedSuggestionIndex,
    updateSuggestions,
    handleSuggestionSelect,
    adjustHeight,
    setShowSuggestions,
    setSelectedSuggestionIndex,
  } = useAutoCompleteTextarea();

  // 한국명 자동완성 Hook (isKoreanName을 입력 타입 감지에 재사용)
  const {
    isKoreanName,
    searchByGenus, // 속명 검색 기능
    isReady: isMappingReady,
  } = useKoreanAutoComplete()

  // 입력 값이 변경될 때마다 높이 조절
  useEffect(() => {
    adjustHeight();
  }, [searchQuery, adjustHeight]);

  // 초기 검색어가 있을 때 자동으로 검색 실행
  useEffect(() => {
    if (initialSearchQuery && initialSearchQuery.trim()) {
      // 이미 같은 검색어로 검색했는지 확인
      const alreadySearched = searchResultsByQuery.some(
        result => result.query.toLowerCase() === initialSearchQuery.toLowerCase()
      );

      if (!alreadySearched) {
        setSearchQuery(initialSearchQuery);
        // 약간의 지연 후 자동 검색 실행
        const timer = setTimeout(() => {
          handleSearch();
        }, 100);
        return () => clearTimeout(timer);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSearchQuery]); // handleSearch와 searchResultsByQuery는 의도적으로 제외 (무한 루프 방지)

  // 입력 텍스트 지우기 (입력창의 X 버튼)
  const handleClearInput = useCallback(() => {
    setSearchQuery('');
    setShowSuggestions(false);
  }, [setShowSuggestions]);

  // 검색 결과 지우기 (결과 옆의 X 버튼)
  const handleClearResults = useCallback(() => {
    setSearchResultsByQuery([]);
    setCurrentPage({});
    setSelectedNames(new Set());
    setSelectedClass('all');
    setError(null);
  }, []);

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) {
      setError('검색어를 입력하세요.')
      return
    }

    setIsSearching(true)
    setError(null)
    setSearchResultsByQuery([])
    setCurrentPage({})

    // 여러 검색어 파싱 (쉼표 또는 줄바꿈으로 구분)
    const queries = searchQuery
      .split(/[,\n]/)
      .map(q => q.trim())
      .filter(q => q.length > 0)

    // 단일/다중 모드 자동 설정
    setIsSingleMode(queries.length === 1)

    // 병렬 처리로 성능 개선 (3-5배 빠름)
    const promises = queries.map(async (query) => {
      // Hook의 isKoreanName 함수 재사용 (중복 제거)
      const inputType = isKoreanName(query) ? 'korean' : 'scientific'

      try {
        if (inputType === 'scientific') {
          // 학명 정규화 (carex → Carex, CAREX → Carex, carex dickinsii → Carex dickinsii)
          const capitalizedQuery = capitalizeScientificName(query);
          console.log(`[KoreanNameSearch] 입력: "${query}" → 정규화: "${capitalizedQuery}"`);
          console.log(`[KoreanNameSearch] isGenusOnly: ${isGenusOnly(capitalizedQuery)}, isMappingReady: ${isMappingReady}`);

          // 속명 검색 먼저 시도
          if (isGenusOnly(capitalizedQuery) && isMappingReady) {
            console.log(`[KoreanNameSearch] 속명 검색 시작: ${capitalizedQuery}`);
            // 속명 → 해당 속의 모든 종 검색
            const genusResults = searchByGenus(capitalizedQuery, 1000);
            console.log(`[KoreanNameSearch] 속명 검색 결과: ${genusResults.length}개`);

            if (genusResults.length > 0) {
              // CoL 매핑에서 찾았으면 종 목록 반환
              const baseTimestamp = Date.now();
              return {
                query: `${capitalizedQuery} (속명 검색)`,
                results: genusResults.map((result, idx) => ({
                  id: baseTimestamp * 1000 + idx,
                  koreanName: result.koreanName,
                  scientificName: result.scientificName,
                  englishName: null,
                  taxonomy: {
                    kingdom: null,
                    phylum: null,
                    class: result.taxonomyClass || null,
                    order: null,
                    family: null,
                    genus: capitalizedQuery
                  },
                  author: null,
                  year: null,
                  status: {
                    endemic: false,
                    protected: false,
                    invasive: false,
                    export_restricted: false,
                    endangered_species: false,
                    marine_protected: false,
                    wildlife_protection: false,
                    natural_monument: false,
                    legal_status: null,
                    legal_references: []
                  }
                })),
                total: genusResults.length
              };
            }

            // CoL에도 없으면 오류 반환
            return {
              query: capitalizedQuery,
              results: [],
              total: 0,
              error: '해당 속명의 종을 찾을 수 없습니다.'
            };
          }

          // 일반 학명 → 국명 검색
          const response = await fetch(getApiEndpoint('/api/scientific-to-korean'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scientificName: capitalizedQuery })
          })

          const data = await response.json()

          if (data.koreanName) {
            // 국명이 있으면 표시
            return {
              query: `${capitalizedQuery} → ${data.koreanName}`,
              results: [{
                id: Date.now() + Math.random(), // 고유 ID 생성
                koreanName: data.koreanName,
                scientificName: capitalizedQuery,
                englishName: null,
                taxonomy: { kingdom: null, phylum: null, class: null, order: null, family: null, genus: null },
                author: null,
                year: null,
                status: {
                  endemic: false,
                  protected: false,
                  invasive: false,
                  export_restricted: false,
                  endangered_species: false,
                  marine_protected: false,
                  wildlife_protection: false,
                  natural_monument: false,
                  legal_status: null,
                  legal_references: []
                }
              }],
              total: 1
            }
          } else {
            // 국명 없음
            return {
              query,
              results: [],
              total: 0,
              error: data.error || data.message || '국내 기록종이 아닙니다 (국명 정보 없음)'
            }
          }
        } else {
          // 국명 → 학명 검색 (Supabase - 상세 정보 제공)
          const response = await fetch(getApiEndpoint('/api/korean-search'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query,
              searchType: 'all',
              dataSource: koreanNameDataSource
            })
          })

          const data = await response.json()

          if (!response.ok) {
            return {
              query,
              results: [],
              total: 0,
              error: data.error || '검색 중 오류가 발생했습니다.'
            }
          } else {
            return {
              query,
              results: data.results || [],
              total: data.total || 0
            }
          }
        }
      } catch (err) {
        console.error('Search error for query:', query, err)
        return {
          query,
          results: [],
          total: 0,
          error: err instanceof Error ? err.message : '검색 중 오류가 발생했습니다.'
        }
      }
    })

    const results = await Promise.all(promises)
    setSearchResultsByQuery(results)
    setActiveTab('all')
    setIsSearching(false)
    setSelectedNames(new Set()) // 새 검색 시 선택 초기화

    // 전체 결과가 없는 경우 에러 표시
    const hasAnyResults = results.some(r => r.results.length > 0)
    if (!hasAnyResults) {
      setError('검색 결과가 없습니다.')
    }
  }, [searchQuery, isKoreanName, isMappingReady, koreanNameDataSource, searchByGenus])

  const copyToClipboard = (text: string, id: number) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    })
  }

  const validateScientificName = (scientificName: string) => {
    if (onScientificNameFound) {
      onScientificNameFound(scientificName)
    }
  }

  const toggleSelection = (scientificName: string) => {
    const newSelection = new Set(selectedNames)
    if (newSelection.has(scientificName)) {
      newSelection.delete(scientificName)
    } else {
      newSelection.add(scientificName)
    }
    setSelectedNames(newSelection)
  }

  const toggleSelectAll = () => {
    const tabKey = isSingleMode ? searchResultsByQuery[0]?.query || 'all' : activeTab
    const { results } = getPaginatedResults(tabKey)
    
    const currentPageNames = results.map(r => r.scientificName)
    const allSelected = currentPageNames.every(name => selectedNames.has(name))
    
    const newSelection = new Set(selectedNames)
    if (allSelected) {
      // 모두 선택되어 있으면 현재 페이지 모두 해제
      currentPageNames.forEach(name => newSelection.delete(name))
    } else {
      // 하나라도 선택되지 않았으면 현재 페이지 모두 선택
      currentPageNames.forEach(name => newSelection.add(name))
    }
    setSelectedNames(newSelection)
  }

  const validateSelectedNames = () => {
    if (selectedNames.size > 0 && onMultipleScientificNamesFound) {
      onMultipleScientificNamesFound(Array.from(selectedNames))
    }
  }

  // 페이지네이션을 위한 데이터 가져오기
  const getPaginatedResults = (tabKey: string) => {
    let allResults: SearchResult[] = []

    if (tabKey === 'all') {
      // 모든 결과 합치기
      allResults = searchResultsByQuery.flatMap(r => r.results)
    } else {
      // 특정 검색어의 결과
      const queryResult = searchResultsByQuery.find(r => r.query === tabKey)
      allResults = queryResult?.results || []
    }

    // Class 필터 적용
    if (selectedClass !== 'all') {
      allResults = allResults.filter(r => r.taxonomy.class === selectedClass)
    }

    const page = currentPage[tabKey] || 1
    const startIdx = (page - 1) * ITEMS_PER_PAGE
    const endIdx = startIdx + ITEMS_PER_PAGE

    return {
      results: allResults.slice(startIdx, endIdx),
      total: allResults.length,
      totalPages: Math.ceil(allResults.length / ITEMS_PER_PAGE),
      currentPage: page
    }
  }

  const handlePageChange = (tabKey: string, newPage: number) => {
    setCurrentPage(prev => ({
      ...prev,
      [tabKey]: newPage
    }))
  }

  // 사용 가능한 Class 목록 추출
  const availableClasses = useMemo(() => {
    const classes = new Set<string>();
    searchResultsByQuery.forEach(queryResult => {
      queryResult.results.forEach(result => {
        if (result.taxonomy.class) {
          classes.add(result.taxonomy.class);
        }
      });
    });
    return Array.from(classes).sort();
  }, [searchResultsByQuery]);


  return (
    <div className="space-y-2">
      <FormField
        label="국영문 검색"
        error={error || undefined}
        warning={undefined}
        hideMessageSpace={searchResultsByQuery.length > 0}
        className={searchResultsByQuery.length > 0 ? '!mt-0' : ''}
      >
        <div className="relative w-full flex items-center">
            <Textarea
              ref={textareaRef}
              id="search-query"
              placeholder={isMobile ? "" : "국명, 학명, 또는 속명 입력 (예: 고라니, Homo sapiens, Carex)"}
              aria-label={isMobile ? "국명, 학명, 또는 속명을 입력하세요" : undefined}
              value={searchQuery}
              onChange={(e) => {
                const newValue = e.target.value;
                setSearchQuery(newValue);
                updateSuggestions(newValue);
              }}
              onKeyDown={(e) => {
                // 자동완성 드롭다운이 표시 중일 때 키보드 네비게이션
                if (showSuggestions && suggestions.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedSuggestionIndex(prev =>
                      Math.min(prev + 1, suggestions.length - 1)
                    );
                    return;
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedSuggestionIndex(prev => Math.max(prev - 1, 0));
                    return;
                  } else if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
                    e.preventDefault();
                    handleSuggestionSelect(
                      suggestions[selectedSuggestionIndex].scientificName,
                      searchQuery,
                      setSearchQuery
                    );
                    return;
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setShowSuggestions(false);
                    return;
                  }
                }

                // 검색 실행 (Ctrl+Enter)
                if (e.ctrlKey && e.key === 'Enter' && !isSearching && searchQuery.trim()) {
                  e.preventDefault();
                  handleSearch();
                }
              }}
              onSelect={() => updateSuggestions(searchQuery)}
              onFocus={() => updateSuggestions(searchQuery)}
              className="min-h-[60px] resize-none pr-32 overflow-hidden w-full"
              style={{ height: '60px' }}
              disabled={isSearching}
            />
            <div className="absolute right-2 flex items-center gap-1">
              <ClearButton
                onClear={handleClearInput}
                visible={!!searchQuery}
              />
              <button
                onClick={handleSearch}
                disabled={!searchQuery.trim() || isSearching}
                className="p-2 sm:p-2 p-3 rounded-full bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all duration-300 min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px]"
                title={isSearching ? '검색 중...' : '검색하기'}
                aria-label={isSearching ? '검색 중' : ARIA_LABELS.search}
              >
                {isSearching ? (
                  <Loader2 className="w-4 h-4 text-white animate-spin" />
                ) : (
                  <Send className="w-4 h-4 text-white" />
                )}
              </button>
            </div>

            {/* 자동완성 드롭다운 (검색 중이거나 결과가 있을 때는 숨김) */}
            {showSuggestions && suggestions.length > 0 && !isSearching && searchResultsByQuery.length === 0 && (
              <div
                ref={dropdownRef}
                className="absolute z-50 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-y-auto"
              >
                {suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => handleSuggestionSelect(suggestion.scientificName, searchQuery, setSearchQuery)}
                    className={`w-full px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-blue-900 focus:bg-blue-50 dark:focus:bg-blue-900 focus:outline-none border-b border-gray-100 dark:border-gray-700 last:border-b-0 ${
                      index === selectedSuggestionIndex ? 'bg-blue-100 dark:bg-blue-800' : ''
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          {suggestion.koreanName}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                          {suggestion.scientificName}
                        </div>
                      </div>
                      {suggestion.isExactMatch && (
                        <div className="text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-1 rounded">
                          정확일치
                        </div>
                      )}
                    </div>
                  </button>
                ))}
                <div className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900 border-t dark:border-gray-700">
                  💡 ↑↓ 화살표로 이동, Enter로 선택, Esc로 닫기
                </div>
              </div>
            )}
          </div> {/* relative container 끝 */}
      </FormField>

      {isSearching && (
        <Card className="glass">
          <CardContent className="py-8">
            <div className="flex flex-col items-center justify-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              <p className="text-sm text-gray-500">검색 중입니다...</p>
            </div>
          </CardContent>
        </Card>
      )}

      {!isSearching && searchResultsByQuery.length > 0 && (
        <Card className="glass">
          <CardContent className="pt-6">
            {/* 검색 결과 요약 + Class 필터 + 지우기 버튼 (한 줄) */}
            {searchResultsByQuery.length >= 1 && (
              <div className="mb-4 flex items-center gap-3 flex-wrap">
                {/* 검색 결과 요약 */}
                {searchResultsByQuery.map((queryResult, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-gray-600 dark:text-gray-400">{queryResult.query.split(' → ')[0]}:</span>
                    {queryResult.results.length > 0 ? (
                      <span className="text-green-600 dark:text-green-400 font-medium">
                        {queryResult.results.length}종
                      </span>
                    ) : (
                      <span className="text-red-500 dark:text-red-400">
                        결과 없음 {queryResult.error ? `(${queryResult.error})` : ''}
                      </span>
                    )}
                  </div>
                ))}

                {/* Class 필터 (속명 검색 시에만 표시) */}
                {availableClasses.length > 0 && (
                  <Select value={selectedClass} onValueChange={(value) => {
                    setSelectedClass(value);
                    setCurrentPage({}); // 필터 변경 시 페이지 초기화
                  }}>
                    <SelectTrigger className="w-[100px] sm:w-[120px] h-8 text-sm">
                      <SelectValue placeholder="Class" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">전체</SelectItem>
                      {availableClasses.map((className) => (
                        <SelectItem key={className} value={className}>
                          {className}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {/* 지우기 버튼 */}
                <ClearButton
                  onClear={handleClearResults}
                  visible={true}
                />
              </div>
            )}

            {!isSingleMode && (
              <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-4">
                <TabsList className="flex flex-wrap h-auto p-1">
                  <TabsTrigger value="all" className="text-[11px]">
                    전체 ({searchResultsByQuery.reduce((sum, r) => sum + r.results.length, 0)})
                  </TabsTrigger>
                  {searchResultsByQuery.map((queryResult) => (
                    <TabsTrigger key={queryResult.query} value={queryResult.query} className="text-xs">
                      {queryResult.query} ({queryResult.results.length})
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            )}

            {(isSingleMode ? searchResultsByQuery : [{ query: activeTab, results: [], total: 0 }]).map((_, idx) => {
              const tabKey = isSingleMode ? searchResultsByQuery[0]?.query || 'all' : activeTab
              const { results, total, totalPages, currentPage } = getPaginatedResults(tabKey)
              
              if (!isSingleMode && idx > 0) return null
              
              return (
                <div key={tabKey}>
                  {results.length > 0 ? (
                    <>
                      {/* 선택된 항목 정보 및 일괄 검증 버튼 */}
                      {selectedNames.size > 0 && (
                        <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <CheckSquare className="h-4 w-4 text-blue-600" />
                              <span className="text-sm font-medium text-blue-800 dark:text-blue-200">
                                {selectedNames.size}개 학명 선택됨
                              </span>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedNames(new Set())}
                              >
                                선택 해제
                              </Button>
                              {onMultipleScientificNamesFound && (
                                <Button
                                  size="sm"
                                  onClick={validateSelectedNames}
                                  className="bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                  선택한 학명 검증하기
                                </Button>
                              )}
                            </div>
                          </div>
                          {/* 선택된 학명 목록 (최대 5개까지 표시) */}
                          <div className="mt-2 text-xs text-blue-700 dark:text-blue-300">
                            {Array.from(selectedNames).slice(0, 5).join(', ')}
                            {selectedNames.size > 5 && ` 외 ${selectedNames.size - 5}개`}
                          </div>
                        </div>
                      )}
                      
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-[40px] hidden sm:table-cell">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={toggleSelectAll}
                                  className="p-1 h-6 w-6"
                                >
                                  {(() => {
                                    const currentPageNames = results.map(r => r.scientificName)
                                    const allSelected = currentPageNames.length > 0 && currentPageNames.every(name => selectedNames.has(name))
                                    return allSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />
                                  })()}
                                </Button>
                              </TableHead>
                              <TableHead className="w-[50px] hidden sm:table-cell">#</TableHead>
                              <TableHead>국명</TableHead>
                              <TableHead className="text-left">학명</TableHead>
                              <TableHead className="hidden sm:table-cell">분류</TableHead>
                              <TableHead className="hidden sm:table-cell">
                                <div className="flex items-center gap-1">
                                  <span>법적 상태</span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className="h-3 w-3 text-gray-400" />
                                      </TooltipTrigger>
                                      <TooltipContent className="max-w-xs">
                                        <p className="font-medium mb-2">법적 보호 상태 정보</p>
                                        <div className="space-y-1 text-xs">
                                          <p>• 고유종: 한국 고유 종</p>
                                          <p>• 보호종: 법적 보호 대상 종</p>
                                          <p>• 외래종: 외부에서 유입된 종</p>
                                          <p>• 멸종위기종: 멸종위기에 처한 종</p>
                                          <p>• 국외반출승인: 해외 반출 제한 종</p>
                                          <p>• 해양보호생물: 해양보호 대상 종</p>
                                          <p>• 야생생물보호: 야생생물보호법 대상</p>
                                          <p>• 천연기념물: 천연기념물 지정 종</p>
                                        </div>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </TableHead>
                              <TableHead className="text-right hidden sm:table-cell">학명검증</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {results.map((result, index) => (
                              <TableRow key={result.id}>
                                <TableCell className="hidden sm:table-cell">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => toggleSelection(result.scientificName)}
                                    className="p-1 h-6 w-6"
                                  >
                                    {selectedNames.has(result.scientificName) ?
                                      <CheckSquare className="h-4 w-4 text-blue-600" /> :
                                      <Square className="h-4 w-4" />
                                    }
                                  </Button>
                                </TableCell>
                                <TableCell className="text-xs hidden sm:table-cell">
                                  {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                                </TableCell>
                                <TableCell className="font-medium">
                                  <div className="flex items-center gap-1">
                                    <span>{result.koreanName || '-'}</span>
                                    {result.koreanName && /\s/.test(result.koreanName) && (
                                      <TooltipProvider>
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Info className="h-3 w-3 text-blue-500 cursor-help" />
                                          </TooltipTrigger>
                                          <TooltipContent side="right" className="max-w-[200px]">
                                            <p className="text-xs">
                                              이 국명에는 공백이 포함되어 있습니다.
                                              공백 없이 검색해도 찾을 수 있습니다.
                                            </p>
                                          </TooltipContent>
                                        </Tooltip>
                                      </TooltipProvider>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <div className="space-y-1">
                                      <span className="italic text-sm">{result.scientificName}</span>
                                      <span className="text-xs text-muted-foreground hidden sm:block">
                                        {result.author && `${result.author} ${result.year || ''}`}
                                      </span>
                                    </div>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => copyToClipboard(result.scientificName, result.id)}
                                      title="학명 복사"
                                      className="p-1 h-auto"
                                    >
                                      {copiedId === result.id ? (
                                        <Check className="h-4 w-4 text-green-600" />
                                      ) : (
                                        <Copy className="h-4 w-4 text-gray-500" />
                                      )}
                                    </Button>
                                  </div>
                                </TableCell>
                                <TableCell className="text-xs hidden sm:table-cell">
                                  <div className="max-w-[120px]">
                                    <div className="font-medium">{result.taxonomy.family || result.taxonomy.genus || '-'}</div>
                                    {(result.taxonomy.family && result.taxonomy.genus) && (
                                      <div className="text-gray-500">{result.taxonomy.genus}</div>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="hidden sm:table-cell">
                                  <div className="flex gap-1 flex-wrap">
                                    {result.status.endemic && (
                                      <Badge variant="outline" className="text-xs">고유종</Badge>
                                    )}
                                    {result.status.protected && (
                                      <Badge variant="destructive" className="text-xs">보호종</Badge>
                                    )}
                                    {result.status.invasive && (
                                      <Badge variant="secondary" className="text-xs">외래종</Badge>
                                    )}
                                    {result.status.endangered_species && (
                                      <Badge variant="destructive" className="text-xs bg-red-100 text-red-800 border-red-200">멸종위기종</Badge>
                                    )}
                                    {result.status.export_restricted && (
                                      <Badge variant="outline" className="text-xs bg-amber-100 text-amber-800 border-amber-200">국외반출승인</Badge>
                                    )}
                                    {result.status.marine_protected && (
                                      <Badge variant="outline" className="text-xs bg-blue-100 text-blue-800 border-blue-200">해양보호생물</Badge>
                                    )}
                                    {result.status.wildlife_protection && (
                                      <Badge variant="outline" className="text-xs bg-green-100 text-green-800 border-green-200">야생생물보호</Badge>
                                    )}
                                    {result.status.natural_monument && (
                                      <Badge variant="outline" className="text-xs bg-purple-100 text-purple-800 border-purple-200">천연기념물</Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="text-right hidden sm:table-cell">
                                  {onScientificNameFound && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => validateScientificName(result.scientificName)}
                                      title="학명 검증"
                                    >
                                      <ChevronRight className="h-4 w-4" />
                                    </Button>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      
                      {/* 페이지네이션 */}
                      {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-2 mt-4">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handlePageChange(tabKey, currentPage - 1)}
                            disabled={currentPage === 1}
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          
                          <div className="flex gap-1">
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                              let pageNum = i + 1
                              if (totalPages > 5) {
                                if (currentPage > 3) {
                                  pageNum = currentPage - 2 + i
                                }
                                if (currentPage > totalPages - 3) {
                                  pageNum = totalPages - 4 + i
                                }
                              }
                              if (pageNum > totalPages) return null
                              
                              return (
                                <Button
                                  key={pageNum}
                                  size="sm"
                                  variant={currentPage === pageNum ? "default" : "outline"}
                                  onClick={() => handlePageChange(tabKey, pageNum)}
                                  className="min-w-[32px] px-2"
                                >
                                  {pageNum}
                                </Button>
                              )
                            })}
                          </div>
                          
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handlePageChange(tabKey, currentPage + 1)}
                            disabled={currentPage === totalPages}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                          
                          <span className="text-xs text-muted-foreground ml-2">
                            총 {total}개
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      {!isSingleMode && activeTab !== 'all' &&
                        `"${activeTab}"에 대한 검색 결과가 없습니다.`}
                    </div>
                  )}
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}