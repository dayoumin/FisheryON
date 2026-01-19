'use client';

import { ValidationResult } from "@/app/lib/types";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from 'date-fns';
import { ko } from 'date-fns/locale';

interface ResultsTableProps {
  results: ValidationResult[];
  selectedDatabase: string;
}

export default function ResultsTable({ results, selectedDatabase }: ResultsTableProps) {
  const renderCacheInfo = (result: ValidationResult) => {
    if (!result.isCached || !result.searchedAt) return null;
    
    const searchedDate = new Date(result.searchedAt);
    const timeAgo = formatDistanceToNow(searchedDate, { 
      addSuffix: true, 
      locale: ko 
    });
    
    return (
      <div className="flex items-center gap-2 mt-1">
        <Badge variant="secondary" className="text-xs">
          캐시됨
        </Badge>
        <span className="text-xs text-gray-500">
          검색일: {searchedDate.toLocaleDateString('ko-KR')} ({timeAgo})
        </span>
      </div>
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              학명
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              상태
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              유효 학명
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              데이터베이스
            </th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              캐시 정보
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {results.map((result, index) => (
            <tr key={index}>
              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                {result.scientificName}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <Badge variant={result.isValid ? "default" : "destructive"}>
                  {result.status}
                </Badge>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {result.acceptedName || '-'}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {selectedDatabase.toUpperCase()}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm">
                {renderCacheInfo(result)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}