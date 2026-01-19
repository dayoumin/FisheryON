import { useState, useEffect, useRef } from "react";
import { ValidationProps } from "./types";
import { FILE_INPUT_LIMIT } from "../../constants";
import { FormField, ValidationContainer } from "@/app/components/common";
import { Send, Upload, FileText } from "lucide-react";
import { getApiEndpoint } from "@/app/lib/api-config";

interface FileInputFormProps extends ValidationProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  onValidate: () => Promise<void>;
  hasSearched?: boolean;
}

export default function FileInputForm({
  file,
  onFileChange,
  onValidate,
  selectedDatabase,
  isLoading,
  hasSearched = false
}: FileInputFormProps) {
  const [estimatedItemCount, setEstimatedItemCount] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);


  // 파일 변경 시 예상 항목 수 계산
  useEffect(() => {
    if (file) {
      estimateItemCount(file);
    } else {
      setEstimatedItemCount(0);
    }
  }, [file]);

  const estimateItemCount = async (file: File) => {
    try {
      // 실제 파싱을 통해 정확한 항목 수 가져오기
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch(getApiEndpoint('/api/parse'), {
        method: 'POST',
        body: formData,
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result.totalCount !== undefined) {
          setEstimatedItemCount(result.totalCount);
          return;
        }
      }
      
      // API 호출 실패 시 폴백: 파일 크기 기반 추정
      if (file.name.endsWith('.csv')) {
        try {
          const text = await file.text();
          const lines = text.split('\n').filter(line => line.trim().length > 0);
          const estimated = Math.max(0, lines.length - 1);
          setEstimatedItemCount(estimated);
        } catch {
          // CSV 파일 읽기 실패 시에도 파일 크기 기반 추정
          const fileSizeKB = file.size / 1024;
          const estimated = Math.ceil(fileSizeKB * 20);
          setEstimatedItemCount(Math.min(estimated, FILE_INPUT_LIMIT));
        }
      } else {
        // Excel 파일의 경우 파일 크기 기반 추정
        const fileSizeKB = file.size / 1024;
        const estimated = Math.ceil(fileSizeKB * 20);
        setEstimatedItemCount(Math.min(estimated, FILE_INPUT_LIMIT));
      }
    } catch (error) {
      console.warn('파일 내용 분석 중 오류:', error);
      // 모든 방법 실패 시 파일 크기 기반 추정
      const fileSizeKB = file.size / 1024;
      const estimated = Math.ceil(fileSizeKB * 20);
      setEstimatedItemCount(Math.min(estimated, FILE_INPUT_LIMIT));
    }
  };

  const handleFileChange = (selectedFile: File | null) => {
    try {
      onFileChange(selectedFile);
      // 파일이 선택되면 바로 예상 항목 수 계산
      if (selectedFile) {
        estimateItemCount(selectedFile);
      }
    } catch (error) {
      console.error('파일 처리 중 오류:', error);
    }
  };

  const getEstimatedTime = () => {
    if (!estimatedItemCount) return '';
    
    let minutes = 0;
    if (selectedDatabase === 'lpsn') {
      if (estimatedItemCount <= 50) {
        minutes = Math.ceil(estimatedItemCount * 1.5 / 60);
      } else if (estimatedItemCount <= 200) {
        minutes = Math.ceil(estimatedItemCount * 3 / 60);
      } else {
        minutes = Math.ceil(estimatedItemCount * 5 / 60);
      }
    } else {
      if (estimatedItemCount <= 100) {
        minutes = Math.ceil(estimatedItemCount * 0.5 / 60);
      } else if (estimatedItemCount <= 500) {
        minutes = Math.ceil(estimatedItemCount * 1 / 60);
      } else {
        minutes = Math.ceil(estimatedItemCount * 2 / 60);
      }
    }
    
    return `약 ${minutes}분`;
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    const validFile = files.find(file => 
      file.type === 'text/csv' || 
      file.type === 'application/vnd.ms-excel' ||
      file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.name.endsWith('.csv') ||
      file.name.endsWith('.xlsx') ||
      file.name.endsWith('.xls')
    );

    if (validFile) {
      handleFileChange(validFile);
    }
  };

  const handleClick = () => {
    if (!isLoading) {
      fileInputRef.current?.click();
    }
  };

  return (
    <ValidationContainer>
      <FormField
        label="파일 업로드"
      >
        <div
          className={`
            border rounded-lg p-2 text-center cursor-pointer transition-colors min-h-[60px] flex flex-col justify-center
            ${isDragOver 
              ? 'border-blue-400 bg-blue-50' 
              : file && !hasSearched
                ? 'border-gray-300 bg-white' 
                : !file
                  ? 'border-gray-200 bg-gray-50'
                  : 'border-gray-200 bg-white'
            }
            ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}
          `}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={handleClick}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const selectedFile = e.target.files?.[0];
              handleFileChange(selectedFile || null);
              e.target.value = '';
            }}
            disabled={isLoading}
          />

          {!file || hasSearched ? (
            <div className="flex flex-col items-center justify-center">
              <Upload className="w-6 h-6 mb-2 text-gray-400" />
              <p className="text-sm font-medium mb-1">파일을 드래그하거나 클릭하여 선택하세요</p>
              <p className="text-xs text-gray-500">CSV, Excel 파일 지원</p>
            </div>
          ) : !hasSearched ? (
            <div className="relative flex items-center justify-center gap-2">
              <FileText className="w-5 h-5 text-gray-600 flex-shrink-0" />
              <p className="text-sm">
                {file.name}
                {estimatedItemCount > 0 && (
                  <span className="text-gray-600 ml-1">
                    ({estimatedItemCount.toLocaleString()}개, {getEstimatedTime()})
                  </span>
                )}
              </p>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onValidate();
                }}
                disabled={!file || !selectedDatabase || isLoading}
                className="p-2 rounded-full bg-white border border-gray-300 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
                title={isLoading ? '검증 중...' : '검증 시작'}
              >
                <Send className="w-4 h-4 text-green-600" />
              </button>
            </div>
          ) : null}
        </div>
      </FormField>
    </ValidationContainer>
  );
}
