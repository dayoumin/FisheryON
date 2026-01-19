"use client"

import { isElectron } from "@/app/lib/platform-detection"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AlertTriangleIcon, HelpCircle } from "lucide-react"
import { useEffect, useRef, useState } from "react"

// 플랫폼별 헤더 컴포넌트
import { getApiEndpoint } from '@/app/lib/api-config'
import { LAYOUT_HEIGHTS } from '@/app/lib/ui-constants'
import DatabaseSelector from "./components/validator/DatabaseSelector"
import FileInputForm from "./components/validator/FileInputForm"
import KoreanNameSearchInput from "./components/validator/KoreanNameSearchInput"
import KoreanNameSearchResults from "./components/validator/KoreanNameSearchResults"
import ManualInputForm from "./components/validator/ManualInputForm"
import ProgressIndicator from "./components/validator/ProgressIndicator"
import ResultsDisplay from "./components/validator/ResultsDisplay"
import TypoSuggestionCard from "./components/validator/TypoSuggestionCard"
import { UsageWarningModal, useUsageWarning } from "./components/validator/UsageWarningModal"
import UserGuide from "./components/validator/UserGuide"
import { ValidatorProvider, useValidator } from "./components/validator/ValidatorContext"
import WebHeader from "./components/validator/WebHeader"
import { FILE_INPUT_LIMIT, MANUAL_INPUT_LIMIT, MANUAL_VALIDATION_DELAY } from './constants'
import { useKoreanAutoComplete } from "./hooks/useKoreanAutoComplete"
import { useSettings } from "./hooks/useSettings"
import { useTypoDetection } from "./hooks/useTypoDetection"
import { isGenusOnly } from "./lib/validators/preprocessInput"
import * as api from './services/validationAPI'
import './styles/dark-mode-fix.css'
import './styles/web-dark.css'

