/**
 * 데스크탑 앱 전용 학명 검증 뷰
 * 
 * ⚠️ 주의: 이 컴포넌트는 데스크탑 앱(Electron/Tauri)에서만 사용됩니다.
 * 웹 앱에서는 표시되지 않습니다.
 */
'use client';

import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useValidation } from '@/app/hooks/useValidation';
import {
  Search,
  Upload,
  FileText,
  Square,
  AlertTriangleIcon,
  HelpCircle
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import AddToMonitoringButton from './AddToMonitoringButton';
import { ValidationResult } from '@/app/lib/types';
import { DatabaseType } from '@/app/types/monitoring';

// 기존 검증 컴포넌트들을 임포트
import ManualInputForm from '../validator/ManualInputForm';
import FileInputForm from '../validator/FileInputForm';
import KoreanNameSearch from '../validator/KoreanNameSearch';
import ProgressIndicator from '../validator/ProgressIndicator';
import ResultsDisplay from '../validator/ResultsDisplay';
import { useValidator } from '../validator/ValidatorContext';
import DesktopUserGuide from './DesktopUserGuide';
import * as api from '../../services/validationAPI';
import { MANUAL_INPUT_LIMIT } from '../../constants';

interface DesktopValidatorViewProps {
  selectedDatabase: string;
  onDatabaseChange: (database: string) => void;
}

export default function DesktopValidatorView({
  selectedDatabase,
  onDatabaseChange
}: DesktopValidatorViewProps) {
  const [activeTab, setActiveTab] = useState('direct');
  const [isCancelled, setIsCancelled] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [monitoringDialogOpen, setMonitoringDialogOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [selectedNameForMonitoring, setSelectedNameForMonitoring] = useState<{
    scientificName: string;
    result: ValidationResult;
  } | null>(null);

  // ValidatorContext 연결 및 공통 훅 사용
  const { state } = useValidator();
  const { manualInput, isLoading, error, manualValidation, fileValidation } = state;

  const {
    currentResults,
    currentFile,
    validateManualInput,
    validateFile,
    validateNameFormat,
    prepareNames,
    dispatch
  } = useValidation(selectedDatabase);

  const databases = [
    { id: 'worms', name: 'WoRMS', emoji: '🌊', color: 'bg-blue-500' },
    { id: 'lpsn', name: 'LPSN', emoji: '🦠', color: 'bg-purple-500' },
    { id: 'col', name: 'CoL', emoji: '🌍', color: 'bg-green-500' }
  ];

  const currentDb = databases.find(db => db.id === selectedDatabase);

  const validCount = currentResults.filter((r) => r.isValid).length;
  const invalidCount = currentResults.filter((r) => !r.isValid).length;

  // 진행률 계산 헬퍼 함수
  const getProgressPercentage = () => {
    if (manualValidation.totalItems === 0) return 0;
    return Math.round((manualValidation.directProgress / manualValidation.totalItems) * 100);
  };

  // 검증 로직들 - 공통 훅 사용
  const handleManualValidation = async () => {
    const names = prepareNames(manualInput);

    if (!validateNameFormat(names)) {
      return;
    }

    if (names.length === 0) {
      dispatch({ type: 'SET_ERROR', payload: '학명을 입력해주세요.' });
      return;
    }

    if (names.length > MANUAL_INPUT_LIMIT) {
      const truncatedNames = names.slice(0, MANUAL_INPUT_LIMIT);
      const removedCount = names.length - MANUAL_INPUT_LIMIT;
      dispatch({ type: 'SET_ERROR', payload: `직접 입력은 최대 ${MANUAL_INPUT_LIMIT}개까지 가능합니다. ${removedCount}개의 학명이 제거되었습니다.` });

      setTimeout(() => {
        dispatch({ type: 'SET_ERROR', payload: null });
        validateManualInput(truncatedNames, isCancelled, setHasSearched);
      }, 3000);
      return;
    }

    await validateManualInput(names, isCancelled, setHasSearched);
  };

  const handleFileValidation = async () => {
    await validateFile(isCancelled, setIsCancelled, setHasSearched);
  };

  const handleRetryValidation = async (scientificName: string) => {
    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({ type: 'SET_LOADING', payload: true });
    
    try {
      const data = await api.validateNamesAPI([scientificName], [selectedDatabase]);
      const resultsList = data?.results || data;
      
      if (resultsList && Array.isArray(resultsList) && resultsList.length > 0) {
        const existingIndex = currentResults.findIndex(r => r.scientificName === scientificName);
        
        if (existingIndex !== -1) {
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
    if (currentResults.length === 0) return;

    try {
      const blob = await api.downloadExcelAPI(currentResults, selectedDatabase);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `scientific_names_validation_${selectedDatabase}_${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      dispatch({ type: 'SET_ERROR', payload: '엑셀 다운로드 중 오류가 발생했습니다.' });
    }
  };

  const handleClearResults = () => {
    dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: [] } });
    setHasSearched(false);
  };

  const handleCancel = () => {
    setIsCancelled(true);
    dispatch({ type: 'SET_LOADING', payload: false });
    dispatch({ type: 'RESET_PROGRESS' });
  };

  const handleAddToMonitoring = (scientificName: string, result: ValidationResult) => {
    setSelectedNameForMonitoring({ scientificName, result });
    setMonitoringDialogOpen(true);
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900">
      {/* 상단 툴바 */}
      <div className="desktop-card-header border-b">
        <div className="flex items-center justify-between">
          {/* 도움말 버튼 (왼쪽) */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsHelpOpen(true)}
            className="flex items-center gap-1 px-3 py-1 h-8 text-sm"
          >
            <HelpCircle className="desktop-icon-sm" />
            도움말
          </Button>

          {/* 진행률 및 중지 버튼 (오른쪽) */}
          <div className="flex items-center gap-2">
          {/* 진행률 표시 */}
          {isLoading && (
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <div className="w-16 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${getProgressPercentage()}%` }}
                />
              </div>
              <span>{getProgressPercentage()}%</span>
            </div>
          )}

          {isLoading && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCancel}
              className="flex items-center gap-1 px-3 py-1 h-8 text-sm"
            >
              <Square className="desktop-icon-sm" />
              중지
            </Button>
          )}
          </div>
        </div>

        {/* 학명 데이터베이스 선택 - 카드 형태로 중앙 정렬 */}
        <div className="mt-6 w-full flex flex-col items-center">
          <p className="desktop-section-header font-bold mb-4" style={{ fontSize: '1.0625rem' }}>학명 데이터베이스</p>
          <div className="flex items-center justify-center gap-4 mb-6">
            {databases.map((db) => (
              <Card
                key={db.id}
                className={`cursor-pointer transition-all hover:shadow-md ${
                  selectedDatabase === db.id
                    ? 'ring-2 ring-blue-500 bg-blue-100 dark:bg-blue-900/40 border-blue-300 dark:border-blue-700'
                    : 'hover:border-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
                onClick={() => onDatabaseChange(db.id)}
              >
                <CardContent className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{db.emoji}</span>
                    <div className="min-w-[80px]">
                      <p className="text-base font-medium">{db.name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {db.id === 'worms' ? '해양생물' :
                         db.id === 'col' ? '종합 DB' :
                         '원핵생물'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* 메인 콘텐츠 영역 */}
      <div className="flex-1 p-6 overflow-hidden">
        <div className="h-full">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full">
            <TabsList className="grid w-full grid-cols-3 mb-6">
              <TabsTrigger value="direct" className="desktop-tab-trigger flex items-center justify-center gap-2">
                <FileText className="desktop-icon-sm" />
                직접 입력
              </TabsTrigger>
              <TabsTrigger value="upload" className="desktop-tab-trigger flex items-center justify-center gap-2">
                <Upload className="desktop-icon-sm" />
                파일 업로드
              </TabsTrigger>
              <TabsTrigger value="search" className="desktop-tab-trigger flex items-center justify-center gap-2">
                <Search className="desktop-icon-sm" />
                국명 검색
              </TabsTrigger>
            </TabsList>

            <div className="h-[calc(100%-4rem)] overflow-hidden">
              <TabsContent value="direct" className="h-full mt-0">
                <div className="h-full border rounded-lg p-6 overflow-y-auto">
                  <ManualInputForm
                    manualInput={manualInput}
                    onInputChange={(value) => dispatch({ type: 'SET_MANUAL_INPUT', payload: value })}
                    onValidate={handleManualValidation}
                    selectedDatabase={selectedDatabase}
                    isLoading={isLoading}
                    error={error}
                  />
                  
                  {error && (
                    <Alert variant="destructive" className="mt-4">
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
                              handleManualValidation();
                            }}
                            className="ml-4"
                          >
                            재시도
                          </Button>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}

                  <ProgressIndicator
                    isLoading={isLoading}
                    activeTab="manual"
                    manualValidation={manualValidation}
                    fileValidation={fileValidation}
                    onCancel={handleCancel}
                  />

                  {(hasSearched || currentResults.length > 0) && (
                    <ResultsDisplay
                      results={currentResults}
                      validCount={validCount}
                      invalidCount={invalidCount}
                      onDownloadExcel={downloadExcel}
                      selectedDatabase={selectedDatabase}
                      onClearResults={handleClearResults}
                      onRetryValidation={handleRetryValidation}
                      hasSearched={hasSearched}
                      showDownloadButton={true}
                      isDesktop={true}
                      onAddToMonitoring={handleAddToMonitoring}
                    />
                  )}
                </div>
              </TabsContent>

              <TabsContent value="upload" className="h-full mt-0">
                <div className="h-full border rounded-lg p-6 overflow-y-auto">
                  <FileInputForm
                    file={currentFile}
                    onFileChange={(file) => dispatch({ type: 'SET_FILE', payload: { database: selectedDatabase, file: file } })}
                    onValidate={handleFileValidation}
                    selectedDatabase={selectedDatabase}
                    isLoading={isLoading}
                    error={error}
                  />
                  
                  {error && (
                    <Alert variant="destructive" className="mt-4">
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
                              handleFileValidation();
                            }}
                            className="ml-4"
                          >
                            재시도
                          </Button>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}

                  <ProgressIndicator
                    isLoading={isLoading}
                    activeTab="file"
                    manualValidation={manualValidation}
                    fileValidation={fileValidation}
                    onCancel={handleCancel}
                  />

                  {(hasSearched || currentResults.length > 0) && (
                    <ResultsDisplay
                      results={currentResults}
                      validCount={validCount}
                      invalidCount={invalidCount}
                      onDownloadExcel={downloadExcel}
                      selectedDatabase={selectedDatabase}
                      onClearResults={handleClearResults}
                      onRetryValidation={handleRetryValidation}
                      hasSearched={hasSearched}
                      showDownloadButton={true}
                      isDesktop={true}
                      onAddToMonitoring={handleAddToMonitoring}
                    />
                  )}
                </div>
              </TabsContent>

              <TabsContent value="search" className="h-full mt-0">
                <div className="h-full border rounded-lg p-6 overflow-y-auto">
                  <KoreanNameSearch
                    onScientificNameFound={(scientificName) => {
                      // 학명이 발견되면 직접 입력 탭으로 전환하고 자동 입력
                      dispatch({ type: 'SET_MANUAL_INPUT', payload: scientificName });
                      setActiveTab('direct');
                    }}
                    onMultipleScientificNamesFound={(scientificNames) => {
                      // 여러 학명을 직접 입력 탭으로 전환하고 자동 입력
                      dispatch({ type: 'SET_MANUAL_INPUT', payload: scientificNames.join('\n') });
                      setActiveTab('direct');
                    }}
                  />
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </div>

      {/* 하단 상태 표시줄 */}
      <div className="flex items-center justify-between p-3 border-t bg-gray-50 text-sm text-gray-600">
        <div className="flex items-center gap-4">
          <span className="text-sm">총 검증: {currentResults.length}개</span>
          <span className="text-sm">유효: {validCount}개</span>
          <span className="text-sm">무효: {invalidCount}개</span>
          <span className="text-sm">현재 DB: {currentDb?.name || selectedDatabase}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm">상태:</span>
          <Badge variant={isLoading ? "default" : "secondary"} className="text-xs px-2 py-0.5">
            {isLoading ? "검증 중" : "대기"}
          </Badge>
        </div>
      </div>

      {/* 모니터링 추가 다이얼로그 */}
      {selectedNameForMonitoring && (
        <AddToMonitoringButton
          scientificName={selectedNameForMonitoring.scientificName}
          database={selectedDatabase as DatabaseType}
          validationResult={selectedNameForMonitoring.result}
          open={monitoringDialogOpen}
          onOpenChange={setMonitoringDialogOpen}
        />
      )}

      {/* 도움말 모달 */}
      <DesktopUserGuide
        isOpen={isHelpOpen}
        onToggle={() => setIsHelpOpen(!isHelpOpen)}
      />
    </div>
  );
}