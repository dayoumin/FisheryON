// 공통 타입 정의
export type Database = 'worms' | 'col' | 'lpsn';

export interface ValidationResult {
  isValid: boolean;
  genus?: string;
  family?: string;
  kingdom?: string;
  species?: string;
  validName?: string;
  errorType?: string;
}

export interface SearchFilter {
  database?: Database;
  startDate?: Date;
  endDate?: Date;
  isValid?: boolean;
  country?: string;
}