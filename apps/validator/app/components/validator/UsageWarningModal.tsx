'use client';

import { useState, useEffect } from 'react';
import { AlertCircle, X, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface UsageWarningModalProps {
  used: number;
  limit: number;
  onClose: () => void;
}

export function UsageWarningModal({ used, limit, onClose }: UsageWarningModalProps) {
  const [show, setShow] = useState(true);
  
  // 경고 레벨 결정 (1000회 제한 기준)
  const getWarningLevel = () => {
    if (used >= limit) return 'exceeded';
    if (used >= 2500) return 'critical';
    if (used >= 2000) return 'warning';
    return 'normal';
  };

  const level = getWarningLevel();
  
  if (!show || level === 'normal') return null;

  const getContent = () => {
    switch (level) {
      case 'exceeded':
        return {
          title: '일일 한도 초과',
          message: `일일 한도 ${limit.toLocaleString()}개를 초과하여 서비스가 중단되었습니다.`,
          subMessage: '내일 다시 이용하시거나, LPSN API 키를 발급받아 사용해주세요.',
          color: 'text-red-600',
          bgColor: 'bg-red-50',
          borderColor: 'border-red-300',
          showLpsnGuide: true
        };
      case 'critical':
        return {
          title: '일일 한도 임박',
          message: `일일 한도 ${limit.toLocaleString()}개 중 ${used.toLocaleString()}개를 사용하셨습니다.`,
          subMessage: `남은 검색: ${(limit - used).toLocaleString()}개. 계속 사용하시려면 LPSN API 계정 설정을 권장합니다.`,
          color: 'text-orange-600',
          bgColor: 'bg-orange-50',
          borderColor: 'border-orange-300',
          showLpsnGuide: true
        };
      case 'warning':
        return {
          title: '사용량 안내',
          message: `일일 한도 ${limit.toLocaleString()}개 중 ${used.toLocaleString()}개를 사용하셨습니다.`,
          subMessage: '서버 용량 보호를 위해 일일 사용량에 제한이 있습니다.',
          color: 'text-blue-600',
          bgColor: 'bg-blue-50',
          borderColor: 'border-blue-300',
          showLpsnGuide: false
        };
      default:
        return null;
    }
  };

  const content = getContent();
  if (!content) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30">
      <Card className={`max-w-md w-full ${content.bgColor} ${content.borderColor} border-2 shadow-xl animate-in fade-in-0 zoom-in-95 duration-200`}>
        <CardHeader className="relative pb-3">
          <Button
            variant="ghost"
            size="sm"
            className="absolute right-2 top-2 h-8 w-8 p-0"
            onClick={() => {
              setShow(false);
              onClose();
            }}
          >
            <X className="h-4 w-4" />
          </Button>
          <CardTitle className={`flex items-center gap-2 ${content.color}`}>
            <AlertCircle className="h-5 w-5" />
            {content.title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={`text-sm font-medium ${content.color}`}>
            {content.message}
          </p>
          <p className="text-sm text-gray-600 mt-2">
            {content.subMessage}
          </p>
          
          {content.showLpsnGuide && (
            <Alert className="mt-4 border-blue-200 bg-blue-50">
              <AlertDescription className="space-y-2">
                <p className="font-semibold text-blue-900">LPSN API 계정 안내</p>
                <p className="text-sm text-blue-800">
                  LPSN API 계정을 등록하면 일일 한도 없이 사용하실 수 있습니다.
                </p>
                <div className="flex flex-col gap-2 mt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-between"
                    onClick={() => window.open('https://api.lpsn.dsmz.de/', '_blank')}
                  >
                    <span>LPSN 계정 등록 페이지</span>
                    <ExternalLink className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setShow(false);
                      onClose();
                      // 설정 다이얼로그 열기 이벤트 발생
                      window.dispatchEvent(new CustomEvent('openSettings', { detail: { tab: 'api' } }));
                    }}
                  >
                    계정 정보 설정하기
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// API 응답에서 사용량 정보를 읽어 경고를 표시하는 hook
export function useUsageWarning() {
  const [usageInfo, setUsageInfo] = useState<{ used: number; limit: number } | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  const [lastWarningLevel, setLastWarningLevel] = useState<number>(0);

  useEffect(() => {
    const checkUsage = () => {
      const lastResponse = window.lastApiResponse;
      if (lastResponse?.headers) {
        const daily = parseInt(lastResponse.headers.get('X-RateLimit-Remaining-Daily') || '1000');
        const limit = 1000;
        const used = limit - daily;
        
        setUsageInfo({ used, limit });
        
        // 각 레벨에서 한 번만 경고 표시
        if (used >= 2500 && lastWarningLevel < 2500) {
          setShowWarning(true);
          setLastWarningLevel(2500);
        } else if (used >= 2000 && used < 2500 && lastWarningLevel < 2000) {
          setShowWarning(true);
          setLastWarningLevel(2000);
        }
      }
    };

    // API 호출 후 사용량 정보 업데이트
    window.addEventListener('apiCallComplete', checkUsage);
    return () => window.removeEventListener('apiCallComplete', checkUsage);
  }, [lastWarningLevel]);

  return {
    usageInfo,
    showWarning,
    hideWarning: () => setShowWarning(false)
  };
}