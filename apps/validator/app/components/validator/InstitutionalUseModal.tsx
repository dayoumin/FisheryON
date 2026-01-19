'use client';

import { X, Building2, Mail, Users, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface InstitutionalUseModalProps {
  isOpen: boolean;
  onClose: () => void;
  usageInfo?: {
    count: number;
    limit: number;
    isHighVolume: boolean;
  };
}

export function InstitutionalUseModal({ isOpen, onClose, usageInfo }: InstitutionalUseModalProps) {
  if (!isOpen) return null;

  const handleContactClick = () => {
    // 이메일 클라이언트 열기
    const subject = encodeURIComponent('[학명 검증기] 기관 사용 문의');
    const body = encodeURIComponent(`
안녕하세요,

학명 검증기 서비스의 기관 사용에 대해 문의드립니다.

기관명:
사용 목적:
예상 월 사용량:
담당자명:
연락처:

감사합니다.
    `.trim());
    
    window.location.href = `mailto:ecomarine@korea.kr?subject=${subject}&body=${body}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-blue-600" />
            <h2 className="text-xl font-bold">기관 사용자 안내</h2>
          </div>
          <Button variant="ghost" onClick={onClose} className="h-8 w-8 p-0">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-6 space-y-4">
          {usageInfo && usageInfo.isHighVolume && (
            <Alert className="bg-orange-50 border-orange-200">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                귀하의 기관에서 <strong>대량의 검증 요청</strong>이 감지되었습니다.
                (현재: {usageInfo.count.toLocaleString()}회 / 일일 한도: {usageInfo.limit.toLocaleString()}회)
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Users className="h-5 w-5 text-gray-500 mt-0.5" />
              <div>
                <h3 className="font-semibold mb-1">연구기관 및 대학</h3>
                <p className="text-sm text-gray-600">
                  연구 목적으로 대량 사용이 필요한 경우, 별도 지원이 가능합니다.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Building2 className="h-5 w-5 text-gray-500 mt-0.5" />
              <div>
                <h3 className="font-semibold mb-1">기업 및 공공기관</h3>
                <p className="text-sm text-gray-600">
                  업무용 대량 사용을 위한 맞춤형 솔루션을 제공합니다.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-semibold text-blue-900 mb-2">제공 사항</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• 일일 사용량 제한 해제</li>
              <li>• 전용 API 엔드포인트</li>
              <li>• 기술 지원 및 컨설팅</li>
              <li>• 사용량 모니터링 대시보드</li>
            </ul>
          </div>

          <div className="flex gap-3">
            <Button 
              onClick={handleContactClick}
              className="flex-1 bg-blue-600 hover:bg-blue-700"
            >
              <Mail className="h-4 w-4 mr-2" />
              문의하기
            </Button>
            <Button 
              variant="outline" 
              onClick={onClose}
              className="flex-1"
            >
              닫기
            </Button>
          </div>

          <p className="text-xs text-gray-500 text-center">
            문의: ecomarine@korea.kr
          </p>
        </div>
      </div>
    </div>
  );
}