/* eslint-disable @typescript-eslint/no-explicit-any */
import { ValidationHistoryEntry, ValidationHistoryStats, ValidationHistoryDatabase } from './types';
// SQLite Database type will be imported dynamically
type SQLiteDatabase = any;
import path from 'path';

export class SQLiteValidationHistory implements ValidationHistoryDatabase {
  private db: SQLiteDatabase | null = null;
  private dbPath: string;
  private initialized: boolean = false;

  constructor(dbPath?: string) {
    // Electron의 userData 경로 사용
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      this.dbPath = dbPath || path.join((window as any).electronAPI.getPath('userData'), 'validation-history.db');
    } else {
      this.dbPath = dbPath || './validation-history.db';
    }
    this.initializeDatabase();
  }

  private async initializeDatabase(): Promise<void> {
    try {
      // Only load better-sqlite3 in Electron environment
      if (typeof window === 'undefined' || (window as any).process?.versions?.electron) {
        const Database = (await import('better-sqlite3')).default;
        this.db = new Database(this.dbPath) as SQLiteDatabase;
        
        // Enable WAL mode for better performance
        this.db.pragma('journal_mode = WAL');
        
        // Create tables
        this.db.exec(`
          CREATE TABLE IF NOT EXISTS validation_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scientific_name TEXT NOT NULL,
            validated_name TEXT,
            korean_name TEXT,
            english_name TEXT,
            is_valid INTEGER NOT NULL,
            status TEXT NOT NULL,
            validation_date INTEGER NOT NULL,
            databases_worms INTEGER,
            databases_lpsn INTEGER,
            databases_col INTEGER,
            validation_snapshot TEXT,
            taxonomy_kingdom TEXT,
            taxonomy_phylum TEXT,
            taxonomy_class TEXT,
            taxonomy_order TEXT,
            taxonomy_family TEXT,
            taxonomy_genus TEXT
          );
          
          CREATE INDEX IF NOT EXISTS idx_scientific_name ON validation_history(scientific_name);
          CREATE INDEX IF NOT EXISTS idx_validation_date ON validation_history(validation_date);
        `);
        
        this.initialized = true;
      }
    } catch (error) {
      console.error('Failed to initialize SQLite validation history:', error);
    }
  }

  private ensureInitialized(): SQLiteDatabase {
    if (!this.initialized || !this.db) {
      throw new Error('SQLite validation history not initialized');
    }
    return this.db;
  }

  async addEntry(entry: Omit<ValidationHistoryEntry, 'id'>): Promise<void> {
    try {
      const db = this.ensureInitialized();

      db.prepare(`
        INSERT INTO validation_history (
          scientific_name, validated_name, korean_name, english_name,
          is_valid, status, validation_date,
          databases_worms, databases_lpsn, databases_col,
          validation_snapshot,
          taxonomy_kingdom, taxonomy_phylum, taxonomy_class,
          taxonomy_order, taxonomy_family, taxonomy_genus
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        entry.scientificName,
        entry.validatedName || null,
        entry.koreanName || null,
        entry.englishName || null,
        entry.isValid ? 1 : 0,
        entry.status,
        entry.validationDate.getTime(),
        entry.databases.worms ? 1 : 0,
        entry.databases.lpsn ? 1 : 0,
        entry.databases.col ? 1 : 0,
        JSON.stringify(entry.validationSnapshot),
        entry.taxonomy?.kingdom || null,
        entry.taxonomy?.phylum || null,
        entry.taxonomy?.class || null,
        entry.taxonomy?.order || null,
        entry.taxonomy?.family || null,
        entry.taxonomy?.genus || null
      );
    } catch (error) {
      console.error('Failed to add validation history entry:', error);
    }
  }

  async getEntry(scientificName: string): Promise<ValidationHistoryEntry | null> {
    try {
      const db = this.ensureInitialized();

      const row = db.prepare(`
        SELECT * FROM validation_history
        WHERE scientific_name = ?
        ORDER BY validation_date DESC
        LIMIT 1
      `).get(scientificName) as any;
      
      if (!row) return null;
      
      return this.rowToEntry(row);
    } catch (error) {
      console.error('Failed to get validation history entry:', error);
      return null;
    }
  }

  async getAllEntries(): Promise<ValidationHistoryEntry[]> {
    try {
      const db = this.ensureInitialized();

      const rows = db.prepare(`
        SELECT * FROM validation_history
        ORDER BY validation_date DESC
      `).all() as any[];
      
      return rows.map(row => this.rowToEntry(row));
    } catch (error) {
      console.error('Failed to get all validation history entries:', error);
      return [];
    }
  }

  async getEntriesByDateRange(startDate: Date, endDate: Date): Promise<ValidationHistoryEntry[]> {
    try {
      const db = this.ensureInitialized();

      const rows = db.prepare(`
        SELECT * FROM validation_history
        WHERE validation_date BETWEEN ? AND ?
        ORDER BY validation_date DESC
      `).all(startDate.getTime(), endDate.getTime()) as any[];
      
      return rows.map(row => this.rowToEntry(row));
    } catch (error) {
      console.error('Failed to get entries by date range:', error);
      return [];
    }
  }

  async getStats(): Promise<ValidationHistoryStats> {
    try {
      const db = this.ensureInitialized();

      const stats = db.prepare(`
        SELECT
          COUNT(*) as total_validations,
          COUNT(DISTINCT scientific_name) as unique_species,
          SUM(CASE WHEN is_valid = 1 THEN 1 ELSE 0 END) as valid_species,
          SUM(CASE WHEN is_valid = 0 THEN 1 ELSE 0 END) as invalid_species,
          MAX(validation_date) as last_validation_date
        FROM validation_history
      `).get() as any;

      const frequentlyValidated = db.prepare(`
        SELECT scientific_name, COUNT(*) as count
        FROM validation_history
        GROUP BY scientific_name
        ORDER BY count DESC
        LIMIT 10
      `).all() as any[];
      
      return {
        totalValidations: stats.total_validations || 0,
        uniqueSpecies: stats.unique_species || 0,
        validSpecies: stats.valid_species || 0,
        invalidSpecies: stats.invalid_species || 0,
        lastValidationDate: stats.last_validation_date ? new Date(stats.last_validation_date) : null,
        frequentlyValidated: frequentlyValidated.map(row => ({
          scientificName: row.scientific_name,
          count: row.count
        }))
      };
    } catch (error) {
      console.error('Failed to get validation history stats:', error);
      return {
        totalValidations: 0,
        uniqueSpecies: 0,
        validSpecies: 0,
        invalidSpecies: 0,
        lastValidationDate: null,
        frequentlyValidated: []
      };
    }
  }

  async clear(): Promise<void> {
    try {
      const db = this.ensureInitialized();
      db.prepare('DELETE FROM validation_history').run();
    } catch (error) {
      console.error('Failed to clear validation history:', error);
    }
  }

  async exportToFormat(format: 'excel' | 'csv' | 'json'): Promise<any> {
    try {
      const entries = await this.getAllEntries();
      
      if (format === 'json') {
        return entries;
      }
      
      // CSV/Excel 형식을 위한 플랫 데이터 변환
      const flatData = entries.map(entry => ({
        '학명': entry.scientificName,
        '검증된 학명': entry.validatedName || '',
        '국명': entry.koreanName || '',
        '영명': entry.englishName || '',
        '유효성': entry.isValid ? '유효' : '무효',
        '상태': entry.status,
        '검증일시': new Date(entry.validationDate).toLocaleString('ko-KR'),
        'WoRMS': entry.databases.worms ? 'O' : 'X',
        'LPSN': entry.databases.lpsn ? 'O' : 'X',
        'CoL': entry.databases.col ? 'O' : 'X',
        '계': entry.taxonomy?.kingdom || '',
        '문': entry.taxonomy?.phylum || '',
        '강': entry.taxonomy?.class || '',
        '목': entry.taxonomy?.order || '',
        '과': entry.taxonomy?.family || '',
        '속': entry.taxonomy?.genus || ''
      }));
      
      if (format === 'csv') {
        // CSV 문자열 생성
        const headers = Object.keys(flatData[0] || {});
        const csvRows = [
          headers.join(','),
          ...flatData.map(row => 
            headers.map(header => {
              const value = row[header as keyof typeof row];
              // CSV 이스케이프 처리
              if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
                return `"${value.replace(/"/g, '""')}"`;
              }
              return value;
            }).join(',')
          )
        ];
        return csvRows.join('\n');
      }
      
      // Excel 형식은 flatData 반환 (프론트엔드에서 처리)
      return flatData;
    } catch (error) {
      console.error('Failed to export validation history:', error);
      throw error;
    }
  }

  private rowToEntry(row: any): ValidationHistoryEntry {
    return {
      id: row.id,
      scientificName: row.scientific_name,
      validatedName: row.validated_name,
      koreanName: row.korean_name,
      englishName: row.english_name,
      isValid: row.is_valid === 1,
      status: row.status,
      validationDate: new Date(row.validation_date),
      databases: {
        worms: row.databases_worms === 1,
        lpsn: row.databases_lpsn === 1,
        col: row.databases_col === 1
      },
      validationSnapshot: JSON.parse(row.validation_snapshot || '{}'),
      taxonomy: {
        kingdom: row.taxonomy_kingdom,
        phylum: row.taxonomy_phylum,
        class: row.taxonomy_class,
        order: row.taxonomy_order,
        family: row.taxonomy_family,
        genus: row.taxonomy_genus
      }
    };
  }

  close(): void {
    if (this.db && this.initialized) {
      this.db.close();
      this.initialized = false;
    }
  }
}