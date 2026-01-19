// 검증 이력 관련 타입 정의

export interface ValidationHistoryEntry {
  id?: number;
  scientificName: string;
  validatedName?: string;
  koreanName?: string;
  englishName?: string;
  isValid: boolean;
  status: string;
  validationDate: Date;
  databases: {
    worms?: boolean;
    lpsn?: boolean;
    col?: boolean;
  };
  // 검증 당시의 전체 결과 스냅샷
  validationSnapshot: {
    worms?: Record<string, unknown>;
    lpsn?: Record<string, unknown>;
    col?: Record<string, unknown>;
  };
  // 분류 정보
  taxonomy?: {
    kingdom?: string;
    phylum?: string;
    class?: string;
    order?: string;
    family?: string;
    genus?: string;
  };
}

export interface ValidationHistoryStats {
  totalValidations: number;
  uniqueSpecies: number;
  validSpecies: number;
  invalidSpecies: number;
  lastValidationDate: Date | null;
  frequentlyValidated: Array<{
    scientificName: string;
    count: number;
  }>;
}

export interface ValidationHistoryDatabase {
  addEntry(entry: Omit<ValidationHistoryEntry, 'id'>): Promise<void>;
  getEntry(scientificName: string): Promise<ValidationHistoryEntry | null>;
  getAllEntries(): Promise<ValidationHistoryEntry[]>;
  getEntriesByDateRange(startDate: Date, endDate: Date): Promise<ValidationHistoryEntry[]>;
  getStats(): Promise<ValidationHistoryStats>;
  clear(): Promise<void>;
  exportToFormat(format: 'excel' | 'csv' | 'json'): Promise<string | Buffer | unknown[]>;
}