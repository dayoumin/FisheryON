"use client"

import * as React from "react"
import {
  Cell,
  ColumnDef,
  ColumnFiltersState,
  Header,
  HeaderGroup,
  Row,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
// Dropdown menu imports removed - not used currently
// import {
//   DropdownMenu,
//   DropdownMenuCheckboxItem,
//   DropdownMenuContent,
//   DropdownMenuLabel,
//   DropdownMenuSeparator,
//   DropdownMenuTrigger,
// } from "@/components/ui/dropdown-menu"
import { Copy, Filter, X, FileText, FileDown, Hash } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { ValidationResult } from "@/app/lib/types"

interface DataTableProps<TData extends ValidationResult, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  onClearResults?: () => void
  onDownloadExcel?: () => void
  totalCount?: number
  validCount?: number
  invalidCount?: number
  fileName?: string
}

export function DataTable<TData extends ValidationResult, TValue>({
  columns,
  data,
  onClearResults,
  onDownloadExcel,
  totalCount = 0,
  validCount = 0,
  invalidCount = 0,
  fileName,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [showOnlyErrors, setShowOnlyErrors] = React.useState(false)
  const { toast } = useToast()

  const filteredData = React.useMemo(() => {
    if (!showOnlyErrors) return data;
    return data.filter((item) => {
      return !item.isValid || item.worms?.error || item.lpsn?.error || item.col?.error;
    });
  }, [data, showOnlyErrors]);

  const table = useReactTable({
    data: filteredData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
    },
  })


  const copySelectedToClipboard = () => {
    const selectedRows = table.getFilteredRowModel().rows.map(row => {
      const item = row.original;
      return `${item.scientificName}\t${item.acceptedName || '-'}\t${item.authority?.name || '-'}\t${item.isValid ? '유효' : '무효'}`;
    });
    
    const header = `학명\t인정된 학명\t명명자\t상태`;
    const textToCopy = [header, ...selectedRows].join('\n');
    
    navigator.clipboard.writeText(textToCopy).then(() => {
      toast({
        title: "복사 완료",
        description: `${selectedRows.length}개의 결과가 클립보드에 복사되었습니다.`,
      });
    });
  };

  return (
    <div>
      <div className="flex items-center justify-between py-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Hash className="h-4 w-4" />
            <span>{totalCount}</span>
            <span className="text-green-600">✓ {validCount}</span>
            <span className="text-red-600">✗ {invalidCount}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowOnlyErrors(!showOnlyErrors)}
            className={`hidden sm:flex ${showOnlyErrors ? "bg-red-50 border-red-200" : ""}`}
          >
            <Filter className="h-4 w-4 mr-2" />
            {
              showOnlyErrors ? "오류 항목만" : "전체"
            }
          </Button>
        </div>
        {fileName && (
          <div className="hidden sm:flex items-center gap-1 text-sm text-black">
            <FileText className="h-3 w-3" />
            <span className="truncate max-w-[150px]" title={fileName}>{fileName}</span>
          </div>
        )}
        <div className="hidden sm:flex items-center gap-2">
          {onDownloadExcel && (
            <Button
              variant="outline"
              size="sm"
              onClick={onDownloadExcel}
              disabled={data.length === 0}
              title="Excel 다운로드"
              aria-label="Excel 다운로드"
            >
              <FileDown className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={copySelectedToClipboard}
            disabled={table.getFilteredRowModel().rows.length === 0}
            title="결과 복사"
            aria-label="결과 복사"
          >
            <Copy className="h-4 w-4" />
          </Button>
          {onClearResults && (
            <Button
              variant="outline"
              size="sm"
              onClick={onClearResults}
              disabled={data.length === 0}
              title="결과 지우기"
              aria-label="결과 지우기"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup: HeaderGroup<TData>) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header: Header<TData, unknown>) => {
                  const headerClassName = header.column.columnDef.meta?.className ||
                    (header.column.id === 'rowNumber' ? 'px-1 sm:px-2' : undefined);

                  return (
                    <TableHead
                      key={header.id}
                      style={{ width: header.getSize() !== 150 ? `${header.getSize()}px` : undefined }}
                      className={headerClassName}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row: Row<TData>) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell: Cell<TData, unknown>) => (
                    <TableCell
                      key={cell.id}
                      className={cell.column.columnDef.meta?.className}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  결과가 없습니다.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-center py-2">
        <div className="flex items-center space-x-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            이전
          </Button>
          <span className="text-sm font-medium px-3 py-1">
            {table.getState().pagination.pageIndex + 1} / {table.getPageCount()}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            다음
          </Button>
        </div>
      </div>
    </div>
  )
}