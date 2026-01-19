'use client';

import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import JobCreateForm from './JobCreateForm';
import { SchedulerExecutor } from '@/app/services/schedulerValidationService';
import type { ValidationJob, SchedulerStatus } from '@/app/types/scheduler';

/**
 * 자동 검증 스케줄러 메인 페이지
 *
 * 기능:
 * 1. Excel 파일 업로드
 * 2. 작업 생성 및 설정
 * 3. 작업 목록 조회
 * 4. 진행 상황 모니터링
 */
export default function SchedulerPage() {
  const [jobs, setJobs] = useState<ValidationJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<SchedulerStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const executorRef = useRef<SchedulerExecutor | null>(null);

  // 작업 목록 로드
  const loadJobs = async () => {
    try {
      setLoading(true);
      const result = await invoke<ValidationJob[]>('get_all_validation_jobs');
      setJobs(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  // 작업 상태 조회
  const loadStatus = async (jobId: string) => {
    try {
      const result = await invoke<SchedulerStatus>('get_scheduler_status', {
        jobId,
      });
      setStatus(result);
    } catch (err) {
      console.error('Failed to load status:', err);
    }
  };

  // 초기 로드
  useEffect(() => {
    loadJobs();
  }, []);

  // 선택된 작업 상태 주기적 업데이트
  useEffect(() => {
    if (!selectedJobId) return;

    loadStatus(selectedJobId);
    const interval = setInterval(() => loadStatus(selectedJobId), 5000);
    return () => clearInterval(interval);
  }, [selectedJobId]);

  // 컴포넌트 언마운트 시 executor 정리
  useEffect(() => {
    return () => {
      if (executorRef.current) {
        executorRef.current.stop();
        executorRef.current = null;
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* 헤더 */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            자동 검증 스케줄러
          </h1>
          <p className="mt-2 text-gray-600">
            대량 학명 데이터를 백그라운드에서 자동으로 검증합니다
          </p>
          <div className="mt-3 p-3 bg-blue-50 border-l-4 border-blue-500 text-sm text-gray-700">
            <p className="font-medium mb-1">💡 사용 권장 사항</p>
            <ul className="space-y-0.5 ml-2">
              <li>• <strong>연간 대규모 갱신</strong>에 적합 (수천 개 데이터, 장기간 처리)</li>
              <li>• 일반적인 소량 검증(수십~수백 개)은 "학명 검증" 탭을 사용하세요</li>
              <li>• 작업 완료 후 삭제 또는 보관 권장 (다음 해 재사용 가능)</li>
            </ul>
          </div>
        </div>

        {/* 에러 표시 */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {/* 메인 컨텐츠 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 왼쪽: 작업 목록 */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">작업 목록</h2>
              <button
                onClick={loadJobs}
                disabled={loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? '로딩 중...' : '새로고침'}
              </button>
            </div>

            {jobs.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>등록된 작업이 없습니다</p>
                <p className="text-sm mt-2">
                  새 작업을 생성하려면 아래 양식을 사용하세요
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {jobs.map((job) => (
                  <div
                    key={job.id}
                    onClick={() => setSelectedJobId(job.id)}
                    className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                      selectedJobId === job.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium">{job.name}</h3>
                      <span
                        className={`px-2 py-1 text-xs rounded-full ${
                          job.status === 'running'
                            ? 'bg-green-100 text-green-800'
                            : job.status === 'paused'
                            ? 'bg-yellow-100 text-yellow-800'
                            : job.status === 'completed'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                    <div className="mt-2 text-sm text-gray-600">
                      <p>총 {job.totalCount}종</p>
                      <p>일일 할당량: {job.dailyQuota}종</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 오른쪽: 작업 상태 */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">진행 상황</h2>

            {!selectedJobId ? (
              <div className="text-center py-8 text-gray-500">
                <p>작업을 선택하세요</p>
              </div>
            ) : !status ? (
              <div className="text-center py-8 text-gray-500">
                <p>상태 로딩 중...</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* 진행률 바 */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">전체 진행률</span>
                    <span className="text-sm text-gray-600">
                      {status.progress}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-4">
                    <div
                      className="bg-blue-600 h-4 rounded-full transition-all"
                      style={{ width: `${status.progress}%` }}
                    />
                  </div>
                </div>

                {/* 통계 */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-600">전체</p>
                    <p className="text-2xl font-bold">{status.totalCount}</p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-600">완료</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {status.completedCount}
                    </p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-600">성공</p>
                    <p className="text-2xl font-bold text-green-600">
                      {status.successCount}
                    </p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-600">실패</p>
                    <p className="text-2xl font-bold text-red-600">
                      {status.failedCount}
                    </p>
                  </div>
                </div>

                {/* 제어 버튼 */}
                <div className="pt-4 border-t space-y-2">
                  {status.jobStatus === 'running' ? (
                    <button
                      onClick={async () => {
                        try {
                          // Executor 중지
                          if (executorRef.current) {
                            executorRef.current.stop();
                            executorRef.current = null;
                          }

                          // DB 상태 업데이트
                          await invoke('pause_scheduler_job', {
                            jobId: selectedJobId,
                          });
                          await loadStatus(selectedJobId);
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : String(err)
                          );
                        }
                      }}
                      className="w-full px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700"
                    >
                      일시 정지
                    </button>
                  ) : status.jobStatus === 'paused' ? (
                    <button
                      onClick={async () => {
                        try {
                          // DB 상태 업데이트
                          await invoke('resume_scheduler_job', {
                            jobId: selectedJobId,
                          });

                          // Executor 재시작
                          if (!executorRef.current) {
                            executorRef.current = new SchedulerExecutor(selectedJobId);
                            const selectedJob = jobs.find(j => j.id === selectedJobId);
                            if (selectedJob) {
                              await executorRef.current.start(
                                selectedJob.config.batchSize,
                                selectedJob.config.batchInterval,
                                selectedJob.config.dailyQuota,
                                selectedJob.config.workingHours
                              );
                            }
                          }

                          await loadStatus(selectedJobId);
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : String(err)
                          );
                        }
                      }}
                      className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                    >
                      재개
                    </button>
                  ) : (
                    <button
                      onClick={async () => {
                        try {
                          // DB 상태 업데이트
                          await invoke('start_scheduler_job', {
                            jobId: selectedJobId,
                          });

                          // Executor 시작
                          if (!executorRef.current) {
                            executorRef.current = new SchedulerExecutor(selectedJobId);
                            const selectedJob = jobs.find(j => j.id === selectedJobId);
                            if (selectedJob) {
                              await executorRef.current.start(
                                selectedJob.config.batchSize,
                                selectedJob.config.batchInterval,
                                selectedJob.config.dailyQuota,
                                selectedJob.config.workingHours
                              );
                            }
                          }

                          await loadStatus(selectedJobId);
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : String(err)
                          );
                        }
                      }}
                      className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      시작
                    </button>
                  )}
                </div>

                {/* 마지막 업데이트 */}
                <p className="text-xs text-gray-500 text-center">
                  마지막 업데이트:{' '}
                  {new Date(status.lastUpdated).toLocaleString('ko-KR')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 하단: 새 작업 생성 */}
        <div className="mt-6 bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">새 작업 생성</h2>
          <JobCreateForm onJobCreated={loadJobs} />
        </div>
      </div>
    </div>
  );
}
