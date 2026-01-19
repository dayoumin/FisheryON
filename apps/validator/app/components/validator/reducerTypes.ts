import { ValidationResult } from '@/app/lib/types';

export type ValidatorAction =
  | { type: 'SET_ACTIVE_TAB'; payload: string }
  | { type: 'SET_DATABASE'; payload: string }
  | { type: 'SET_MANUAL_INPUT'; payload: string }
  | { type: 'SET_FILE'; payload: { database: string; file: File | null } }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_RESULTS'; payload: { database: string; results: ValidationResult[] } }
  | { type: 'UPDATE_MANUAL_PROGRESS'; payload: { current: number; total: number; currentItemName: string } }
  | { type: 'UPDATE_FILE_PROGRESS'; payload: { current: number; total: number; currentItemName: string } }
  | { type: 'RESET_PROGRESS' };

export interface ValidatorState {
  activeTab: string;
  selectedDatabase: string;
  manualInput: string;
  files: {
    [key: string]: File | null;
  };
  isLoading: boolean;
  error: string | null;
  results: {
    [key: string]: ValidationResult[];
  };
  manualValidation: {
    directProgress: number;
    currentItemName: string;
    totalItems: number;
  };
  fileValidation: {
    progress: number;
    currentProcessingName: string;
    totalItems: number;
  };
}

export const initialState: ValidatorState = {
  activeTab: 'manual',
  selectedDatabase: 'worms', // Default to worms selected
  manualInput: '',
  files: {},
  isLoading: false,
  error: null,
  results: {},
  manualValidation: {
    directProgress: 0,
    currentItemName: '',
    totalItems: 0,
  },
  fileValidation: {
    progress: 0,
    currentProcessingName: '',
    totalItems: 0,
  },
};
