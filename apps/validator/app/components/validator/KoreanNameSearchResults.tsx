"use client"

import { ClearButton } from "@/app/components/common"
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Check, CheckSquare, ChevronLeft, ChevronRight, Copy, Info, Search, Square } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { LAYOUT_HEIGHTS } from '@/app/lib/ui-constants'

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

interface KoreanNameSearchResultsProps {
  searchResultsByQuery: SearchResultsByQuery[]
  isSearching: boolean
  isSingleMode: boolean
  activeTab: string
  setActiveTab: (tab: string) => void
  selectedClass: string
  setSelectedClass: (className: string) => void
  currentPage: Record<string, number>
  setCurrentPage: (page: Record<string, number> | ((prev: Record<string, number>) => Record<string, number>)) => void
  selectedNames: Set<string>
  setSelectedNames: (names: Set<string>) => void
  copiedId: number | null
  setCopiedId: (id: number | null) => void
  onScientificNameFound?: (scientificName: string) => void
  onMultipleScientificNamesFound?: (scientificNames: string[]) => void
  onClearResults: () => void
  itemsPerPage?: number
}

export default function KoreanNameSearchResults({
  searchResultsByQuery,
  isSearching,
  isSingleMode,
  activeTab,
  setActiveTab,
  selectedClass,
  setSelectedClass,
  currentPage,
  setCurrentPage,
  selectedNames,
  setSelectedNames,
  copiedId,
  setCopiedId,
  onScientificNameFound,
  onMultipleScientificNamesFound,
  onClearResults,
  itemsPerPage = 10
}: KoreanNameSearchResultsProps) {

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

  // 페이지네이션을 위한 데이터 가져오기
  const getPaginatedResults = useCallback((tabKey: string) => {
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
    const startIdx = (page - 1) * itemsPerPage
    const endIdx = startIdx + itemsPerPage

    return {
      results: allResults.slice(startIdx, endIdx),
      total: allResults.length,
      totalPages: Math.ceil(allResults.length / itemsPerPage),
      currentPage: page
    }
  }, [searchResultsByQuery, selectedClass, currentPage, itemsPerPage])

  const handlePageChange = useCallback((tabKey: string, newPage: number) => {
    setCurrentPage(prev => ({
      ...prev,
      [tabKey]: newPage
    }))
  }, [setCurrentPage])

  const copyToClipboard = useCallback((text: string, id: number) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    })
  }, [setCopiedId])

  const validateScientificName = useCallback((scientificName: string) => {
    if (onScientificNameFound) {
      onScientificNameFound(scientificName)
    }
  }, [onScientificNameFound])

  const toggleSelection = useCallback((scientificName: string) => {
    const newSelection = new Set(selectedNames)
    if (newSelection.has(scientificName)) {
      newSelection.delete(scientificName)
    } else {
      newSelection.add(scientificName)
    }
    setSelectedNames(newSelection)
  }, [selectedNames, setSelectedNames])

  const toggleSelectAll = useCallback(() => {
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
  }, [isSingleMode, searchResultsByQuery, activeTab, getPaginatedResults, selectedNames, setSelectedNames])

  const validateSelectedNames = useCallback(() => {
    if (selectedNames.size > 0 && onMultipleScientificNamesFound) {
      onMultipleScientificNamesFound(Array.from(selectedNames))
    }
  }, [selectedNames, onMultipleScientificNamesFound])

  // 검색 중이면 아무것도 표시하지 않음
  if (isSearching) {
    return null
  }

  // 초기 상태 (검색 결과 없음)
  if (searchResultsByQuery.length === 0) {
    return (
      <div className={`${LAYOUT_HEIGHTS.emptyState} flex flex-col items-center justify-center py-6 px-4`}>
        <Search className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
        <div className="text-center space-y-1">
          <p className="text-sm text-gray-400 dark:text-gray-500">국명 학명 또는 속명을 입력하여</p>
          <p className="text-sm text-gray-400 dark:text-gray-500">검색을 시작하세요</p>
        </div>
      </div>
    )
  }

  return (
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
              onClear={onClearResults}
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
          const { results, total, totalPages, currentPage: currentPageNum } = getPaginatedResults(tabKey)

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
                              {(currentPageNum - 1) * itemsPerPage + index + 1}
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
                        onClick={() => handlePageChange(tabKey, currentPageNum - 1)}
                        disabled={currentPageNum === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>

                      <div className="flex gap-1">
                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                          let pageNum = i + 1
                          if (totalPages > 5) {
                            if (currentPageNum > 3) {
                              pageNum = currentPageNum - 2 + i
                            }
                            if (currentPageNum > totalPages - 3) {
                              pageNum = totalPages - 4 + i
                            }
                          }
                          if (pageNum > totalPages) return null

                          return (
                            <Button
                              key={pageNum}
                              size="sm"
                              variant={currentPageNum === pageNum ? "default" : "outline"}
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
                        onClick={() => handlePageChange(tabKey, currentPageNum + 1)}
                        disabled={currentPageNum === totalPages}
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
  );
}