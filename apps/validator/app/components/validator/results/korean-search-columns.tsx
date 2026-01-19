"use client"

import { ColumnDef } from "@tanstack/react-table"
import { ValidationResult } from "@/app/lib/types"
import { Image as ImageIcon } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/**
 * 국영문 검색 결과용 컬럼 정의
 *
 * 컬럼 구성:
 * 1. 번호
 * 2. 국명
 * 3. 학명
 * 4. 영문명
 * 5. Class (분류군)
 * 6. 법적 상태 (보호종, 멸종위기종 등)
 * 7. 이미지 (PC만)
 */
export function createKoreanSearchColumns(
  isMobile: boolean = false,
  isDesktop: boolean = false
): ColumnDef<ValidationResult>[] {
  const columns: ColumnDef<ValidationResult>[] = [
    // 1. 번호
    {
      id: 'rowNumber',
      header: '#',
      cell: ({ row }) => <div className="text-center">{row.index + 1}</div>,
      size: 50,
      meta: {
        className: 'px-1 sm:px-2 text-center',
      },
    },
    // 2. 국명
    {
      accessorKey: 'commonName',
      header: '국명',
      cell: ({ row }) => {
        const koreanName = row.original.commonName || '-';
        return (
          <div className="font-medium">
            {koreanName}
          </div>
        );
      },
      size: 120,
    },
    // 3. 학명
    {
      accessorKey: 'scientificName',
      header: '학명',
      cell: ({ row }) => {
        const scientificName = row.original.scientificName;
        return (
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm">{scientificName}</span>
          </div>
        );
      },
      size: 200,
    },
  ];

  // 4. 영문명 (데스크탑만)
  if (!isMobile) {
    columns.push({
      accessorKey: 'englishName',
      header: '영문명',
      cell: ({ row }) => {
        // ValidationResult의 authority 필드에서 영문명 추출 (임시)
        const englishName = row.original.authority?.name || '-';
        return <div className="text-sm">{englishName}</div>;
      },
      size: 150,
    });
  }

  // 5. Class (데스크탑만)
  if (!isMobile) {
    columns.push({
      accessorKey: 'class',
      header: 'Class',
      cell: ({ row }) => {
        const taxonomyClass = row.original.class || '-';
        return <div className="text-sm">{taxonomyClass}</div>;
      },
      size: 120,
    });
  }

  // 6. 법적 상태 (데스크탑만)
  if (!isMobile) {
    columns.push({
      id: 'legalStatus',
      header: '법적 상태',
      cell: () => {
        // ValidationResult에 법적 상태 정보가 없으므로 임시로 비워둠
        // 향후 SearchResult의 status 정보를 활용
        return (
          <div className="flex flex-wrap gap-1">
            {/* TODO: 법적 상태 Badge 표시 */}
          </div>
        );
      },
      size: 150,
    });
  }

  // 7. 이미지 (데스크탑만)
  if (isDesktop) {
    columns.push({
      id: 'image',
      header: () => (
        <div className="flex items-center justify-center">
          <ImageIcon className="h-4 w-4" />
        </div>
      ),
      cell: ({ row }) => {
        const scientificName = row.original.scientificName;
        return (
          <div className="flex items-center justify-center">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(scientificName)}&tbm=isch`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-500 hover:text-blue-700"
                  >
                    <ImageIcon className="h-4 w-4" />
                  </a>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Google 이미지 검색</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        );
      },
      size: 60,
    });
  }

  return columns;
}
