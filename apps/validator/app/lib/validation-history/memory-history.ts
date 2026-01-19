import { ValidationHistoryEntry, ValidationHistoryStats, ValidationHistoryDatabase } from './types';

export class MemoryValidationHistory implements ValidationHistoryDatabase {
  private entries: ValidationHistoryEntry[] = [];
  private idCounter: number = 1;

  async addEntry(entry: Omit<ValidationHistoryEntry, 'id'>): Promise<void> {
    const newEntry: ValidationHistoryEntry = {
      ...entry,
      id: this.idCounter++
    };
    this.entries.unshift(newEntry); // 최신 항목을 앞에 추가
  }

  async getEntry(scientificName: string): Promise<ValidationHistoryEntry | null> {
    return this.entries.find(entry => 
      entry.scientificName.toLowerCase() === scientificName.toLowerCase()
    ) || null;
  }

  async getAllEntries(): Promise<ValidationHistoryEntry[]> {
    return [...this.entries];
  }

  async getEntriesByDateRange(startDate: Date, endDate: Date): Promise<ValidationHistoryEntry[]> {
    return this.entries.filter(entry => {
      const entryDate = new Date(entry.validationDate);
      return entryDate >= startDate && entryDate <= endDate;
    });
  }

  async getStats(): Promise<ValidationHistoryStats> {
    const uniqueSpeciesSet = new Set(this.entries.map(e => e.scientificName.toLowerCase()));
    const validEntries = this.entries.filter(e => e.isValid);
    const invalidEntries = this.entries.filter(e => !e.isValid);
    
    // 빈도수 계산
    const frequencyMap = new Map<string, number>();
    this.entries.forEach(entry => {
      const key = entry.scientificName.toLowerCase();
      frequencyMap.set(key, (frequencyMap.get(key) || 0) + 1);
    });
    
    const frequentlyValidated = Array.from(frequencyMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([scientificName, count]) => ({ scientificName, count }));
    
    const lastValidationDate = this.entries.length > 0 
      ? new Date(this.entries[0].validationDate)
      : null;
    
    return {
      totalValidations: this.entries.length,
      uniqueSpecies: uniqueSpeciesSet.size,
      validSpecies: new Set(validEntries.map(e => e.scientificName.toLowerCase())).size,
      invalidSpecies: new Set(invalidEntries.map(e => e.scientificName.toLowerCase())).size,
      lastValidationDate,
      frequentlyValidated
    };
  }

  async clear(): Promise<void> {
    this.entries = [];
    this.idCounter = 1;
  }

  async exportToFormat(format: 'excel' | 'csv' | 'json'): Promise<string | Buffer | unknown[]> {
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
  }
}