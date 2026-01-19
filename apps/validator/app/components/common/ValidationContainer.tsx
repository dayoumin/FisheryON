import { ReactNode } from 'react'

interface ValidationContainerProps {
  children: ReactNode
}

/**
 * 모든 검증 입력 폼을 감싸는 공통 컨테이너
 * 일관된 레이아웃과 높이를 제공합니다.
 */
export default function ValidationContainer({ children }: ValidationContainerProps) {
  return (
    <div className="space-y-1 min-h-[100px]">
      {children}
    </div>
  )
}
