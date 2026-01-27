'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import type {
  ValidationJob,
  ExcelFileInfo,
  SchedulerDatabaseType,
} from '@/app/types/scheduler';
import { SchedulerLimitManager } from '@/app/lib/scheduler-limits';
import { WormsQuotaManager } from '@/app/lib/worms-quota';
import {
  calculateSchedule,
  validateSchedule,
  formatDateRange,
  clampDailyQuota
} from '@/app/lib/scheduler-date-calculator';

interface JobCreateFormProps {
  onJobCreated: () => void;
}

type Step = 1 | 2 | 3;

/**
 * 자동 검증 작업 생성 폼 (3단계 위저드)
 *
 * Step 1: 파일 업로드
 * Step 2: 데이터베이스 선택 (WoRMS/LPSN)
 * Step 3: 일정 설정 (시작일, 종료일, 일일 할당량)
 */
export default function JobCreateForm({ onJobCreated }: JobCreateFormProps) {
  // 단계 관리
  const [currentStep, setCurrentStep] = useState<Step>(1);

  // Step 1: 파일 정보
  const [filePath, setFilePath] = useState<string>('');
  const [fileInfo, setFileInfo] = useState<ExcelFileInfo | null>(null);

  // Step 2: 데이터베이스 선택
  const [database, setDatabase] = useState<SchedulerDatabaseType>('worms');

  // Step 3: 일정 설정
  const [jobName, setJobName] = useState('');
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date>(() => {
    const date = new Date();
    date.setDate(date.getDate() + 15);
    return date;
  });
  const [dailyQuota, setDailyQuota] = useState(200);

  // UI 상태
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // WoRMS 쿼터 (Step 2에서 표시)
  const wormsQuota = WormsQuotaManager.getCurrentYearQuota();
  const wormsQuotaCheck = WormsQuotaManager.canCreateJob();

  // 시간당 처리 속도 포맷팅 (메모이제이션)
  const formatHourlyRate = useCallback((rate: number) => {
    if (rate >= 10) {
      return `${Math.round(rate)}종/시간`;
    }

    const fixed = rate.toFixed(1);
    const trimmed = fixed.endsWith('.0') ? fixed.slice(0, -2) : fixed;
    return `${trimmed}종/시간`;
  }, []);

  // ============================================================================
  // Step 1: 파일 선택
  // ============================================================================

  const handleFileSelect = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: 'Spreadsheet',
            extensions: ['xlsx', 'xls', 'csv'],
          },
        ],
      });

      if (!selected || typeof selected !== 'string') {
        return;
      }

      setLoading(true);
      setError(null);
      setFilePath(selected);

      // 파일 확장자 확인
      const ext = selected.toLowerCase().split('.').pop();
      let info: ExcelFileInfo;

      if (ext === 'csv') {
        info = await invoke<ExcelFileInfo>('get_csv_info', {
          filePath: selected,
        });
      } else {
        info = await invoke<ExcelFileInfo>('get_excel_info', {
          filePath: selected,
        });
      }

      setFileInfo(info);

      // 자동으로 작업 이름 설정
      const fileName = info.fileName.replace(/\.(xlsx|xls|csv)$/i, '');
      const today = new Date().toISOString().slice(0, 10);
      setJobName(`${fileName} (${today})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  // ============================================================================
  // Step 3: 일정 계산 및 검증
  // ============================================================================

  const scheduleCalculation = fileInfo
    ? calculateSchedule(fileInfo.validRows, startDate, dailyQuota, database)
    : null;

  const scheduleValidation = scheduleCalculation
    ? validateSchedule(scheduleCalculation, startDate, endDate)
    : null;

  // 일일 할당량 변경 시 종료일 자동 조정
  useEffect(() => {
    if (fileInfo && currentStep === 3) {
      const calc = calculateSchedule(fileInfo.validRows, startDate, dailyQuota, database);
      setEndDate(calc.customEndDate);
    }
  }, [dailyQuota, database, fileInfo, startDate, currentStep]);

  // 데이터베이스 변경 시 일일 할당량을 허용 범위로 조정
  useEffect(() => {
    setDailyQuota((prev) => clampDailyQuota(prev, database));
  }, [database]);

  // ============================================================================
  // 작업 생성
  // ============================================================================

  const handleCreateJob = async () => {
    if (!fileInfo || !filePath || !scheduleValidation) {
      setError('필수 정보가 누락되었습니다.');
      return;
    }

    if (!scheduleValidation.valid) {
      setError(scheduleValidation.errors.join('\n'));
      return;
    }

    // 경고만 있는 경우 사용자 확인
    if (scheduleValidation.warnings.length > 0) {
      const confirmed = confirm(
        `다음 경고사항을 확인하세요:\n\n${scheduleValidation.warnings.join('\n')}\n\n계속 진행하시겠습니까?`
      );
      if (!confirmed) {
        return;
      }
    }

    try {
      setLoading(true);
      setError(null);

      // 파일 파싱
      const ext = filePath.toLowerCase().split('.').pop();
      let speciesItems;

      if (ext === 'csv') {
        speciesItems = await invoke('parse_csv_file', { filePath });
      } else {
        speciesItems = await invoke('parse_excel_file', { filePath });
      }

      // 작업 생성
      const now = new Date().toISOString();
      // scheduleCalculation은 이미 검증되었으므로 customDailyQuota 직접 사용
      if (!scheduleCalculation) {
        throw new Error('스케줄 계산 정보가 없습니다.');
      }
      const effectiveDailyQuota = scheduleCalculation.customDailyQuota;
      const durationDays = scheduleCalculation.customDays;

      const job: ValidationJob = {
        id: crypto.randomUUID(),
        name: jobName.trim(),
        database,
        totalCount: fileInfo.validRows,
        dailyQuota: effectiveDailyQuota,
        durationDays,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        status: 'pending',
        config: {
          jobName: jobName.trim(),
          totalSpecies: fileInfo.validRows,
          dailyQuota: effectiveDailyQuota,
          durationDays,
          startSchedule: {
            mode: 'scheduled',
            startDateTime: startDate.toISOString(),
            timezone: 'Asia/Seoul',
            autoStart: false,
          },
          workingHours: {
            start: 9,
            end: database === 'worms' ? 14 : 17 // WoRMS: 5시간, LPSN: 8시간
          },
          batchSize: 10,
          batchInterval: 25,
          maxRetries: 3,
          retryDelay: 60,
          priority: 'normal',
          notifications: {
            onComplete: true,
            onDailyQuotaReached: false,
            onError: true,
            soundEnabled: true,
          },
          rateLimiting: {
            maxRequestsPerMinute: database === 'worms' ? 60 : 120,
            respectServerLimits: true,
          },
        },
        createdAt: now,
        updatedAt: now,
      };

      await invoke('create_validation_job', {
        job,
        speciesItems,
      });

      // WoRMS 쿼터 등록
      if (database === 'worms') {
        WormsQuotaManager.registerJob(
          job.id,
          job.name,
          job.totalCount,
          job.startDate,
          job.endDate
        );
      }

      // 실행 기록 추가
      SchedulerLimitManager.addExecutionRecord(job.id, job.name);

      // 폼 초기화
      setCurrentStep(1);
      setFilePath('');
      setFileInfo(null);
      setDatabase('worms');
      setJobName('');
      setDailyQuota(200);
      setStartDate(new Date());
      const newEndDate = new Date();
      newEndDate.setDate(newEndDate.getDate() + 15);
      setEndDate(newEndDate);

      // 부모 컴포넌트에 알림
      onJobCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  // ============================================================================
  // 단계별 UI 렌더링
  // ============================================================================

  return (
    <div className="space-y-6">
      {/* 단계 표시 (Progress Bar) */}
      <div className="flex items-center justify-between">
        {[1, 2, 3].map((step) => (
          <div key={step} className="flex items-center flex-1">
            <div
              className={`
                flex items-center justify-center w-10 h-10 rounded-full font-semibold text-sm
                ${currentStep >= step ? 'bg-blue-600 text-white' : 'bg-gray-300 text-gray-600'}
              `}
            >
              {step}
            </div>
            {step < 3 && (
              <div
                className={`
                  flex-1 h-1 mx-2
                  ${currentStep > step ? 'bg-blue-600' : 'bg-gray-300'}
                `}
              />
            )}
          </div>
        ))}
      </div>

      {/* 단계별 제목 */}
      <div className="text-center">
        <h3 className="text-lg font-semibold text-gray-900">
          {currentStep === 1 && 'Step 1: 파일 업로드'}
          {currentStep === 2 && 'Step 2: 데이터베이스 선택'}
          {currentStep === 3 && 'Step 3: 일정 설정'}
        </h3>
        <p className="text-sm text-gray-600 mt-1">
          {currentStep === 1 && '검증할 학명 목록이 담긴 Excel/CSV 파일을 선택하세요'}
          {currentStep === 2 && '검증에 사용할 데이터베이스를 선택하세요'}
          {currentStep === 3 && '작업 일정과 처리 속도를 설정하세요'}
        </p>
      </div>

      {/* Step 1: 파일 업로드 */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
            <button
              onClick={handleFileSelect}
              disabled={loading}
              className="px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? '파일 분석 중...' : '파일 선택'}
            </button>
            <p className="mt-4 text-sm text-gray-600">
              지원 형식: Excel (.xlsx, .xls), CSV (.csv)
            </p>
          </div>

          {fileInfo && (
            <>
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <h4 className="text-sm font-semibold text-green-900 mb-2">✓ 파일 업로드 완료</h4>
                <div className="text-sm text-green-800 space-y-1">
                  <p><strong>파일명:</strong> {fileInfo.fileName}</p>
                  <p><strong>전체 행:</strong> {fileInfo.totalRows}개</p>
                  <p><strong>유효 행:</strong> {fileInfo.validRows}개</p>
                  <p><strong>시트:</strong> {fileInfo.sheetName}</p>
                </div>
              </div>

              <button
                onClick={() => setCurrentStep(2)}
                className="w-full px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700"
              >
                다음 단계 →
              </button>
            </>
          )}
        </div>
      )}

      {/* Step 2: 데이터베이스 선택 */}
      {currentStep === 2 && fileInfo && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* WoRMS 카드 */}
            <button
              onClick={() => setDatabase('worms')}
              disabled={!wormsQuotaCheck.allowed}
              className={`
                p-6 border-2 rounded-lg text-left transition-all
                ${database === 'worms'
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-gray-300 hover:border-blue-300'
                }
                ${!wormsQuotaCheck.allowed ? 'opacity-50 cursor-not-allowed' : ''}
              `}
            >
              <h4 className="text-lg font-semibold text-gray-900 mb-2">WoRMS</h4>
              <p className="text-sm text-gray-600 mb-3">
                실시간 API 검증 (해양 생물)
              </p>
              <div className="text-xs text-gray-500 space-y-1">
                <p>• 권장: 200종/일</p>
                <p>• 처리 시간: 하루 5시간 분산</p>
                <p>• 연간 제한: {wormsQuota.usedCount}/{wormsQuota.maxCount}회</p>
              </div>
              {!wormsQuotaCheck.allowed && (
                <p className="mt-3 text-xs font-semibold text-red-600">
                  {wormsQuotaCheck.message}
                </p>
              )}
              {wormsQuotaCheck.allowed && (
                <p className="mt-3 text-xs font-semibold text-green-600">
                  남은 횟수: {wormsQuotaCheck.remaining}회
                </p>
              )}
            </button>

            {/* LPSN 카드 */}
            <button
              onClick={() => setDatabase('lpsn')}
              className={`
                p-6 border-2 rounded-lg text-left transition-all
                ${database === 'lpsn'
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-gray-300 hover:border-blue-300'
                }
              `}
            >
              <h4 className="text-lg font-semibold text-gray-900 mb-2">LPSN</h4>
              <p className="text-sm text-gray-600 mb-3">
                Supabase 데이터 (세균)
              </p>
              <div className="text-xs text-gray-500 space-y-1">
                <p>• 권장: 500종/일</p>
                <p>• 처리 시간: 하루 8시간 분산</p>
                <p>• 연간 제한: 없음</p>
              </div>
            </button>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setCurrentStep(1)}
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50"
            >
              ← 이전
            </button>
            <button
              onClick={() => setCurrentStep(3)}
              disabled={database === 'worms' && !wormsQuotaCheck.allowed}
              className="flex-1 px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              다음 →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: 일정 설정 */}
      {currentStep === 3 && fileInfo && scheduleCalculation && (
        <div className="space-y-4">
          {/* 작업 이름 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              작업 이름
            </label>
            <input
              type="text"
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              placeholder="예: 2025년 연간 학명 업데이트"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* 시작일 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              시작일
            </label>
            <input
              type="date"
              value={startDate.toISOString().slice(0, 10)}
              onChange={(e) => setStartDate(new Date(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* 일일 할당량 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              일일 처리 할당량 (하루 {scheduleCalculation.hoursPerDay}시간 기준):{' '}
              <span className="font-bold text-blue-600">{dailyQuota}종</span>
            </label>
            <input
              type="range"
              min={scheduleCalculation.minDailyQuota}
              max={scheduleCalculation.maxDailyQuota}
              step={10}
              value={dailyQuota}
              onChange={(e) => setDailyQuota(clampDailyQuota(Number(e.target.value), database))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>최소: {scheduleCalculation.minDailyQuota}종</span>
              <span className="text-green-600 font-semibold">
                권장: {scheduleCalculation.recommendedDailyQuota}종
              </span>
              <span>최대: {scheduleCalculation.maxDailyQuota}종</span>
            </div>
          </div>

          {/* 시간당 처리 속도 패널 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
            <div className="p-3 border border-gray-200 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">최대 속도</p>
              <p className="text-base font-semibold text-gray-900">
                {formatHourlyRate(scheduleCalculation.maxHourlyRate)}
              </p>
              <p className="text-xs text-gray-500">
                ({scheduleCalculation.maxDailyQuota}종/일)
              </p>
            </div>
            <div className="p-3 border border-green-200 rounded-lg bg-green-50">
              <p className="text-xs font-semibold text-green-700 mb-1">권장 속도</p>
              <p className="text-base font-semibold text-green-800">
                {formatHourlyRate(scheduleCalculation.recommendedHourlyRate)}
              </p>
              <p className="text-xs text-green-700">
                ({scheduleCalculation.recommendedDailyQuota}종/일)
              </p>
            </div>
            <div className="p-3 border border-blue-200 rounded-lg bg-blue-50">
              <p className="text-xs font-semibold text-blue-700 mb-1">현재 설정</p>
              <p className="text-base font-semibold text-blue-900">
                {formatHourlyRate(scheduleCalculation.customHourlyRate)}
              </p>
              <p className="text-xs text-blue-700">
                ({scheduleCalculation.customDailyQuota}종/일)
              </p>
            </div>
          </div>
          <p className="text-xs text-gray-500 -mt-1">
            하루 {scheduleCalculation.hoursPerDay}시간 분산 처리 기준 (WoRMS 5시간, LPSN 8시간)
          </p>

          {/* 종료일 (자동 계산) */}
          <div className="p-4 bg-gray-50 border border-gray-300 rounded-lg">
            <h4 className="text-sm font-semibold text-gray-900 mb-2">자동 계산된 일정</h4>
            <div className="text-sm text-gray-700 space-y-1">
              <p><strong>종료일:</strong> {endDate.toLocaleDateString('ko-KR')}</p>
              <p><strong>처리 기간:</strong> {scheduleCalculation.customDays}일</p>
              <p><strong>전체 학명:</strong> {fileInfo.validRows}개</p>
              <p>
                <strong>일일 처리:</strong> {scheduleCalculation.customDailyQuota}개
                {dailyQuota !== scheduleCalculation.customDailyQuota && (
                  <span className="text-xs text-gray-500 ml-2">
                    (슬라이더 {dailyQuota}에서 조정됨)
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* 일정 비교 */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h4 className="text-sm font-semibold text-blue-900 mb-2">일정 비교</h4>
            <div className="text-xs text-blue-800 space-y-1">
              <p>
                <strong>최대 속도:</strong> {scheduleCalculation.minDays}일
                ({formatDateRange(startDate, scheduleCalculation.minEndDate)})
              </p>
              <p className="text-green-700 font-semibold">
                <strong>권장 속도:</strong> {scheduleCalculation.recommendedDays}일
                ({formatDateRange(startDate, scheduleCalculation.recommendedEndDate)})
              </p>
              <p>
                <strong>현재 설정:</strong> {scheduleCalculation.customDays}일
                ({formatDateRange(startDate, scheduleCalculation.customEndDate)})
              </p>
            </div>
          </div>

          {/* 검증 결과 */}
          {scheduleValidation && scheduleValidation.warnings.length > 0 && (
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <h4 className="text-sm font-semibold text-yellow-900 mb-2">⚠️ 경고</h4>
              <ul className="text-sm text-yellow-800 space-y-1">
                {scheduleValidation.warnings.map((warning, idx) => (
                  <li key={idx}>• {warning}</li>
                ))}
              </ul>
            </div>
          )}

          {scheduleValidation && !scheduleValidation.valid && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <h4 className="text-sm font-semibold text-red-900 mb-2">❌ 오류</h4>
              <ul className="text-sm text-red-800 space-y-1">
                {scheduleValidation.errors.map((err, idx) => (
                  <li key={idx}>• {err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 에러 표시 */}
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <h4 className="text-sm font-semibold text-red-900 mb-2">❌ 오류</h4>
              <p className="text-sm text-red-800 whitespace-pre-line">{error}</p>
            </div>
          )}

          {/* 버튼 */}
          <div className="flex gap-3">
            <button
              onClick={() => setCurrentStep(2)}
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50"
            >
              ← 이전
            </button>
            <button
              onClick={handleCreateJob}
              disabled={loading || !jobName.trim() || (scheduleValidation ? !scheduleValidation.valid : true)}
              className="flex-1 px-6 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? '생성 중...' : '작업 생성'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
