"use client"

import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { AlertTriangle, Clock, Shield, Zap, Ban, Info, LucideIcon } from "lucide-react"

interface BatchSizeWarningProps {
  itemCount: number
  selectedDatabase: string
  hasLpsnCredentials?: boolean
}

interface ProcessingInfo {
  riskLevel: 'low' | 'medium' | 'high' | 'critical'
  riskColor: string
  badgeVariant: 'default' | 'secondary' | 'destructive' | 'outline'
  riskIcon: LucideIcon
  title: string
  estimatedTime: string
  summary: string
  details: string[]
}

export default function BatchSizeWarning({ 
  itemCount, 
  selectedDatabase,
  hasLpsnCredentials = false 
}: BatchSizeWarningProps) {
  if (itemCount === 0) return null

  const getProcessingInfo = (): ProcessingInfo => {
    // LPSN 데이터베이스인 경우
    if (selectedDatabase === 'lpsn') {
      if (itemCount <= 50) {
        return {
          riskLevel: 'low',
          riskColor: 'text-green-600',
          badgeVariant: 'outline',
          riskIcon: Shield,
          title: '소규모 안전',
          estimatedTime: `약 ${Math.ceil(itemCount * 1.5 / 60)}분`,
          summary: `${itemCount}개 항목`,
          details: [
            '✅ 웹 스크래핑으로 안전하게 처리',
            '⏱️ 1초 지연으로 서버 부담 최소화',
            '🔒 차단 위험 없음'
          ]
        }
      } else if (itemCount <= 200) {
        if (hasLpsnCredentials) {
          return {
            riskLevel: 'medium',
            riskColor: 'text-blue-600',
            badgeVariant: 'default',
            riskIcon: Zap,
            title: 'API 권장',
            estimatedTime: `약 ${Math.ceil(itemCount * 3 / 60)}분`,
            summary: `${itemCount}개 항목`,
            details: [
              '⚡ LPSN API 사용 권장',
              '⏱️ 3초 지연으로 안전 처리',
              '📡 API 계정으로 안정적 접근'
            ]
          }
        } else {
          return {
            riskLevel: 'medium',
            riskColor: 'text-yellow-600',
            badgeVariant: 'secondary',
            riskIcon: AlertTriangle,
            title: 'API 필요',
            estimatedTime: `약 ${Math.ceil(itemCount * 3 / 60)}분`,
            summary: `${itemCount}개 항목`,
            details: [
              '⚠️ LPSN API 계정 설정 권장',
              '🐌 웹 스크래핑시 3초 지연',
              '⚡ API 사용시 더 빠른 처리'
            ]
          }
        }
      } else if (itemCount <= 1000) {
        if (hasLpsnCredentials) {
          return {
            riskLevel: 'high',
            riskColor: 'text-orange-600',
            badgeVariant: 'secondary',
            riskIcon: Clock,
            title: 'API 필수',
            estimatedTime: `약 ${Math.ceil(itemCount * 5 / 60)}분`,
            summary: `${itemCount}개 항목`,
            details: [
              '⚡ LPSN API 필수 사용',
              '⏱️ 5초 지연으로 신중한 처리',
              '🔒 웹 스크래핑 차단 위험'
            ]
          }
        } else {
          return {
            riskLevel: 'critical',
            riskColor: 'text-red-600',
            badgeVariant: 'destructive',
            riskIcon: Ban,
            title: '처리 불가',
            estimatedTime: '처리 불가',
            summary: `${itemCount}개 항목`,
            details: [
              '❌ LPSN API 계정 필수',
              '🚫 웹 스크래핑 차단 위험 높음',
              '📧 Settings에서 계정 설정 필요'
            ]
          }
        }
      } else {
        return {
          riskLevel: 'critical',
          riskColor: 'text-red-600',
          badgeVariant: 'destructive',
          riskIcon: Ban,
          title: '기관 계정 필요',
          estimatedTime: '처리 불가',
          summary: `${itemCount}개 항목`,
          details: [
            '🏢 기관용 API 계정 필요',
            '⚠️ 일반 계정으로는 처리 불가',
            '📞 LPSN 측에 문의 필요'
          ]
        }
      }
    }

    // WoRMS 또는 COL 데이터베이스인 경우
    if (itemCount <= 100) {
      return {
        riskLevel: 'low',
        riskColor: 'text-green-600',
        badgeVariant: 'outline',
        riskIcon: Shield,
        title: '빠른 처리',
        estimatedTime: `약 ${Math.ceil(itemCount * 0.5 / 60)}분`,
        summary: `${itemCount}개 항목`,
        details: [
          '⚡ 빠른 API 응답',
          '🔒 안전한 처리량',
          '⏱️ 지연 없이 처리'
        ]
      }
    } else if (itemCount <= 500) {
      return {
        riskLevel: 'medium',
        riskColor: 'text-blue-600',
        badgeVariant: 'default',
        riskIcon: Clock,
        title: '표준 처리',
        estimatedTime: `약 ${Math.ceil(itemCount * 1 / 60)}분`,
        summary: `${itemCount}개 항목`,
        details: [
          '⏱️ 1초 지연으로 안전 처리',
          '📊 중간 규모 처리량',
          '🔄 순차적 안전 처리'
        ]
      }
    } else {
      return {
        riskLevel: 'high',
        riskColor: 'text-orange-600',
        badgeVariant: 'secondary',
        riskIcon: AlertTriangle,
        title: '대용량 처리',
        estimatedTime: `약 ${Math.ceil(itemCount * 2 / 60)}분`,
        summary: `${itemCount}개 항목`,
        details: [
          '⏳ 2초 지연으로 신중한 처리',
          '📈 대용량 데이터 처리',
          '🔄 안정성 우선 처리'
        ]
      }
    }
  }

  const info = getProcessingInfo()
  const IconComponent = info.riskIcon

  return (
    <TooltipProvider>
      <div className="flex items-center gap-2 py-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant={info.badgeVariant} className="flex items-center gap-1 cursor-help">
              <IconComponent className="h-3 w-3" />
              <span className="text-xs">{info.title}</span>
              <Info className="h-3 w-3 opacity-60" />
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs">
            <div className="space-y-2">
              <div className="font-medium">{info.summary}</div>
              <div className="text-sm text-muted-foreground">
                예상 시간: {info.estimatedTime}
              </div>
              <div className="space-y-1">
                {info.details.map((detail, index) => (
                  <div key={index} className="text-xs">{detail}</div>
                ))}
              </div>
            </div>
          </TooltipContent>
        </Tooltip>
        
        <span className="text-sm text-muted-foreground">
          {info.summary} • {info.estimatedTime}
        </span>
      </div>
    </TooltipProvider>
  )
} 