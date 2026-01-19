import { ValidationResult } from '@/app/lib/types';

export interface ValidationProps {
  selectedDatabase: string;
  isLoading: boolean;
  error: string | null;
}

export interface FileValidationState {
  progress: number;
  currentProcessingName: string;
  totalItems: number;
}

export interface ManualValidationState {
  directProgress: number;
  currentItemName: string;
  totalItems: number;
}

export interface ManualInputFormProps extends ValidationProps {
  manualInput: string;
  onInputChange: (value: string) => void;
  onValidate: () => void;
}

export interface FileInputFormProps extends ValidationProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  onValidate: () => void;
}

export interface ProgressIndicatorProps {
  isLoading: boolean;
  activeTab: string;
  manualValidation: ManualValidationState;
  fileValidation: FileValidationState;
}

export interface ResultsDisplayProps {
  results: ValidationResult[];
  validCount: number;
  invalidCount: number;
  onDownloadExcel: () => void;
}
