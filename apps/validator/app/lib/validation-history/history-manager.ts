import { ValidationHistoryDatabase } from './types';
import { MemoryValidationHistory } from './memory-history';

type ElectronWindow = Window & {
  process?: {
    versions?: {
      electron?: string;
    };
  };
};

export class ValidationHistoryManager {
  private static instance: ValidationHistoryManager;
  private database: ValidationHistoryDatabase;

  private constructor() {
    // 기본적으로 메모리 구현 사용
    this.database = new MemoryValidationHistory();
    
    // Electron 환경에서는 SQLite 사용 시도
    if (typeof window !== 'undefined' && (window as ElectronWindow).process?.versions?.electron) {
      this.initializeSQLiteDatabase();
    }
  }

  private async initializeSQLiteDatabase(): Promise<void> {
    try {
      // Only load SQLite in Electron environment
      if (typeof window !== 'undefined' && (window as ElectronWindow).process?.versions?.electron) {
        const { SQLiteValidationHistory } = await import('./sqlite-history');
        this.database = new SQLiteValidationHistory();
      }
    } catch (error) {
      console.warn('SQLite validation history not available, using memory storage:', error);
    }
  }

  static getInstance(): ValidationHistoryManager {
    if (!ValidationHistoryManager.instance) {
      ValidationHistoryManager.instance = new ValidationHistoryManager();
    }
    return ValidationHistoryManager.instance;
  }

  getDatabase(): ValidationHistoryDatabase {
    return this.database;
  }
}