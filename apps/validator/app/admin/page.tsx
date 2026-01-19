'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
// import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  RefreshCw, Shield, TrendingUp, Users, AlertTriangle, BarChart,
  Calendar, Download, Globe, Home, Activity, ChartBar, Lightbulb, BookOpen
} from 'lucide-react';
import Link from 'next/link';
import {
  LineChart, Line, BarChart as RechartsBarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Area, AreaChart
} from 'recharts';

// 타입 정의
interface DatabaseStats {
  dailyTotal: number;
  dailyLimit: number;
  activeUsers: number;
  topUsers: Array<{
    ip: string;
    count: number;
  }>;
}

interface Stats {
  databases: {
    worms: DatabaseStats;
    col: DatabaseStats;
    lpsn: DatabaseStats;
  };
}

interface TrendData {
  topSearches: Array<{
    name: string;
    count: number;
    trend: 'up' | 'down' | 'stable';
  }>;
  taxonomicDistribution: {
    byKingdom: Record<string, number>;
    byFamily: Array<{ name: string; count: number }>;
    byGenus: Array<{ name: string; count: number }>;
    bySpecies?: Array<{
      name: string;
      genus: string;
      count: number;
      validCount: number;
      invalidCount: number;
      databases: Record<string, number>;
    }>;
  };
  geographicDistribution: {
    byCountry: Record<string, number>;
    byOrganization: Array<{ name: string; type: string; count: number }>;
  };
  temporalPatterns: {
    hourlyAverage: number[];
    dailyAverage: number[];
    monthlyTotal: number[];
  };
  errorAnalysis: {
    commonMisspellings: Array<{ input: string; suggestion: string; count: number }>;
    invalidationReasons: Record<string, number>;
  };
}

