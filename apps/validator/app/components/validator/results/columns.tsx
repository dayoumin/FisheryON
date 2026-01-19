"use client"

import { ColumnDef, Row } from "@tanstack/react-table"
import { Button } from "@/components/ui/button"
import { ValidationResult, Synonym } from "@/app/lib/types"
import { CheckCircle2, XCircle, ExternalLink, Info, List, RefreshCw, Eye } from "lucide-react"
import AdditionalLinksDropdown from "./AdditionalLinksDropdown"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

// 모바일용 학명 셀 컴포넌트 (React Hook 사용)
const ScientificNameCell = ({
  row,
  isMobile,
  selectedDatabase
}: {
  row: Row<ValidationResult>;
  isMobile: boolean;
  selectedDatabase: string;
}) => {
  const { toast } = useToast();
  const scientificName = row.original.scientificName;
  const isValid = row.original.isValid;
  const status = row.original.status;
  let linkUrl: string | undefined;
  let linkSource: string | undefined;

  switch (selectedDatabase) {
    case 'worms':
      linkUrl = row.original.worms?.link;
      linkSource = 'WoRMS';
      break;
    case 'col':
      // CoL의 경우 별도 처리 (듀얼 링크)
      break;
    case 'lpsn':
      linkUrl = row.original.lpsn?.link;
      linkSource = 'LPSN';
      break;
  }

  const handleMobileCopy = () => {
    if (isMobile) {
      navigator.clipboard.writeText(scientificName).then(() => {
        toast({
          title: "복사 완료",
          description: `${scientificName}`,
          duration: 2000,
        });
      });
    }
  };

  return (
    <div className="font-medium">
      <div
        className="flex items-center justify-start gap-1"
        onClick={handleMobileCopy}
        style={isMobile ? { cursor: 'pointer' } : undefined}
      >
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              {status === '재시도 중...' ? (
                <RefreshCw className="h-5 w-5 text-blue-500 flex-shrink-0 animate-spin" />
              ) : isValid ? (
                <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
              ) : (
                <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
              )}
            </TooltipTrigger>
            <TooltipContent>
              <p>{status}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <span className="truncate">{scientificName}</span>
        {(row.original.worms?.error || row.original.col?.error || row.original.lpsn?.error) ? (
          <span className="text-xs text-red-600 ml-2">(오류 발생)</span>
        ) : null}
        {selectedDatabase === 'col' && row.original.col ? (
          <div className="hidden sm:flex items-center gap-1">
            <a href={row.original.col.colUrl}
               target="_blank"
               rel="noopener noreferrer"
               title="Catalogue of Life에서 보기"
               className="text-xs text-gray-500 hover:text-gray-700">
              CoL
            </a>
            {row.original.col.sourceUrl && (
              <>
                <span className="text-gray-300">→</span>
                <a href={row.original.col.sourceUrl}
                   target="_blank"
                   rel="noopener noreferrer"
                   title={`${row.original.col.linkSource}에서 보기`}>
                  <ExternalLink className="h-3 w-3 text-blue-600" />
                </a>
              </>
            )}
          </div>
        ) : linkUrl ? (
          <>
            <a href={linkUrl} target="_blank" rel="noopener noreferrer" title={`${linkSource}에서 보기`} className="hidden sm:inline">
              <ExternalLink className="h-3 w-3 text-blue-600" />
            </a>
            {selectedDatabase === 'worms' && row.original.worms?.isNonMarine && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger className="hidden sm:inline">
                    <Info className="h-3 w-3 text-amber-500" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <p className="text-sm">
                      <strong>비해양생물:</strong> WoRMS 웹사이트에서 이 생물을 보려면
                      상단 우측의 필터를 해제해야 합니다.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </>
        ) : null}
        <div className="hidden sm:inline">
          <AdditionalLinksDropdown scientificName={scientificName} />
        </div>
      </div>
    </div>
  );
};

const ClassificationDialog = ({ row }: { row: Row<ValidationResult> }) => {
    const result = row.original as ValidationResult;
    const classification = [
        { rank: '계', value: result.kingdom },
        { rank: '문', value: result.phylum },
        { rank: '강', value: result.class },
        { rank: '목', value: result.order },
        { rank: '과', value: result.family },
        { rank: '속', value: result.genus },
    ];

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="hidden sm:inline-flex p-1 h-auto ml-2">
                    <Info className="h-4 w-4 text-gray-500" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>분류 체계</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <p className="text-sm text-muted-foreground">
                        {result.scientificName}의 분류 체계 정보입니다.
                    </p>
                    <div className="grid gap-2">
                        {classification.map(item => (
                            <div className="grid grid-cols-3 items-center gap-4" key={item.rank}>
                                <span className="font-semibold">{item.rank}</span>
                                <span className="col-span-2">{item.value || '-'}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}

const LpsnStatusTooltip = ({ row }: { row: Row<ValidationResult> }) => {
    const result = row.original as ValidationResult;
    const nomenclaturalStatus = result.lpsn?.nomenclaturalStatus?.status;
    const lastModified = result.lastModified;

    if (!nomenclaturalStatus && (!lastModified || lastModified === '-')) return null;

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="ghost" size="sm" className="hidden sm:inline-flex p-1 h-auto ml-1">
                        <Info className="h-3.5 w-3.5 text-gray-500" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                    <div className="space-y-1.5">
                        {nomenclaturalStatus && (
                            <div>
                                <span className="font-medium">학명 상태:</span>
                                <span className="ml-1">{nomenclaturalStatus}</span>
                            </div>
                        )}
                        {lastModified && lastModified !== '-' && (
                            <div>
                                <span className="font-medium">업데이트:</span>
                                <span className="ml-1">{lastModified}</span>
                            </div>
                        )}
                    </div>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    )
}

const SynonymsDialog = ({ row, synonyms }: { row: Row<ValidationResult>, synonyms: Synonym[] }) => {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="hidden sm:inline-flex p-1 h-auto ml-1">
                    <List className="h-4 w-4 text-gray-500" />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{row.original.scientificName}의 이명 목록</DialogTitle>
                </DialogHeader>
                <ul className="list-disc list-inside max-h-60 overflow-y-auto">
                    {synonyms.map((s, i) => (
                        <li key={i} className="mt-1">
                            <a href={s.link} target="_blank" rel="noopener noreferrer" className="hover:underline">{s.name}</a>
                        </li>
                    ))}
                </ul>
            </DialogContent>
        </Dialog>
    )
}


export const createColumns = (
    selectedDatabase: string,
    onRetryValidation?: (scientificName: string) => void,
    isMobile?: boolean,
    isDesktop?: boolean,
    onAddToMonitoring?: (scientificName: string, result: ValidationResult) => void
): ColumnDef<ValidationResult>[] => {
  const columns: ColumnDef<ValidationResult>[] = [
    {
        id: 'rowNumber',
        header: () => <div className="text-center text-xs">#</div>,
        cell: ({ row }) => <div className="text-center text-xs">{row.index + 1}</div>,
        size: 30,
        maxSize: 35,
        enableResizing: false,
        meta: {
            className: 'px-1 hidden sm:table-cell', // Hidden on mobile
        },
    },
    {
        id: 'actions',
        header: () => <span className="sr-only">작업</span>,
        cell: ({ row }) => {
            const hasError = row.original.status === '오류' ||
                           row.original.status === 'API 오류' ||
                           row.original.worms?.error ||
                           row.original.col?.error ||
                           row.original.lpsn?.error;

            const showRetry = onRetryValidation && hasError;
            const showMonitoring = isDesktop && onAddToMonitoring && !hasError && row.original.isValid;

            if (!showRetry && !showMonitoring) return null;

            return (
                <div className="flex items-center gap-1">
                    {showRetry && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="flex h-auto p-1"
                            onClick={() => onRetryValidation(row.original.scientificName)}
                            title="재시도"
                        >
                            <RefreshCw className="h-4 w-4 text-blue-500" />
                        </Button>
                    )}
                    {showMonitoring && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="flex h-auto p-1"
                            onClick={() => onAddToMonitoring(row.original.scientificName, row.original)}
                            title="모니터링에 추가"
                        >
                            <Eye className="h-4 w-4 text-green-600" />
                        </Button>
                    )}
                </div>
            )
        },
        size: 60,
        meta: {
            className: 'hidden sm:table-cell', // Hidden on mobile
        },
    },
    {
      accessorKey: "scientificName",
      header: () => (
        <div className="text-left px-0 sm:px-3">
          <span className="whitespace-nowrap">학명</span>
        </div>
      ),
      meta: {
        className: 'px-2 sm:px-4', // 모바일에서 좌우 패딩 줄이기
      },
      cell: ({ row }) => (
        <ScientificNameCell
          row={row}
          isMobile={isMobile || false}
          selectedDatabase={selectedDatabase}
        />
      ),
    },
    {
      accessorKey: "acceptedName",
      header: () => <div className="text-center"><span className="whitespace-nowrap">유효 학명</span></div>,
      meta: {
        className: 'px-2 sm:px-4', // 모바일에서 좌우 패딩 줄이기
      },
      cell: ({ row }) => {
        const acceptedName = row.getValue("acceptedName") as string;
        const hasAcceptedName = acceptedName && acceptedName !== "-";
        const isValid = row.original.isValid;

        return (
          <div className="flex items-center justify-center">
              <span className="whitespace-nowrap">{acceptedName || "-"}</span>
              {hasAcceptedName && isValid && (
                selectedDatabase === 'lpsn' ? (
                  <LpsnStatusTooltip row={row} />
                ) : (
                  <ClassificationDialog row={row} />
                )
              )}
          </div>
        )
      },
    },
    {
      accessorKey: "authority",
      header: () => <span className="hidden sm:inline">명명자</span>,
      cell: ({ row }) => {
        const authority = row.original.authority;
        let synonyms: Synonym[] | undefined;
        if (selectedDatabase === 'worms') synonyms = row.original.worms?.synonyms;
        else if (selectedDatabase === 'col') synonyms = row.original.col?.synonyms;
        else if (selectedDatabase === 'lpsn') synonyms = row.original.lpsn?.synonyms;

        return (
            <div className="hidden sm:flex items-center gap-1">
                <span>{authority?.name || "-"}</span>
                {synonyms && synonyms.length > 0 && <SynonymsDialog row={row} synonyms={synonyms} />}
            </div>
        );
      },
      meta: {
        className: 'hidden sm:table-cell', // Hidden on mobile
      },
    },
    {
        id: "typeStrain",
        header: () => <span className="hidden sm:inline">기준 균주</span>,
        cell: ({ row }) => {
            if (selectedDatabase !== 'lpsn') return null;
            const typeStrain = row.original.lpsn?.typeStrain;
            if (!typeStrain || !typeStrain.strain) return <span className="hidden sm:inline">-</span>;
            return (
                <div className="hidden sm:flex items-center gap-1 text-xs">
                    <span>{typeStrain.strain}</span>
                    {typeStrain.link && (
                        <a href={typeStrain.link} target="_blank" rel="noopener noreferrer" title="균주 은행에서 보기">
                            <ExternalLink className="h-3 w-3 text-blue-600" />
                        </a>
                    )}
                </div>
            );
        },
        meta: {
            className: 'hidden sm:table-cell', // Hidden on mobile
        },
    },
    {
        id: "lastModified",
        header: () => (
            <div className="flex items-center justify-center">
                <span className="whitespace-nowrap">변경일</span>
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Info className="hidden sm:inline h-3 w-3 text-gray-400 ml-1" />
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>데이터베이스에서 마짉막으로 업데이트된 날짜입니다.</p>
                            <p>상세 정보는 링크를 클릭하여 확인하세요.</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            </div>
        ),
        meta: {
            className: 'px-2 sm:px-4', // 모바일에서 좌우 패딩 줄이기
        },
        cell: ({ row }) => {
            if (selectedDatabase !== 'worms' && selectedDatabase !== 'col') return null;
            const lastModified = row.original.lastModified;
            if (!lastModified) {
                return (
                    <div className="text-center">
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span className="cursor-help text-gray-400 whitespace-nowrap">-</span>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>변경일 정보가 제공되지 않습니다.</p>
                                    <p>링크를 클릭하여 상세 정보를 확인하세요.</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </div>
                );
            }

            // 날짜 형식 변환 (YYYY-MM-DD)
            try {
                const date = new Date(lastModified);
                const formattedDate = date.toLocaleDateString('ko-KR', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                }).replace(/\. /g, '-').replace('.', '');

                // 모바일에서는 툴팁 없이 날짜만 표시
                return (
                    <div className="text-center whitespace-nowrap">
                        <span className="sm:hidden">{formattedDate}</span>
                        <div className="hidden sm:inline-block">
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <span className="cursor-help">{formattedDate}</span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>데이터베이스 최종 업데이트: {formattedDate}</p>
                                        <p>더 자세한 변경 내역은 링크에서 확인하세요.</p>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        </div>
                    </div>
                );
            } catch {
                return <div className="text-center whitespace-nowrap">{lastModified}</div>;
            }
        },
    },
  ];

  // 데이터베이스 및 모바일 여부에 따라 컬럼 필터링
  return columns.filter(col => {
      // 모바일에서는 rowNumber와 actions 컬럼 제거
      if (isMobile && (col.id === 'rowNumber' || col.id === 'actions')) return false;
      if (col.id === 'typeStrain' && selectedDatabase !== 'lpsn') return false;
      if (col.id === 'lastModified' && selectedDatabase !== 'worms' && selectedDatabase !== 'col') return false;
      return true;
  });
};


// 기본 컬럼 (호환성 유지)
export const columns = createColumns('worms', () => {});