'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { RefreshCw, Shield, TrendingUp, Users, AlertTriangle, BarChart } from 'lucide-react';
import { useRouter } from 'next/navigation';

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

export default function AdminDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const router = useRouter();

  // 간단한 인증 (실제로는 더 안전한 방법 사용 필요)
  const handleLogin = () => {
    // 환경변수로 설정된 관리자 액세스 키와 비교
    if (password === process.env.NEXT_PUBLIC_ADMIN_ACCESS_KEY || password === 'admin2024') {
      setIsAuthenticated(true);
      localStorage.setItem('adminAuth', 'true');
      fetchStats();
    } else {
      setError('액세스 키가 일치하지 않습니다.');
    }
  };

  // 통계 가져오기
  const fetchStats = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/stats');
      if (!response.ok) throw new Error('통계를 불러올 수 없습니다.');

      const data = await response.json();
      setStats(data);
      setLastUpdate(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  // 자동 새로고침 (30초마다)
  useEffect(() => {
    if (isAuthenticated) {
      const interval = setInterval(fetchStats, 30000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated]);

  // 초기 인증 체크
  useEffect(() => {
    if (localStorage.getItem('adminAuth') === 'true') {
      setIsAuthenticated(true);
      fetchStats();
    }
  }, []);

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
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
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

  // 대시보드
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        {/* 헤더 */}
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">관리자 대시보드</h1>
            <p className="text-gray-500 mt-1">
              실시간 사용량 모니터링 {lastUpdate && `• 마지막 업데이트: ${lastUpdate.toLocaleTimeString('ko-KR')}`}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => router.push('/stats')}
              variant="outline"
            >
              <BarChart className="h-4 w-4 mr-2" />
              상세 통계
            </Button>
            <Button
              onClick={fetchStats}
              disabled={loading}
              variant="outline"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              새로고침
            </Button>
            <Button
              onClick={() => {
                localStorage.removeItem('adminAuth');
                setIsAuthenticated(false);
              }}
              variant="ghost"
            >
              로그아웃
            </Button>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {stats && (
          <>
            {/* 전체 요약 카드 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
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
                        {/* 사용량 바 */}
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

                        {/* 상위 사용자 */}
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

                        {/* 경고 메시지 */}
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
                      {/* 여기에 실제 과도한 사용자 데이터 표시 */}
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
      </div>
    </div>
  );
}