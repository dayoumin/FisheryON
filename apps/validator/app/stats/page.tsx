'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { TrendingUp, Globe, AlertTriangle, Calendar, Download } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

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

export default function StatisticsPage() {
  const [period, setPeriod] = useState('month');
  const [trends, setTrends] = useState<TrendData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchTrends = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/trends?period=${period}`);
      if (!response.ok) throw new Error('Failed to load trends');

      const data = await response.json();
      setTrends(data.data);
    } catch (err) {
      setError('통계를 불러올 수 없습니다.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    fetchTrends();
  }, [period, fetchTrends]);

  const exportData = (format: 'csv' | 'json') => {
    if (!trends) return;

    let content = '';
    let filename = `species-trends-${period}-${new Date().toISOString().split('T')[0]}`;

    if (format === 'json') {
      content = JSON.stringify(trends, null, 2);
      filename += '.json';
    } else {
      // CSV format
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

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        {/* 헤더 */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">학명 검색 통계</h1>
              <p className="text-gray-500 mt-1">
                연구 트렌드와 사용 패턴 분석
              </p>
            </div>
            <div className="flex gap-2">
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="day">일간</SelectItem>
                  <SelectItem value="week">주간</SelectItem>
                  <SelectItem value="month">월간</SelectItem>
                  <SelectItem value="quarter">분기</SelectItem>
                  <SelectItem value="year">연간</SelectItem>
                </SelectContent>
              </Select>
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

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        {trends && (
          <div className="space-y-6">
            {/* 인기 검색어 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  인기 검색 학명 TOP 20
                </CardTitle>
                <CardDescription>
                  가장 많이 검색된 학명과 트렌드
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2">순위</th>
                        <th className="text-left py-2">학명</th>
                        <th className="text-right py-2">검색 횟수</th>
                        <th className="text-center py-2">트렌드</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trends.topSearches.map((item, idx) => (
                        <tr key={idx} className="border-b hover:bg-gray-50">
                          <td className="py-2">{idx + 1}</td>
                          <td className="py-2 font-mono">{item.name}</td>
                          <td className="text-right py-2">{item.count.toLocaleString()}</td>
                          <td className="text-center py-2">
                            {item.trend === 'up' && <span className="text-green-600">↑</span>}
                            {item.trend === 'down' && <span className="text-red-600">↓</span>}
                            {item.trend === 'stable' && <span className="text-gray-400">-</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* 분류학적 분포 - 탭으로 구성 */}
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
                      {trends.taxonomicDistribution.byGenus.map((item, idx) => (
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
                      {trends.taxonomicDistribution.byFamily.map((item, idx) => (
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

            {/* 지역별 분포 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  지역 및 기관별 사용 현황
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* 국가별 */}
                  <div>
                    <h4 className="font-medium mb-3">국가별 사용량</h4>
                    {Object.entries(trends.geographicDistribution.byCountry)
                      .sort(([,a], [,b]) => b - a)
                      .slice(0, 5)
                      .map(([country, count]) => (
                        <div key={country} className="flex justify-between py-2 border-b">
                          <span>{getCountryName(country)}</span>
                          <span>{count.toLocaleString()}</span>
                        </div>
                      ))}
                  </div>

                  {/* 기관별 */}
                  <div>
                    <h4 className="font-medium mb-3">상위 기관/대학</h4>
                    {trends.geographicDistribution.byOrganization.map((org, idx) => (
                      <div key={idx} className="flex justify-between py-2 border-b">
                        <div>
                          <div className="text-sm font-medium">{org.name}</div>
                          <div className="text-xs text-gray-500">{org.type}</div>
                        </div>
                        <span className="text-sm">{org.count.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 시간 패턴 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  사용 시간 패턴
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* 시간대별 */}
                  <div>
                    <h4 className="text-sm font-medium mb-2">시간대별 평균 사용량</h4>
                    <div className="flex gap-1 items-end h-20">
                      {trends.temporalPatterns.hourlyAverage.map((count, hour) => (
                        <div
                          key={hour}
                          className="flex-1 bg-blue-500 opacity-70 hover:opacity-100 transition-opacity"
                          style={{
                            height: `${(count / Math.max(...trends.temporalPatterns.hourlyAverage)) * 100}%`,
                            minHeight: '2px'
                          }}
                          title={`${hour}시: ${count}회`}
                        />
                      ))}
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>0시</span>
                      <span>6시</span>
                      <span>12시</span>
                      <span>18시</span>
                      <span>24시</span>
                    </div>
                  </div>

                  {/* 요일별 */}
                  <div>
                    <h4 className="text-sm font-medium mb-2">요일별 평균 사용량</h4>
                    <div className="grid grid-cols-7 gap-2">
                      {['일', '월', '화', '수', '목', '금', '토'].map((day, idx) => (
                        <div key={day} className="text-center">
                          <div className="text-xs text-gray-600 mb-1">{day}</div>
                          <div className="font-semibold text-sm">
                            {trends.temporalPatterns.dailyAverage[idx]?.toLocaleString() || 0}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 오류 분석 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5" />
                  오류 및 오타 분석
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* 자주 나타나는 오타 */}
                  <div>
                    <h4 className="font-medium mb-3">자주 나타나는 오타</h4>
                    {trends.errorAnalysis.commonMisspellings.length > 0 ? (
                      trends.errorAnalysis.commonMisspellings.map((item, idx) => (
                        <div key={idx} className="py-2 border-b text-sm">
                          <div className="flex justify-between">
                            <span className="text-red-600">{item.input}</span>
                            <span className="text-gray-500">→</span>
                            <span className="text-green-600">{item.suggestion}</span>
                            <span className="text-gray-400">({item.count}회)</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500 text-sm">데이터 없음</p>
                    )}
                  </div>

                  {/* 검증 실패 이유 */}
                  <div>
                    <h4 className="font-medium mb-3">검증 실패 이유</h4>
                    {Object.entries(trends.errorAnalysis.invalidationReasons).map(([reason, count]) => (
                      <div key={reason} className="flex justify-between py-2 border-b">
                        <span className="text-sm">{reason}</span>
                        <span className="text-sm font-semibold">{count.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {loading && (
          <div className="flex justify-center items-center h-64">
            <div className="text-gray-500">통계 로딩 중...</div>
          </div>
        )}
      </div>
    </div>
  );
}

// 국가 코드를 한글 이름으로 변환
function getCountryName(code: string): string {
  const countries: Record<string, string> = {
    'KR': '대한민국',
    'US': '미국',
    'JP': '일본',
    'CN': '중국',
    'GB': '영국',
    'DE': '독일',
    'FR': '프랑스',
    'Unknown': '알 수 없음'
  };
  return countries[code] || code;
}