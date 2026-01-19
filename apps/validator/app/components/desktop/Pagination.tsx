/**
 * 페이지네이션 공통 컴포넌트
 *
 * 데스크탑 앱의 목록 형태 UI에서 재사용
 */
'use client';

import { Button } from "@/components/ui/button";

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
}

export default function Pagination({
  currentPage,
  totalItems,
  itemsPerPage,
  onPageChange
}: PaginationProps) {
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  if (totalItems <= itemsPerPage) {
    return null;
  }

  return (
    <div className="flex items-center justify-center gap-2 mt-4 pt-4 border-t dark:border-gray-700">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        disabled={currentPage === 1}
      >
        이전
      </Button>
      <span className="text-sm text-gray-600 dark:text-gray-400">
        {currentPage} / {totalPages} 페이지
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage >= totalPages}
      >
        다음
      </Button>
    </div>
  );
}