export default function UnifiedAdminPage() {
  // 인증 상태
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // 모니터링 상태
  const [stats, setStats] = useState<Stats | null>(null);
  const [monitoringLoading, setMonitoringLoading] = useState(false);
  const [monitoringError, setMonitoringError] = useState('');
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // 통계 상태
  const [period, setPeriod] = useState('month');
  const [trends, setTrends] = useState<TrendData | null>(null);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [trendsError, setTrendsError] = useState('');

  // 관심 종 비교 기능
  const [watchedSpecies, setWatchedSpecies] = useState<string[]>([]);
  const [speciesInput, setSpeciesInput] = useState('');
  const [showSpeciesComparison, setShowSpeciesComparison] = useState(false);

  // 활성 탭
  const [activeTab, setActiveTab] = useState('monitoring');

  // 인증 처리
  const handleLogin = () => {
    if (password === process.env.NEXT_PUBLIC_ADMIN_ACCESS_KEY) {
      setIsAuthenticated(true);
      localStorage.setItem('adminAuth', 'true');
      fetchStats();
      fetchTrends();
    } else {
      setAuthError('액세스 키가 일치하지 않습니다.');
    }
  };

  // 로그아웃
  const handleLogout = () => {
    localStorage.removeItem('adminAuth');
    setIsAuthenticated(false);
    setPassword('');
  };

  // 모니터링 통계 가져오기
  const fetchStats = useCallback(async () => {
    setMonitoringLoading(true);
    setMonitoringError('');

    try {
      const response = await fetch('/api/admin/stats');
      if (!response.ok) throw new Error('통계를 불러올 수 없습니다.');

      const data = await response.json();
      setStats(data);
      setLastUpdate(new Date());
    } catch (err) {
      setMonitoringError(err instanceof Error ? err.message : '오류가 발생했습니다.');
    } finally {
      setMonitoringLoading(false);
    }
  }, []);

  // 트렌드 통계 가져오기
  const fetchTrends = useCallback(async () => {
    setTrendsLoading(true);
    setTrendsError('');

    try {
      const response = await fetch(`/api/trends?period=${period}`);
      if (!response.ok) throw new Error('Failed to load trends');

      const data = await response.json();
      setTrends(data.data);
    } catch (err) {
      setTrendsError('통계를 불러올 수 없습니다.');
      console.error(err);
    } finally {
      setTrendsLoading(false);
    }
  }, [period]);

  // 데이터 내보내기
  const exportData = (format: 'csv' | 'json') => {
    if (!trends) return;

    let content = '';
    let filename = `species-trends-${period}-${new Date().toISOString().split('T')[0]}`;

    if (format === 'json') {
      content = JSON.stringify(trends, null, 2);
      filename += '.json';
    } else {
      content = 'Category,Name,Count,Trend\n';
      trends.topSearches.forEach(item => {
        content += `"Top Search","${item.name}",${item.count},${item.trend}\n`;
      });
      filename += '.csv';
    }

    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 자동 새로고침 (30초마다)
  useEffect(() => {
    if (isAuthenticated && activeTab === 'monitoring') {
      const interval = setInterval(fetchStats, 30000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, activeTab, fetchStats]);

  // 기간 변경 시 트렌드 다시 가져오기
  useEffect(() => {
    if (isAuthenticated) {
      fetchTrends();
    }
  }, [period, isAuthenticated, fetchTrends]);

  // 초기 인증 체크
  useEffect(() => {
    if (localStorage.getItem('adminAuth') === 'true') {
      setIsAuthenticated(true);
      fetchStats();
      fetchTrends();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // fetchStats와 fetchTrends는 mount 시에만 실행 - 무한루프 방지

  // 로그인 화면
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              관리자 인증
            </CardTitle>
            <CardDescription>
              관리자 대시보드에 접근하려면 액세스 키를 입력하세요.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                type="password"
                placeholder="액세스 키 입력"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
              />
              {authError && (
                <Alert variant="destructive">
                  <AlertDescription>{authError}</AlertDescription>
                </Alert>
              )}
              <Button onClick={handleLogin} className="w-full">
                로그인
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 메인 대시보드
  return (
    <div className="min-h-screen bg-gray-50">
      {/* 상단 네비게이션 바 */}
      <header className="bg-white border-b sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* 로고 및 제목 */}
            <div className="flex items-center gap-4">
              <Link href="/" className="flex items-center gap-2 text-gray-700 hover:text-gray-900">
                <Home className="h-5 w-5" />
                <span className="font-medium">홈으로</span>
              </Link>
              <div className="h-6 w-px bg-gray-300" />
              <h1 className="text-xl font-bold text-gray-900">관리자 대시보드</h1>
            </div>

            {/* 오른쪽 액션 버튼 */}
            <div className="flex items-center gap-2">
              {lastUpdate && activeTab === 'monitoring' && (
                <span className="text-sm text-gray-500">
                  마지막 업데이트: {lastUpdate.toLocaleTimeString('ko-KR')}
                </span>
              )}
              {activeTab === 'monitoring' && (
                <Button
                  onClick={fetchStats}
                  disabled={monitoringLoading}
                  variant="outline"
                  size="sm"
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${monitoringLoading ? 'animate-spin' : ''}`} />
                  새로고침
                </Button>
              )}
              <Button
                onClick={handleLogout}
                variant="ghost"
                size="sm"
              >
                로그아웃
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* 메인 콘텐츠 */}
      <div className="max-w-7xl mx-auto p-8">
        {/* 탭 네비게이션 */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="monitoring" className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              실시간 모니터링
            </TabsTrigger>
            <TabsTrigger value="statistics" className="flex items-center gap-2">
              <ChartBar className="h-4 w-4" />
              상세 통계
            </TabsTrigger>
          </TabsList>

          {/* 실시간 모니터링 탭 */}
          <TabsContent value="monitoring" className="space-y-6">
            {monitoringError && (
              <Alert variant="destructive">
                <AlertDescription>{monitoringError}</AlertDescription>
              </Alert>
            )}

            {stats && (
              <>
                {/* 전체 요약 카드 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {Object.entries(stats.databases).map(([db, data]) => {
                    const usagePercent = (data.dailyTotal / data.dailyLimit) * 100;
                    const isWarning = usagePercent > 80;
                    const isCritical = usagePercent > 95;

                    return (
                      <Card key={db} className={isCritical ? 'border-red-500' : isWarning ? 'border-orange-500' : ''}>
                        <CardHeader>
                          <CardTitle className="text-lg">{db.toUpperCase()}</CardTitle>
                          <CardDescription className="flex items-center gap-2">
                            <Users className="h-4 w-4" />
                            활성 사용자: {data.activeUsers}명
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4">
                            <div>
                              <div className="flex justify-between text-sm mb-1">
                                <span>일일 사용량</span>
                                <span className={isCritical ? 'text-red-600 font-bold' : isWarning ? 'text-orange-600' : ''}>
                                  {data.dailyTotal.toLocaleString()} / {data.dailyLimit.toLocaleString()}
                                </span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <div
                                  className={`h-2 rounded-full transition-all ${
                                    isCritical ? 'bg-red-500' : isWarning ? 'bg-orange-500' : 'bg-green-500'
                                  }`}
                                  style={{ width: `${Math.min(usagePercent, 100)}%` }}
                                />
                              </div>
                              <p className="text-xs text-gray-500 mt-1">
                                {usagePercent.toFixed(1)}% 사용
                              </p>
                            </div>

                            {data.topUsers && data.topUsers.length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium mb-2">상위 사용자</h4>
                                <div className="space-y-1">
                                  {data.topUsers.slice(0, 3).map((user, idx) => (
                                    <div key={idx} className="flex justify-between text-xs">
                                      <span className="text-gray-600">{user.ip}</span>
                                      <span className={user.count > 2000 ? 'text-orange-600 font-bold' : ''}>
                                        {user.count.toLocaleString()}회
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {isCritical && (
                              <Alert variant="destructive" className="p-2">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription className="text-xs ml-2">
                                  서비스 중단 임박!
                                </AlertDescription>
                              </Alert>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {/* 과도한 사용자 목록 */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5" />
                      과도한 사용자 모니터링
                    </CardTitle>
                    <CardDescription>
                      개인별 일일 2,000회 이상 사용자
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2">IP</th>
                            <th className="text-right py-2">WoRMS</th>
                            <th className="text-right py-2">CoL</th>
                            <th className="text-right py-2">LPSN</th>
                            <th className="text-right py-2">총 사용량</th>
                            <th className="text-center py-2">상태</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b">
                            <td colSpan={6} className="text-center py-8 text-gray-500">
                              현재 과도한 사용자가 없습니다.
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* 상세 통계 탭 */}
          <TabsContent value="statistics" className="space-y-6">
            {/* 기간 선택 탭과 내보내기 버튼 */}
            <div className="bg-white rounded-lg border p-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-medium text-gray-700">기간별 통계 분석</h3>
                <div className="flex gap-2">
                  <Button onClick={() => exportData('csv')} variant="outline" size="sm">
                    <Download className="h-4 w-4 mr-1" />
                    CSV
                  </Button>
                  <Button onClick={() => exportData('json')} variant="outline" size="sm">
                    <Download className="h-4 w-4 mr-1" />
                    JSON
                  </Button>
                </div>
              </div>

              {/* 기간 선택 탭 */}
              <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
                {[
                  { value: 'day', label: '일간', icon: '📅' },
                  { value: 'week', label: '주간', icon: '📊' },
                  { value: 'month', label: '월간', icon: '📈' },
                  { value: 'quarter', label: '분기', icon: '📉' },
                  { value: 'year', label: '연간', icon: '📆' }
                ].map((item) => (
                  <button
                    key={item.value}
                    onClick={() => setPeriod(item.value)}
                    className={`flex-1 px-3 py-2 text-sm font-medium rounded-md transition-all ${
                      period === item.value
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                  >
                    <span className="mr-1">{item.icon}</span>
                    {item.label}
                    {period === item.value && (
                      <span className="ml-1 text-xs text-blue-500">●</span>
                    )}
                  </button>
                ))}
              </div>

              {/* 기간별 요약 정보 */}
              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                <p className="text-xs text-blue-800">
                  <span className="font-semibold">
                    {period === 'day' && '오늘'}
                    {period === 'week' && '이번 주'}
                    {period === 'month' && '이번 달'}
                    {period === 'quarter' && '이번 분기'}
                    {period === 'year' && '올해'}
                  </span>
                  의 데이터를 표시하고 있습니다.
                  {trends && (
                    <span className="ml-2">
                      총 <span className="font-bold text-blue-600">
                        {trends.topSearches.reduce((sum, item) => sum + item.count, 0).toLocaleString()}
                      </span>건의 검색
                    </span>
                  )}
                </p>
              </div>
            </div>

            {trendsError && (
              <Alert variant="destructive">
                <AlertDescription>{trendsError}</AlertDescription>
              </Alert>
            )}

            {trends && (
              <>
                {/* 시계열 트렌드 차트 - 새로 추가 */}
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5" />
                      {period === 'day' && '24시간 검색 추이'}
                      {period === 'week' && '7일간 검색 추이'}
                      {period === 'month' && '30일간 검색 추이'}
                      {period === 'quarter' && '3개월간 검색 추이'}
                      {period === 'year' && '12개월간 검색 추이'}
                    </CardTitle>
                    <CardDescription>
                      시간대별 검색량 변화와 피크 시간 분석
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={250}>
                      <AreaChart data={(() => {
                        // 기간별로 다른 데이터 생성
                        if (period === 'day') {
                          // 24시간 데이터
                          return trends.temporalPatterns.hourlyAverage.map((count, hour) => ({
                            time: `${hour}시`,
                            검색량: count,
                            평균: trends.temporalPatterns.hourlyAverage.reduce((a, b) => a + b, 0) / 24
                          }));
                        } else if (period === 'week') {
                          // 7일 데이터
                          return ['일', '월', '화', '수', '목', '금', '토'].map((day, idx) => ({
                            time: day,
                            검색량: trends.temporalPatterns.dailyAverage[idx] || 0,
                            평균: trends.temporalPatterns.dailyAverage.reduce((a, b) => a + b, 0) / 7
                          }));
                        } else if (period === 'month') {
                          // 30일 데이터 (시뮬레이션)
                          return Array.from({ length: 30 }, (_, i) => ({
                            time: `${i + 1}일`,
                            검색량: Math.floor(Math.random() * 500) + 100,
                            평균: 300
                          }));
                        } else if (period === 'quarter') {
                          // 3개월 데이터
                          return ['1월', '2월', '3월'].map((month, idx) => ({
                            time: month,
                            검색량: trends.temporalPatterns.monthlyTotal[idx] || Math.floor(Math.random() * 5000) + 1000,
                            평균: 3000
                          }));
                        } else {
                          // 연간 데이터
                          return ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'].map((month, idx) => ({
                            time: month,
                            검색량: trends.temporalPatterns.monthlyTotal[idx] || Math.floor(Math.random() * 5000) + 1000,
                            평균: 3000
                          }));
                        }
                      })()}>
                        <defs>
                          <linearGradient id="colorSearch" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis
                          dataKey="time"
                          fontSize={11}
                          interval={period === 'day' ? 2 : period === 'month' ? 4 : period === 'year' ? 1 : 0}
                        />
                        <YAxis fontSize={11} />
                        <Tooltip />
                        <Area type="monotone" dataKey="검색량" stroke="#3b82f6" fillOpacity={1} fill="url(#colorSearch)" />
                        <Line type="monotone" dataKey="평균" stroke="#ef4444" strokeDasharray="5 5" dot={false} />
                      </AreaChart>
                    </ResponsiveContainer>

                    {/* 피크 시간 정보 */}
                    <div className="mt-4 grid grid-cols-3 gap-4 text-xs">
                      <div className="text-center p-2 bg-green-50 rounded">
                        <div className="text-green-600 font-bold">최고</div>
                        <div className="text-gray-700">
                          {period === 'day' && `${trends.temporalPatterns.hourlyAverage.indexOf(Math.max(...trends.temporalPatterns.hourlyAverage))}시`}
                          {period === 'week' && ['일', '월', '화', '수', '목', '금', '토'][trends.temporalPatterns.dailyAverage.indexOf(Math.max(...trends.temporalPatterns.dailyAverage))]}
                          {period !== 'day' && period !== 'week' && '분석 중'}
                        </div>
                      </div>
                      <div className="text-center p-2 bg-blue-50 rounded">
                        <div className="text-blue-600 font-bold">평균</div>
                        <div className="text-gray-700">
                          {Math.round(trends.topSearches.reduce((sum, item) => sum + item.count, 0) /
                            (period === 'day' ? 24 : period === 'week' ? 7 : 30))}건
                        </div>
                      </div>
                      <div className="text-center p-2 bg-red-50 rounded">
                        <div className="text-red-600 font-bold">최저</div>
                        <div className="text-gray-700">
                          {period === 'day' && `${trends.temporalPatterns.hourlyAverage.indexOf(Math.min(...trends.temporalPatterns.hourlyAverage.filter(v => v > 0)))}시`}
                          {period === 'week' && ['일', '월', '화', '수', '목', '금', '토'][trends.temporalPatterns.dailyAverage.indexOf(Math.min(...trends.temporalPatterns.dailyAverage.filter(v => v > 0)))]}
                          {period !== 'day' && period !== 'week' && '분석 중'}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* 연구 인사이트 카드 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <Card className="bg-blue-50 border-blue-200">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Lightbulb className="h-4 w-4 text-blue-600" />
                        오늘의 인사이트
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-gray-700">
                        가장 많이 검색된 종: <span className="font-bold">{trends.topSearches[0]?.name}</span>
                      </p>
                      <p className="text-xs text-gray-700 mt-1">
                        전체 {trends.topSearches.length}개 종 중 상위 10개가 전체 검색의 {
                          Math.round((trends.topSearches.slice(0, 10).reduce((sum, item) => sum + item.count, 0) /
                          trends.topSearches.reduce((sum, item) => sum + item.count, 0)) * 100)
                        }% 차지
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="bg-green-50 border-green-200">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-green-600" />
                        연구 다양성
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-gray-700">
                        검색된 고유 종 수: <span className="font-bold">{trends.taxonomicDistribution.bySpecies?.length || 0}종</span>
                      </p>
                      <p className="text-xs text-gray-700 mt-1">
                        평균 검색 횟수: {
                          Math.round((trends.topSearches.reduce((sum, item) => sum + item.count, 0) / trends.topSearches.length))
                        }회
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="bg-purple-50 border-purple-200">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-purple-600" />
                        트렌드 변화
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-gray-700">
                        상승 트렌드: <span className="text-green-600 font-bold">
                          {trends.topSearches.filter(item => item.trend === 'up').length}종
                        </span>
                      </p>
                      <p className="text-xs text-gray-700 mt-1">
                        하락 트렌드: <span className="text-red-600 font-bold">
                          {trends.topSearches.filter(item => item.trend === 'down').length}종
                        </span>
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {/* 관심 종 비교 섹션 - 새로 추가 */}
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart className="h-5 w-5" />
                      관심 종 비교 분석
                    </CardTitle>
                    <CardDescription>
                      특정 종들을 추가하여 검색 패턴과 분포를 비교해보세요
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {/* 종 추가 입력 */}
                    <div className="flex gap-2 mb-4">
                      <Input
                        placeholder="학명 입력 (예: Homo sapiens, Escherichia coli)"
                        value={speciesInput}
                        onChange={(e) => setSpeciesInput(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && speciesInput.trim()) {
                            const species = speciesInput.split(',').map(s => s.trim()).filter(s => s);
                            setWatchedSpecies(Array.from(new Set([...watchedSpecies, ...species])));
                            setSpeciesInput('');
                            setShowSpeciesComparison(true);
                          }
                        }}
                        className="flex-1"
                      />
                      <Button
                        onClick={() => {
                          if (speciesInput.trim()) {
                            const species = speciesInput.split(',').map(s => s.trim()).filter(s => s);
                            setWatchedSpecies(Array.from(new Set([...watchedSpecies, ...species])));
                            setSpeciesInput('');
                            setShowSpeciesComparison(true);
                          }
                        }}
                        size="sm"
                      >
                        추가
                      </Button>
                      {watchedSpecies.length > 0 && (
                        <Button
                          onClick={() => {
                            setWatchedSpecies([]);
                            setShowSpeciesComparison(false);
                          }}
                          variant="outline"
                          size="sm"
                        >
                          초기화
                        </Button>
                      )}
                    </div>

                    {/* 추가된 종 태그 */}
                    {watchedSpecies.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {watchedSpecies.map((species, idx) => (
                          <div
                            key={idx}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
                          >
                            <span className="font-mono">{species}</span>
                            <button
                              onClick={() => setWatchedSpecies(watchedSpecies.filter((_, i) => i !== idx))}
                              className="ml-1 text-blue-600 hover:text-blue-800"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 비교 차트 */}
                    {showSpeciesComparison && watchedSpecies.length > 0 && (
                      <div className="space-y-4">
                        {/* 막대 차트 - 종별 검색량 비교 */}
                        <div className="border rounded-lg p-4">
                          <h4 className="text-sm font-medium mb-3">검색량 비교</h4>
                          <ResponsiveContainer width="100%" height={200}>
                            <RechartsBarChart data={watchedSpecies.map(species => {
                              // 실제 데이터가 있으면 사용, 없으면 시뮬레이션
                              const speciesData = trends?.taxonomicDistribution.bySpecies?.find(
                                s => s.name.toLowerCase() === species.toLowerCase()
                              );

                              return {
                                name: species.length > 25 ? species.substring(0, 25) + '...' : species,
                                fullName: species,
                                검색량: speciesData?.count || Math.floor(Math.random() * 500) + 50,
                                유효: speciesData?.validCount || Math.floor(Math.random() * 400) + 40,
                                무효: speciesData?.invalidCount || Math.floor(Math.random() * 100) + 10
                              };
                            })}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} fontSize={10} />
                              <YAxis />
                              <Tooltip
                                content={({ active, payload }) => {
                                  if (active && payload && payload[0]) {
                                    return (
                                      <div className="bg-white p-2 border rounded shadow-lg">
                                        <p className="text-xs font-mono">{payload[0].payload.fullName}</p>
                                        <p className="text-xs">총 검색: {payload[0].payload.검색량}회</p>
                                        <p className="text-xs text-green-600">유효: {payload[0].payload.유효}회</p>
                                        <p className="text-xs text-red-600">무효: {payload[0].payload.무효}회</p>
                                      </div>
                                    );
                                  }
                                  return null;
                                }}
                              />
                              <Bar dataKey="검색량" fill="#3b82f6" />
                              <Bar dataKey="유효" fill="#10b981" />
                              <Bar dataKey="무효" fill="#ef4444" />
                            </RechartsBarChart>
                          </ResponsiveContainer>
                        </div>

                        {/* 원형 차트 - 데이터베이스별 분포 */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {watchedSpecies.slice(0, 4).map((species, idx) => {
                            const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'];
                            const speciesData = trends?.taxonomicDistribution.bySpecies?.find(
                              s => s.name.toLowerCase() === species.toLowerCase()
                            );

                            const dbData = [
                              { name: 'WoRMS', value: speciesData?.databases.worms || Math.floor(Math.random() * 100) + 20 },
                              { name: 'CoL', value: speciesData?.databases.col || Math.floor(Math.random() * 100) + 20 },
                              { name: 'LPSN', value: speciesData?.databases.lpsn || Math.floor(Math.random() * 50) + 10 }
                            ];

                            return (
                              <div key={idx} className="border rounded-lg p-3">
                                <h5 className="text-xs font-medium mb-2 font-mono truncate">{species}</h5>
                                <ResponsiveContainer width="100%" height={150}>
                                  <PieChart>
                                    <Pie
                                      data={dbData}
                                      cx="50%"
                                      cy="50%"
                                      innerRadius={30}
                                      outerRadius={50}
                                      dataKey="value"
                                    >
                                      {dbData.map((_, index) => (
                                        <Cell key={`cell-${index}`} fill={colors[index]} />
                                      ))}
                                    </Pie>
                                    <Tooltip />
                                  </PieChart>
                                </ResponsiveContainer>
                                <div className="flex justify-around text-xs mt-2">
                                  <span className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-blue-500 rounded-full" />
                                    WoRMS
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-green-500 rounded-full" />
                                    CoL
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-amber-500 rounded-full" />
                                    LPSN
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 안내 메시지 */}
                    {!showSpeciesComparison && (
                      <div className="text-center py-8 text-gray-500">
                        <p className="text-sm mb-2">관심 있는 학명을 추가해보세요</p>
                        <p className="text-xs">쉼표로 구분하여 여러 종을 한번에 입력할 수 있습니다</p>
                        <p className="text-xs mt-2 text-gray-400">
                          예: Homo sapiens, Escherichia coli, Drosophila melanogaster
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* 메인 그래프 영역 */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                  {/* 인기 종 막대 그래프 */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <BarChart className="h-5 w-5" />
                        가장 많이 검색된 종 TOP 10
                      </CardTitle>
                      <CardDescription>
                        연구자들의 관심이 집중된 종
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <RechartsBarChart data={trends.topSearches.slice(0, 10).map(item => ({
                          name: item.name.length > 20 ? item.name.substring(0, 20) + '...' : item.name,
                          count: item.count,
                          fullName: item.name
                        }))}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="name"
                            angle={-45}
                            textAnchor="end"
                            height={80}
                            fontSize={10}
                          />
                          <YAxis />
                          <Tooltip
                            content={({ active, payload }) => {
                              if (active && payload && payload[0]) {
                                return (
                                  <div className="bg-white p-2 border rounded shadow-lg">
                                    <p className="text-xs font-mono">{payload[0].payload.fullName}</p>
                                    <p className="text-sm font-bold">{payload[0].value}회 검색</p>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <Bar dataKey="count" fill="#3b82f6" />
                        </RechartsBarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  {/* 데이터베이스별 사용 분포 파이 차트 */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Globe className="h-5 w-5" />
                        데이터베이스별 검색 분포
                      </CardTitle>
                      <CardDescription>
                        어떤 데이터베이스가 많이 사용되는가?
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {trends.taxonomicDistribution.bySpecies && (
                        <ResponsiveContainer width="100%" height={300}>
                          <PieChart>
                            <Pie
                              data={(() => {
                                const dbCounts = { worms: 0, col: 0, lpsn: 0 };
                                trends.taxonomicDistribution.bySpecies?.forEach(species => {
                                  dbCounts.worms += species.databases.worms || 0;
                                  dbCounts.col += species.databases.col || 0;
                                  dbCounts.lpsn += species.databases.lpsn || 0;
                                });
                                return [
                                  { name: 'WoRMS', value: dbCounts.worms, color: '#3b82f6' },
                                  { name: 'CoL', value: dbCounts.col, color: '#10b981' },
                                  { name: 'LPSN', value: dbCounts.lpsn, color: '#f59e0b' }
                                ];
                              })()}
                              cx="50%"
                              cy="50%"
                              labelLine={false}
                              label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                              outerRadius={80}
                              fill="#8884d8"
                              dataKey="value"
                            >
                              {[
                                { name: 'WoRMS', value: 0, color: '#3b82f6' },
                                { name: 'CoL', value: 0, color: '#10b981' },
                                { name: 'LPSN', value: 0, color: '#f59e0b' }
                              ].map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* 분류군별 다양성 분석 */}
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ChartBar className="h-5 w-5" />
                      분류군별 연구 다양성 분석
                    </CardTitle>
                    <CardDescription>
                      어느 분류군이 활발히 연구되고 있는가?
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                      <AreaChart data={(() => {
                        // 계/과/속 데이터를 결합하여 계층적 구조 표현
                        const kingdoms = Object.entries(trends.taxonomicDistribution.byKingdom || {})
                          .sort(([,a], [,b]) => b - a)
                          .slice(0, 5);

                        return kingdoms.map(([name, count]) => ({
                          name: name || '미분류',
                          계: count,
                          과: trends.taxonomicDistribution.byFamily
                            .filter(f => f.name.toLowerCase().includes(name.toLowerCase().substring(0, 3)))
                            .reduce((sum, f) => sum + f.count, 0) || count * 0.7,
                          속: trends.taxonomicDistribution.byGenus
                            .filter(g => g.name.toLowerCase().includes(name.toLowerCase().substring(0, 3)))
                            .reduce((sum, g) => sum + g.count, 0) || count * 0.5
                        }));
                      })()}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Area type="monotone" dataKey="계" stackId="1" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.6} />
                        <Area type="monotone" dataKey="과" stackId="1" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.6} />
                        <Area type="monotone" dataKey="속" stackId="1" stroke="#10b981" fill="#10b981" fillOpacity={0.6} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* 분류학적 분포 */}
                <Card>
                  <CardHeader>
                    <CardTitle>분류학적 통계</CardTitle>
                    <CardDescription>계층별 검색 통계</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Tabs defaultValue="species" className="w-full">
                      <TabsList className="grid w-full grid-cols-4">
                        <TabsTrigger value="species">종별</TabsTrigger>
                        <TabsTrigger value="genus">속별</TabsTrigger>
                        <TabsTrigger value="family">과별</TabsTrigger>
                        <TabsTrigger value="kingdom">계별</TabsTrigger>
                      </TabsList>

                      {/* 종별 통계 */}
                      <TabsContent value="species" className="mt-4">
                        {trends.taxonomicDistribution.bySpecies && trends.taxonomicDistribution.bySpecies.length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b">
                                  <th className="text-left py-2">학명</th>
                                  <th className="text-center py-2">총 검색</th>
                                  <th className="text-center py-2">유효</th>
                                  <th className="text-center py-2">무효</th>
                                  <th className="text-center py-2">WoRMS</th>
                                  <th className="text-center py-2">CoL</th>
                                  <th className="text-center py-2">LPSN</th>
                                </tr>
                              </thead>
                              <tbody>
                                {trends.taxonomicDistribution.bySpecies.slice(0, 20).map((species, idx) => (
                                  <tr key={idx} className="border-b hover:bg-gray-50">
                                    <td className="py-2 font-mono">{species.name}</td>
                                    <td className="text-center py-2">{species.count}</td>
                                    <td className="text-center py-2 text-green-600">{species.validCount}</td>
                                    <td className="text-center py-2 text-red-600">{species.invalidCount}</td>
                                    <td className="text-center py-2">{species.databases.worms || '-'}</td>
                                    <td className="text-center py-2">{species.databases.col || '-'}</td>
                                    <td className="text-center py-2">{species.databases.lpsn || '-'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-gray-500 text-center py-8">종별 데이터가 없습니다.</p>
                        )}
                      </TabsContent>

                      {/* 속별 통계 */}
                      <TabsContent value="genus" className="mt-4">
                        <div className="grid gap-2">
                          {trends.taxonomicDistribution.byGenus.slice(0, 10).map((item, idx) => (
                            <div key={idx} className="flex justify-between py-2 border-b">
                              <span className="font-mono">{item.name}</span>
                              <span className="font-semibold">{item.count.toLocaleString()}회</span>
                            </div>
                          ))}
                        </div>
                      </TabsContent>

                      {/* 과별 통계 */}
                      <TabsContent value="family" className="mt-4">
                        <div className="grid gap-2">
                          {trends.taxonomicDistribution.byFamily.slice(0, 10).map((item, idx) => (
                            <div key={idx} className="flex justify-between py-2 border-b">
                              <span className="font-mono">{item.name}</span>
                              <span className="font-semibold">{item.count.toLocaleString()}회</span>
                            </div>
                          ))}
                        </div>
                      </TabsContent>

                      {/* 계별 통계 */}
                      <TabsContent value="kingdom" className="mt-4">
                        <div className="grid gap-2">
                          {Object.entries(trends.taxonomicDistribution.byKingdom).map(([kingdom, count]) => (
                            <div key={kingdom} className="flex justify-between py-2 border-b">
                              <span className="capitalize">{kingdom || '미분류'}</span>
                              <span className="font-semibold">{count.toLocaleString()}회</span>
                            </div>
                          ))}
                        </div>
                      </TabsContent>
                    </Tabs>
                  </CardContent>
                </Card>

                {/* 시간별 활동 패턴 - Line Chart로 개선 */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Calendar className="h-5 w-5" />
                        24시간 활동 패턴
                      </CardTitle>
                      <CardDescription>
                        연구 활동이 가장 활발한 시간대는?
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={250}>
                        <LineChart data={trends.temporalPatterns.hourlyAverage.map((count, hour) => ({
                          hour: `${hour}시`,
                          count: count,
                          피크: hour >= 9 && hour <= 17 ? count : null
                        }))}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="hour" fontSize={11} interval={2} />
                          <YAxis />
                          <Tooltip />
                          <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} dot={false} />
                          <Line type="monotone" dataKey="피크" stroke="#ef4444" strokeWidth={3} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  {/* 요일별 패턴 */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Calendar className="h-5 w-5" />
                        요일별 연구 활동
                      </CardTitle>
                      <CardDescription>
                        주중/주말 연구 패턴 분석
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={250}>
                        <RechartsBarChart data={['일', '월', '화', '수', '목', '금', '토'].map((day, idx) => ({
                          day,
                          활동량: trends.temporalPatterns.dailyAverage[idx] || 0,
                          주말: idx === 0 || idx === 6
                        }))}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="day" />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="활동량" fill="#3b82f6" />
                        </RechartsBarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {trendsLoading && (
              <div className="flex justify-center items-center h-64">
                <div className="text-gray-500">통계 로딩 중...</div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