function ValidatorPage() {
  // 플랫폼 감지 - 클라이언트 사이드에서만 실행
  const [isDesktop, setIsDesktop] = useState(false)
  const [isPlatformLoading, setIsPlatformLoading] = useState(true)
  const [isMobile, setIsMobile] = useState(false)

  // 초기 테마를 localStorage에서 가져오기
  const getInitialTheme = () => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme') as 'light' | 'dark' | 'auto' | null
      return saved || 'auto'  // 기본값: auto (시스템 설정 따름)
    }
    return 'auto'
  }

  const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>(getInitialTheme())

  useEffect(() => {
    // 클라이언트에서 플랫폼 확인
    if (typeof window !== 'undefined') {
      const electronDetected = isElectron()
      setIsDesktop(electronDetected)
      setIsPlatformLoading(false)

      // 모바일 감지 (768px 이하)
      const checkMobile = () => {
        setIsMobile(window.innerWidth <= 768)
      }

      checkMobile()
      window.addEventListener('resize', checkMobile)

      // 테마 초기 적용 (이미 state에 저장되어 있음)
      applyTheme(theme)

      // 시스템 테마 변경 감지 (auto 모드일 때)
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      const handleSystemThemeChange = () => {
        if (theme === 'auto') {
          applyTheme('auto')
        }
      }
      mediaQuery.addEventListener('change', handleSystemThemeChange)

      // 디버깅
      console.log('🎯 Desktop Mode:', electronDetected, window.electron)
      console.log('🎨 Theme:', theme, 'Dark mode:', document.documentElement.classList.contains('dark'))

      return () => {
        window.removeEventListener('resize', checkMobile)
        mediaQuery.removeEventListener('change', handleSystemThemeChange)
      }
    }
  }, [theme])

  const applyTheme = (newTheme: 'light' | 'dark' | 'auto') => {
    let effectiveTheme = newTheme

    if (newTheme === 'auto') {
      // 한국 시간 기준 (UTC+9) 오전 7시 ~ 오후 7시: 라이트, 그 외: 다크
      const now = new Date()
      const koreaHour = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Seoul' })).getHours()
      effectiveTheme = (koreaHour >= 7 && koreaHour < 19) ? 'light' : 'dark'
    }

    if (effectiveTheme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'auto') => {
    setTheme(newTheme)
    localStorage.setItem('theme', newTheme)
    applyTheme(newTheme)
  }

  const isWeb = !isDesktop

  const { state, dispatch } = useValidator()
  const {
    activeTab,
    selectedDatabase,
    manualInput,
    isLoading,
    error,
    manualValidation,
    fileValidation,
  } = state
  

  // 데이터베이스별 상태를 관리하므로, 현재 선택된 DB의 결과와 파일을 가져옵니다.
  const currentResults = state.results[selectedDatabase] || [];
  const currentFile = state.files[selectedDatabase] || null;

  const handleClearResults = () => {
    dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: [] } });
    setHasSearched(false);
  };

  const [showUserGuide, setShowUserGuide] = useState(false)
  const [isCancelled, setIsCancelled] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  // Copyright notice is now always visible at the bottom

  // 오타 검증 관련 상태
  const [typoSuggestions, setTypoSuggestions] = useState<Array<{
    originalName: string;
    suggestions: Array<{
      scientificName: string;
      editDistance: number;
      confidence: 'high' | 'medium' | 'low';
    }>;
  }>>([])
  const [isTypoValidating, setIsTypoValidating] = useState(false)

  // 사용량 경고 hook
  const { usageInfo, showWarning, hideWarning } = useUsageWarning()

  // 오타 검증 hook
  const { detectTypos, isReady: typoSystemReady, addSpeciesToCache } = useTypoDetection()

  // 국영문 검색 state
  const [koreanSearchQuery, setKoreanSearchQuery] = useState('')
  const [isKoreanSearching, setIsKoreanSearching] = useState(false)
  const [koreanSearchResults, setKoreanSearchResults] = useState<Array<{
    query: string
    results: Array<{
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
    }>
    total: number
    error?: string
  }>>([])
  const [koreanSearchError, setKoreanSearchError] = useState<string | null>(null)
  const [koreanActiveTab, setKoreanActiveTab] = useState('all')
  const [koreanCurrentPage, setKoreanCurrentPage] = useState<Record<string, number>>({})
  const [koreanCopiedId, setKoreanCopiedId] = useState<number | null>(null)
  const [koreanIsSingleMode, setKoreanIsSingleMode] = useState(true)
  const [koreanSelectedNames, setKoreanSelectedNames] = useState<Set<string>>(new Set())
  const [koreanSelectedClass, setKoreanSelectedClass] = useState<string>('all')

  // 한국명 자동완성 Hook
  const {
    isKoreanName,
    searchByGenus,
    isReady: isMappingReady,
  } = useKoreanAutoComplete()

  // Settings Hook
  const { koreanNameDataSource } = useSettings()

  // Carex 자동 검색을 위한 ref
  const isAutoSearchTriggeredRef = useRef(false)
  const prevActiveTabRef = useRef(activeTab) // 이전 탭 추적

  const handleManualValidation = async () => {
    const rawNames = manualInput
      .split(/[,\n]/)
      .map((name) => name.trim())
      .filter((name) => name.length > 0)

    // 중복 제거
    const names = Array.from(new Set(rawNames));

    // 학명 형식 검증 (최소 2단어 이상)
    const invalidFormatNames = names.filter(name => {
      const parts = name.split(/\s+/);
      return parts.length < 2; // 2단어 미만은 오류
    });

    if (invalidFormatNames.length > 0) {
      // 속명만 입력된 경우, 자동으로 국영문 검색 탭으로 전환하고 검색
      if (invalidFormatNames.length === 1 && names.length === 1) {
        const genusName = invalidFormatNames[0].trim();

        // 국영문 검색 탭으로 전환
        dispatch({ type: 'SET_ACTIVE_TAB', payload: 'korean' });

        // 검색어 설정 (KoreanNameSearch 컴포넌트에서 자동 검색 실행됨)
        dispatch({ type: 'SET_MANUAL_INPUT', payload: genusName });

        // 에러 메시지는 설정하지 않음 (자동 검색이 성공적으로 실행됨)
        return;
      }

      // 여러 개 또는 혼합된 경우, 기존 오류 메시지
      const exampleNames = invalidFormatNames.slice(0, 3).join(', ');
      const remaining = invalidFormatNames.length > 3 ? ` 외 ${invalidFormatNames.length - 3}개` : '';
      const errorMessage = `학명 형식이 올바르지 않습니다 (최소 2단어 필요): ${exampleNames}${remaining}

속명 검색은 "국영문 검색" 탭을 이용해주세요.`;

      dispatch({ type: 'SET_ERROR', payload: errorMessage });
      return;
    }

    if (names.length === 0) {
      dispatch({ type: 'SET_ERROR', payload: '학명을 입력해주세요.' });
      return
    }

    if (names.length > MANUAL_INPUT_LIMIT) {
      // 30개 초과 시 자동으로 자르고 경고 표시
      const truncatedNames = names.slice(0, MANUAL_INPUT_LIMIT);
      const removedCount = names.length - MANUAL_INPUT_LIMIT;
      dispatch({ type: 'SET_ERROR', payload: `직접 입력은 최대 ${MANUAL_INPUT_LIMIT}개까지 가능합니다. ${removedCount}개의 학명이 제거되었습니다.` });

      // 잘린 이름들로 진행
      setTimeout(() => {
        dispatch({ type: 'SET_ERROR', payload: null });
        checkTyposBeforeValidation(truncatedNames);
      }, 3000); // 3초 후 경고 메시지 제거하고 검증 진행
      return;
    }

    // 모든 입력에 대해 오타 점검 실행
    checkTyposBeforeValidation(names);
  };

  // 오타 검증 후 실제 검증을 수행하는 함수
  const checkTyposBeforeValidation = async (names: string[]) => {
    // 오타 검증 시스템이 준비되지 않은 경우 바로 검증 실행
    if (!typoSystemReady) {
      validateWithTruncatedNames(names);
      return;
    }

    setIsTypoValidating(true);
    setTypoSuggestions([]);
    dispatch({ type: 'SET_ERROR', payload: null });

    try {
      const typoResults: Array<{
        originalName: string;
        suggestions: Array<{
          scientificName: string;
          editDistance: number;
          confidence: 'high' | 'medium' | 'low';
        }>;
      }> = [];

      // 각 학명에 대해 오타 검증 수행
      for (const name of names) {
        const result = detectTypos(name);
        if (result.isTypo && result.suggestions.length > 0) {
          typoResults.push({
            originalName: name,
            suggestions: result.suggestions
          });
        }
      }

      setIsTypoValidating(false);

      // 오타가 발견된 경우 사용자에게 제안 표시
      if (typoResults.length > 0) {
        setTypoSuggestions(typoResults);
        return; // 사용자 응답 대기
      }

      // 오타가 없으면 바로 검증 실행
      validateWithTruncatedNames(names);

    } catch (error) {
      console.error('오타 검증 중 오류:', error);
      setIsTypoValidating(false);
      // 오타 검증 실패해도 기본 검증은 실행
      validateWithTruncatedNames(names);
    }
  };


  // 오타 제안 수락 함수 (현재 미사용 - 실시간 방식으로 변경됨)
  // const handleAcceptSuggestion = (originalName: string, suggestedName: string) => {
  //   // 입력 텍스트에서 원본 이름을 제안된 이름으로 교체
  //   const updatedInput = manualInput.replace(
  //     new RegExp(`\\b${originalName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g'),
  //     suggestedName
  //   );

  //   dispatch({ type: 'SET_MANUAL_INPUT', payload: updatedInput });

  //   // 해당 오타 제안 제거
  //   setTypoSuggestions(prev => prev.filter(item => item.originalName !== originalName));

  //   // 모든 제안이 처리되면 검증 진행
  //   if (typoSuggestions.length === 1) {
  //     setTypoSuggestions([]);
  //     // 잠시 후 자동 검증 실행
  //     setTimeout(() => {
  //       handleManualValidation();
  //     }, 500);
  //   }
  // };

  // 오타 제안 거부 함수 (개별) (현재 미사용 - 실시간 방식으로 변경됨)
  // const handleRejectSuggestion = (originalName: string) => {
  //   setTypoSuggestions(prev => prev.filter(item => item.originalName !== originalName));

  //   // 모든 제안이 처리되면 검증 진행
  //   if (typoSuggestions.length === 1) {
  //     setTypoSuggestions([]);
  //     // 수정되지 않은 원본으로 검증 실행
  //     setTimeout(() => {
  //       handleManualValidation();
  //     }, 500);
  //   }
  // };

  // 모든 오타 제안 거부 함수 (현재 미사용 - 실시간 방식으로 변경됨)
  // const handleRejectAllSuggestions = () => {
  //   setTypoSuggestions([]);
  //   // 수정되지 않은 원본으로 검증 실행
  //   setTimeout(() => {
  //     handleManualValidation();
  //   }, 500);
  // };

  const validateWithTruncatedNames = async (names: string[]) => {

    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({ type: 'SET_LOADING', payload: true });
    // 기존 결과 유지 - 새로운 검증 결과를 추가
    const existingResults = state.results[selectedDatabase] || [];
    console.log('🔍 [DEBUG] 검증 시작:', {
      selectedDatabase,
      existingResultsCount: existingResults.length,
      newNames: names,
      existingResults: existingResults.map(r => r.original)
    });
    dispatch({ type: 'RESET_PROGRESS' });
    setIsCancelled(false);
    setHasSearched(true);
    // Copyright notice removed from here - now fixed at bottom

    try {
      const newResults = []
      
      for (let i = 0; i < names.length; i++) {
        if (isCancelled) {
          break;
        }
        const name = names[i]
        
        dispatch({
          type: 'UPDATE_MANUAL_PROGRESS',
          payload: { current: i + 1, total: names.length, currentItemName: `${name} (${i + 1}/${names.length})` }
        });

                 try {
           const data = await api.validateNamesAPI([name], [selectedDatabase]);
           const resultsList = data?.results || data;

           if (resultsList && Array.isArray(resultsList) && resultsList.length > 0) {
             newResults.push(...resultsList)
           }
         } catch (nameError) {
           console.error(`검증 중 오류 (${name}):`, nameError);
         }

        if (i < names.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, MANUAL_VALIDATION_DELAY))
        }
      }

      // 루프 완료 후 모든 결과 처리
      console.log('🔍 [DEBUG] 루프 완료:', {
        newResultsCount: newResults.length,
        newResults: newResults.map(r => r.original)
      });

      if (newResults.length > 0) {
        // 기존 결과와 새로운 결과 합치기 (중복 제거)
        const combinedResults = [...existingResults, ...newResults];
        console.log('🔍 [DEBUG] 결과 합치기:', {
          existingCount: existingResults.length,
          newCount: newResults.length,
          combinedCount: combinedResults.length
        });

        const uniqueResults = combinedResults.filter((result, index, arr) =>
          arr.findIndex(r => r.original === result.original) === index
        );

        console.log('🔍 [DEBUG] 중복 제거 후:', {
          uniqueCount: uniqueResults.length,
          finalResults: uniqueResults.map(r => r.original)
        });

        dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: uniqueResults } });

        // 새로운 유효한 학명들을 오타 검출 캐시에 추가
        if (typoSystemReady && addSpeciesToCache) {
          const newValidSpecies: string[] = [];

          newResults.forEach(result => {
            // 유효한 학명들 수집
            if (result.isValid && result.acceptedName && result.acceptedName !== '-') {
              newValidSpecies.push(result.acceptedName);
            }
            // 동의어들도 추가
            if (result.synonyms && Array.isArray(result.synonyms)) {
              result.synonyms.forEach((synonym: unknown) => {
                if (synonym && typeof synonym === 'string') {
                  newValidSpecies.push(synonym);
                }
              });
            }
          });

          // 중복 제거 후 캐시에 추가
          const uniqueSpecies = Array.from(new Set(newValidSpecies));
          if (uniqueSpecies.length > 0) {
            addSpeciesToCache(uniqueSpecies).catch(error => {
              console.error('캐시 업데이트 실패:', error);
            });
          }
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '검증 중 오류가 발생했습니다.';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      dispatch({ type: 'RESET_PROGRESS' });
    }
  }

  const handleFileValidation = async () => {
    if (!currentFile) {
      dispatch({ type: 'SET_ERROR', payload: '파일을 선택해주세요.' });
      return;
    }

    
    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: [] } });
    dispatch({ type: 'RESET_PROGRESS' });
    setIsCancelled(false);
    setHasSearched(true);
    // Copyright notice removed from here - now fixed at bottom

    try {
      const parseData = await api.parseFileAPI(currentFile);
      
      if (parseData.error || !parseData.names) {
        dispatch({ type: 'SET_ERROR', payload: parseData.error || "파일 파싱 중 오류 발생" });
        dispatch({ type: 'SET_LOADING', payload: false });
        return;
      }

      // 중복 제거
      const uniqueNames = Array.from(new Set(parseData.names as string[]));
      
      // 최소 단어 수만 검증 (대소문자는 자동 수정됨)
      const invalidFormatNames = uniqueNames.filter((name: string) => {
        const parts = name.split(/\s+/);
        return parts.length < 2;
      });
      
      if (invalidFormatNames.length > 0) {
        dispatch({ type: 'SET_ERROR', payload: `파일에 단어가 1개뿐인 학명이 ${invalidFormatNames.length}개 포함되어 있습니다. 학명은 최소 2개 단어로 구성되어야 합니다.` });
        return;
      }
      
      const names = uniqueNames;
      if (names.length > FILE_INPUT_LIMIT) {
        dispatch({ type: 'SET_ERROR', payload: `파일 업로드는 최대 ${FILE_INPUT_LIMIT}개까지 가능합니다.` });
        return;
      }

      const response = await fetch(getApiEndpoint('/api/validate-names-file'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names, databases: [selectedDatabase] }),
      });

      if (!response.ok || !response.body) {
        throw new Error('서버 응답 오류');
      }

      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      const newResults = [];
      
      while (true) {
        if (isCancelled) {
          reader.cancel();
          break;
        }
        
        const { value, done } = await reader.read();
        if (done) break;

        const lines = value.split('\n\n').filter(line => line.startsWith('data: '));
        for (const line of lines) {
          const jsonString = line.replace('data: ', '');
          try {
            const chunk = JSON.parse(jsonString);
            if (chunk.type === 'result') {
              newResults.push(chunk.data);
              dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: [...newResults] } });
              dispatch({
                type: 'UPDATE_FILE_PROGRESS',
                payload: {
                  current: chunk.progress.current,
                  total: chunk.progress.total,
                  currentItemName: `${chunk.data.original} (${chunk.progress.current}/${chunk.progress.total})`
                }
              });

              // 새로운 유효한 학명을 오타 검출 캐시에 추가
              if (typoSystemReady && addSpeciesToCache && chunk.data.isValid) {
                const newValidSpecies: string[] = [];

                // 유효한 학명 추가
                if (chunk.data.acceptedName && chunk.data.acceptedName !== '-') {
                  newValidSpecies.push(chunk.data.acceptedName);
                }
                // 동의어들도 추가
                if (chunk.data.synonyms && Array.isArray(chunk.data.synonyms)) {
                  chunk.data.synonyms.forEach((synonym: unknown) => {
                    if (synonym && typeof synonym === 'string') {
                      newValidSpecies.push(synonym);
                    }
                  });
                }

                // 중복 제거 후 캐시에 추가
                const uniqueSpecies = Array.from(new Set(newValidSpecies));
                if (uniqueSpecies.length > 0) {
                  addSpeciesToCache(uniqueSpecies).catch(error => {
                    console.error('파일 검증 캐시 업데이트 실패:', error);
                  });
                }
              }
            } else if (chunk.type === 'error') {
                console.error('스트리밍 오류:', chunk.message);
                // 에러 메시지를 UI에 표시
                if (chunk.message.includes('Supabase')) {
                  dispatch({ type: 'SET_ERROR', payload: 'LPSN 데이터베이스 연결 오류가 발생했습니다. 다른 데이터베이스를 선택해주세요.' });
                }
            }
          } catch (e) {
            console.error('스트림 파싱 오류:', e, 'Raw data:', jsonString);
          }
        }
      }

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '파일 처리 중 알 수 없는 오류가 발생했습니다.';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      dispatch({ type: 'RESET_PROGRESS' });
    }
  };

  const handleRetryValidation = async (scientificName: string) => {
    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({ type: 'SET_LOADING', payload: true });
    
    try {
      const data = await api.validateNamesAPI([scientificName], [selectedDatabase]);
      const resultsList = data?.results || data;
      
      if (resultsList && Array.isArray(resultsList) && resultsList.length > 0) {
        // 현재 결과에서 해당 학명의 인덱스 찾기
        const existingIndex = currentResults.findIndex(r => r.scientificName === scientificName);
        
        if (existingIndex !== -1) {
          // 기존 결과 업데이트
          const updatedResults = [...currentResults];
          updatedResults[existingIndex] = resultsList[0];
          dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: updatedResults } });
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '재시도 중 오류가 발생했습니다.';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const downloadExcel = async () => {
    if (currentResults.length === 0) return

    try {
      const blob = await api.downloadExcelAPI(currentResults, selectedDatabase);
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `scientific_names_validation_${selectedDatabase}_${new Date().toISOString().split("T")[0]}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch {
      dispatch({ type: 'SET_ERROR', payload: '엑셀 다운로드 중 오류가 발생했습니다.' });
    }
  }

  const validCount = currentResults.filter((r) => r.isValid).length
  const invalidCount = currentResults.filter((r) => !r.isValid).length

  // 학명 첫 단어를 capitalize (속명 정규화)
  const capitalizeScientificName = (name: string): string => {
    const trimmed = name.trim();
    if (!trimmed) return trimmed;

    const parts = trimmed.split(/\s+/);
    const firstWord = parts[0];
    const capitalizedFirst = firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
    const rest = parts.slice(1).map(word => word.toLowerCase());

    return [capitalizedFirst, ...rest].join(' ');
  }

  // 국영문 검색 처리 함수
  const handleKoreanSearch = async () => {
    if (!koreanSearchQuery.trim()) {
      setKoreanSearchError('검색어를 입력하세요.')
      return
    }

    setIsKoreanSearching(true)
    setKoreanSearchError(null)
    setKoreanSearchResults([])
    setKoreanCurrentPage({})

    // 여러 검색어 파싱 (쉼표 또는 줄바꿈으로 구분)
    const queries = koreanSearchQuery
      .split(/[,\n]/)
      .map(q => q.trim())
      .filter(q => q.length > 0)

    // 단일/다중 모드 자동 설정
    setKoreanIsSingleMode(queries.length === 1)

    // 병렬 처리
    const promises = queries.map(async (query) => {
      const inputType = isKoreanName(query) ? 'korean' : 'scientific'

      try {
        if (inputType === 'scientific') {
          const capitalizedQuery = capitalizeScientificName(query);

          // 속명 검색 먼저 시도
          if (isGenusOnly(capitalizedQuery) && isMappingReady) {
            const genusResults = searchByGenus(capitalizedQuery, 1000);

            if (genusResults.length > 0) {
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
          }

          // 학명 → 국명 검색 (API)
          const response = await fetch('/api/korean-search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: capitalizedQuery,
              searchType: 'scientific',
              dataSource: koreanNameDataSource
            })
          })

          const data = await response.json()

          if (!response.ok) {
            return {
              query,
              results: [],
              total: 0,
              error: data.error || data.message || '국내 기록종이 아닙니다 (국명 정보 없음)'
            }
          } else {
            return {
              query,
              results: data.results || [],
              total: data.total || 0
            }
          }
        } else {
          // 국명 → 학명 검색 (Supabase)
          const response = await fetch('/api/korean-search', {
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
    setKoreanSearchResults(results)
    setKoreanActiveTab('all')
    setIsKoreanSearching(false)
    setKoreanSelectedNames(new Set())

    // 전체 결과가 없는 경우 에러 표시
    const hasAnyResults = results.some(r => r.results.length > 0)
    if (!hasAnyResults) {
      setKoreanSearchError('검색 결과가 없습니다.')
    }
  }

  // 국영문 검색 결과 지우기
  const handleClearKoreanResults = () => {
    setKoreanSearchResults([]);
    setKoreanCurrentPage({});
    setKoreanSelectedNames(new Set());
    setKoreanSelectedClass('all');
    setKoreanSearchError(null);
  }

  // 속명 자동 전환 시 검색어 설정
  useEffect(() => {
    // 탭이 방금 korean으로 전환되었는지 확인
    const justSwitchedToKorean = activeTab === 'korean' && prevActiveTabRef.current !== 'korean';

    // 이전 탭 업데이트
    prevActiveTabRef.current = activeTab;

    // 방금 전환되었고, manualInput이 있을 때만 자동 검색
    if (justSwitchedToKorean && manualInput && manualInput.trim()) {
      // 이미 같은 검색어로 검색했는지 확인
      const alreadySearched = koreanSearchResults.some(
        result => result.query.toLowerCase() === manualInput.toLowerCase()
      );

      // 검색어가 다르고 아직 검색하지 않았으면 검색어 설정하고 플래그 활성화
      if (!alreadySearched && koreanSearchQuery !== manualInput) {
        setKoreanSearchQuery(manualInput);
        isAutoSearchTriggeredRef.current = true;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, manualInput]);

  // 검색어가 변경되고 자동 검색 플래그가 활성화되면 검색 실행
  useEffect(() => {
    if (isAutoSearchTriggeredRef.current && koreanSearchQuery && !isKoreanSearching) {
      isAutoSearchTriggeredRef.current = false;
      handleKoreanSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [koreanSearchQuery]);

  const handleCancel = () => {
    setIsCancelled(true);
    dispatch({ type: 'SET_LOADING', payload: false });
    dispatch({ type: 'RESET_PROGRESS' });
  }

  // 플랫폼 로딩 중일 때
  if (isPlatformLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">로딩 중...</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className={`min-h-screen ocean-bg marine-decoration ${isDesktop ? '' : 'flex flex-col justify-center py-8'}`}>
        {/* 데스크탑 앱용 고정 헤더 - 데스크탑에서만 표시 (DB 선택 제거) */}
        {isDesktop && (
          <div className="fixed top-0 left-0 right-0 z-50 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm border-b dark:border-gray-700 shadow-sm">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-[900px]">
              <div className="flex items-center justify-between h-14">
                {/* 제목 */}
                <h1 className="text-xl font-bold text-foreground dark:text-gray-100">NIFS 학명 검증 도우미</h1>

                {/* 가이드 버튼 */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowUserGuide(true)}
                  className="flex items-center gap-2"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span className="hidden sm:inline">가이드</span>
                </Button>
              </div>
            </div>
          </div>
        )}
        
        {/* 메인 콘텐츠 - 플랫폼에 따라 다른 여백 */}
        <main className={`container mx-auto px-2 py-2 sm:px-6 sm:py-4 lg:px-8 max-w-5xl glass rounded-xl ${LAYOUT_HEIGHTS.mainContainer} ${
          isDesktop ? 'mt-20' : 'my-2 sm:my-6'
        }`}>

          
          {/* 웹 앱용 헤더 - 웹에서만 표시 */}
          {isWeb && (
            <WebHeader
              onShowUserGuide={() => setShowUserGuide(true)}
              isMobile={isMobile}
              theme={theme}
              onThemeChange={handleThemeChange}
            />
          )}
          
          {/* 데이터베이스 선택기 - 모든 플랫폼에서 카드 형태로 표시 */}
          <DatabaseSelector
            selectedDatabase={selectedDatabase}
            onDatabaseChange={(database) => dispatch({ type: 'SET_DATABASE', payload: database })}
          />

          <Tabs value={activeTab} onValueChange={(tab) => {
            dispatch({ type: 'SET_ACTIVE_TAB', payload: tab })
            // 탭 전환 시 오류 메시지 초기화
            dispatch({ type: 'SET_ERROR', payload: null })
          }} className="mb-1 mt-2 sm:mt-4 flex flex-col">
            <TabsList className={`grid w-full max-w-md ${isMobile ? 'grid-cols-2 mb-1' : 'grid-cols-3 mb-4'} mx-auto`}>
              <TabsTrigger value="manual">학명 검증</TabsTrigger>
              {!isMobile && <TabsTrigger value="file">일괄 검증</TabsTrigger>}
              <TabsTrigger value="korean">국영문 검색</TabsTrigger>
            </TabsList>

            <TabsContent value="manual" className={isMobile ? "space-y-1" : "space-y-2"}>
              <ManualInputForm
                manualInput={manualInput}
                onInputChange={(value) => dispatch({ type: 'SET_MANUAL_INPUT', payload: value })}
                onValidate={handleManualValidation}
                onClearResults={handleClearResults}
                selectedDatabase={selectedDatabase}
                isLoading={isLoading || isTypoValidating}
                error={error}
              />

              {/* 오타 제안 표시 */}
              {typoSuggestions.length > 0 && (
                <div className="mt-4">
                  {typoSuggestions.map((typoResult, index) => (
                    <TypoSuggestionCard
                      key={index}
                      suggestions={typoResult.suggestions}
                      onAcceptSuggestion={(correctedName) => {
                        // 오타 수정된 학명으로 입력 필드 업데이트
                        const updatedInput = manualInput.replace(typoResult.originalName, correctedName);
                        dispatch({ type: 'SET_MANUAL_INPUT', payload: updatedInput });
                        setTypoSuggestions([]);
                        // 수정된 학명으로 검증 실행
                        const names = updatedInput
                          .split(/[,\n]/)
                          .map(name => name.trim())
                          .filter(name => name.length > 0);
                        validateWithTruncatedNames(names);
                      }}
                      onRejectAll={() => {
                        // 오타 제안 거부 - 원본 그대로 검증 실행
                        setTypoSuggestions([]);
                        const names = manualInput
                          .split(/[,\n]/)
                          .map(name => name.trim())
                          .filter(name => name.length > 0);
                        validateWithTruncatedNames(names);
                      }}
                      onClearInput={() => {
                        // Escape 키 - 입력 내용 지우기
                        dispatch({ type: 'SET_MANUAL_INPUT', payload: '' });
                        setTypoSuggestions([]);
                      }}
                      onCloseOnly={() => {
                        // 외부 클릭 - 오타 제안만 닫기
                        setTypoSuggestions([]);
                      }}
                    />
                  ))}
                </div>
              )}

              {/* 학명 검증 결과 표시 */}
              <ProgressIndicator
                isLoading={isLoading}
                activeTab={activeTab}
                manualValidation={manualValidation}
                fileValidation={fileValidation}
                onCancel={handleCancel}
              />

              <ResultsDisplay
                results={currentResults}
                validCount={validCount}
                invalidCount={invalidCount}
                onDownloadExcel={downloadExcel}
                selectedDatabase={selectedDatabase}
                onClearResults={handleClearResults}
                onRetryValidation={handleRetryValidation}
                hasSearched={hasSearched}
                fileName={currentFile?.name}
              />
            </TabsContent>

            {!isMobile && (
              <TabsContent value="file" className={isMobile ? "space-y-1" : "space-y-2"}>
                <FileInputForm
                  file={currentFile}
                  onFileChange={(file) => dispatch({ type: 'SET_FILE', payload: { database: selectedDatabase, file: file } })}
                  onValidate={handleFileValidation}
                  selectedDatabase={selectedDatabase}
                  isLoading={isLoading}
                  error={error}
                  hasSearched={hasSearched}
                />

                {/* 파일 검증 결과 표시 */}
                <ProgressIndicator
                  isLoading={isLoading}
                  activeTab={activeTab}
                  manualValidation={manualValidation}
                  fileValidation={fileValidation}
                  onCancel={handleCancel}
                />

                <ResultsDisplay
                  results={currentResults}
                  validCount={validCount}
                  invalidCount={invalidCount}
                  onDownloadExcel={downloadExcel}
                  selectedDatabase={selectedDatabase}
                  onClearResults={handleClearResults}
                  onRetryValidation={handleRetryValidation}
                  hasSearched={hasSearched}
                  fileName={currentFile?.name}
                />
              </TabsContent>
            )}

            <TabsContent value="korean" className={isMobile ? "space-y-1" : "space-y-2"}>
              <KoreanNameSearchInput
                searchQuery={koreanSearchQuery}
                setSearchQuery={setKoreanSearchQuery}
                isSearching={isKoreanSearching}
                onSearch={handleKoreanSearch}
                error={koreanSearchError}
              />

              {/* 국영문 검색 결과 표시 */}
              <KoreanNameSearchResults
                searchResultsByQuery={koreanSearchResults}
                isSearching={isKoreanSearching}
                isSingleMode={koreanIsSingleMode}
                activeTab={koreanActiveTab}
                setActiveTab={setKoreanActiveTab}
                selectedClass={koreanSelectedClass}
                setSelectedClass={setKoreanSelectedClass}
                currentPage={koreanCurrentPage}
                setCurrentPage={setKoreanCurrentPage}
                selectedNames={koreanSelectedNames}
                setSelectedNames={setKoreanSelectedNames}
                copiedId={koreanCopiedId}
                setCopiedId={setKoreanCopiedId}
                onScientificNameFound={(scientificName) => {
                  dispatch({ type: 'SET_MANUAL_INPUT', payload: scientificName });
                  dispatch({ type: 'SET_ACTIVE_TAB', payload: 'manual' });
                }}
                onMultipleScientificNamesFound={(scientificNames) => {
                  dispatch({ type: 'SET_MANUAL_INPUT', payload: scientificNames.join('\n') });
                  dispatch({ type: 'SET_ACTIVE_TAB', payload: 'manual' });
                }}
                onClearResults={handleClearKoreanResults}
              />
            </TabsContent>
          </Tabs>

          {/* 에러 및 로딩 알림 (탭 외부) */}
          {error && activeTab !== 'korean' && (
            <Alert variant="destructive" className="mb-3 mt-4">
              <AlertTriangleIcon className="h-4 w-4" />
              <AlertTitle>오류 발생</AlertTitle>
              <AlertDescription className="flex items-center justify-between">
                <span>{error}</span>
                {(error.includes('API 요청 제한') || error.includes('서버 오류')) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      dispatch({ type: 'SET_ERROR', payload: null });
                      if (activeTab === 'manual') {
                        handleManualValidation();
                      } else {
                        handleFileValidation();
                      }
                    }}
                    className="ml-4"
                  >
                    재시도
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* 오타 검증 중 로딩 */}
          {isTypoValidating && (
            <Alert className="mb-4 mt-4">
              <AlertDescription className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                학명 오타를 검사하고 있습니다...
              </AlertDescription>
            </Alert>
          )}

        </main>
        
        {/* 도움말 모달 */}
        {showUserGuide && (
          <UserGuide 
            isOpen={showUserGuide} 
            onToggle={() => setShowUserGuide(false)} 
          />
        )}
        
        {/* 사용량 경고 모달 */}
        {showWarning && usageInfo && (
          <UsageWarningModal
            used={usageInfo.used}
            limit={usageInfo.limit}
            onClose={hideWarning}
          />
        )}
        
        {/* 고정된 저작권 안내 - 항상 표시 */}
        <div className="fixed bottom-0 left-0 right-0 py-1.5 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm border-t border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-center gap-2 text-[10px]">
            <span className="text-gray-400 dark:text-gray-500">Data sources:</span>
            <span className="text-gray-600 dark:text-gray-400 font-medium">WoRMS</span>
            <span className="text-gray-300 dark:text-gray-600">•</span>
            <span className="text-gray-600 dark:text-gray-400 font-medium">LPSN</span>
            <span className="text-gray-300 dark:text-gray-600">•</span>
            <span className="text-gray-600 dark:text-gray-400 font-medium">CoL</span>
            <span className="text-gray-300 dark:text-gray-600">•</span>
            <span className="text-gray-600 dark:text-gray-400 font-medium">MBRIS</span>
            <span className="text-gray-300 dark:text-gray-600">•</span>
            <span className="text-gray-600 dark:text-gray-400 font-medium">NIBR</span>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}

function Home() {
  return (
    <ValidatorProvider>
      <ValidatorPage />
    </ValidatorProvider>
  )
}

export default Home;
