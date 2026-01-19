// 통계 수집 시스템 - 개인정보 없이 학술 트렌드 분석
import type { Database } from './types';
import type { ValidationResult } from '@/app/lib/types';

export interface SearchRecord {
  timestamp: number;
  scientificName: string;
  database: Database;
  isValid: boolean;
  genus?: string;           // 속명 (통계용)
  species?: string;         // 종명 (종별 통계용)
  family?: string;          // 과명 (분류학적 통계)
  kingdom?: string;         // 계 (동물/식물/세균 등)
  ipCountry?: string;       // 국가 (IP 기반)
  ipOrg?: string;          // 조직/대학 (IP 기반)
  searchType: 'manual' | 'file';
  errorType?: string;       // 오류 유형
  validName?: string;       // 유효한 학명 (synonym인 경우)
}

export interface TrendData {
  // 인기 검색어
  topSearches: Array<{
    name: string;
    count: number;
    trend: 'up' | 'down' | 'stable';
  }>;

  // 분류학적 통계
  taxonomicDistribution: {
    byKingdom: Record<string, number>;
    byFamily: Array<{ name: string; count: number }>;
    byGenus: Array<{ name: string; count: number }>;
    bySpecies: Array<{
      name: string;
      genus: string;
      count: number;
      validCount: number;
      invalidCount: number;
      databases: Record<string, number>;
    }>;
  };

  // 지역별 통계
  geographicDistribution: {
    byCountry: Record<string, number>;
    byOrganization: Array<{ name: string; type: string; count: number }>;
  };

  // 시간대별 패턴
  temporalPatterns: {
    hourlyAverage: number[];     // 24시간
    dailyAverage: number[];      // 7일
    monthlyTotal: number[];      // 12개월
  };

  // 오류 분석
  errorAnalysis: {
    commonMisspellings: Array<{ input: string; suggestion: string; count: number }>;
    invalidationReasons: Record<string, number>;
  };
}

class AnalyticsCollector {
  private searchHistory: SearchRecord[] = [];
  private readonly MAX_HISTORY_SIZE = 100000; // 메모리 제한
  private readonly RETENTION_DAYS = 365; // 1년 보관

  // 검색 기록 추가 (개인정보 제거)
  async recordSearch(data: {
    scientificName: string;
    database: Database;
    isValid: boolean;
    result?: Partial<ValidationResult>;
    ip?: string;
    searchType: 'manual' | 'file';
  }) {
    // IP에서 대략적 정보 추출 (실제로는 GeoIP 서비스 사용)
    const geoInfo = await this.getGeoInfo(data.ip);

    const record: SearchRecord = {
      timestamp: Date.now(),
      scientificName: data.scientificName,
      database: data.database,
      isValid: data.isValid,
      searchType: data.searchType,
      ipCountry: geoInfo?.country,
      ipOrg: geoInfo?.organization,
    };

    // 분류학적 정보 추출
    if (data.result) {
      record.genus = data.result.genus;
      record.family = data.result.family;
      record.kingdom = data.result.kingdom;

      // 종명 추출 (학명에서 두 번째 단어)
      const nameParts = data.scientificName.trim().split(' ');
      if (nameParts.length >= 2) {
        record.species = nameParts[1];
      }

      // 유효한 학명 (synonym인 경우)
      if (data.result.acceptedName && data.result.acceptedName !== data.scientificName) {
        record.validName = data.result.acceptedName;
      }

      if (!data.isValid && data.result.status) {
        record.errorType = data.result.status;
      }
    }

    this.searchHistory.push(record);

    // 메모리 관리
    if (this.searchHistory.length > this.MAX_HISTORY_SIZE) {
      this.cleanupOldRecords();
    }
  }

  // 트렌드 분석
  analyzeTrends(period: 'day' | 'week' | 'month' | 'quarter' | 'year'): TrendData {
    const now = Date.now();
    const periodMs = this.getPeriodMs(period);
    const relevantRecords = this.searchHistory.filter(
      record => now - record.timestamp <= periodMs
    );

    return {
      topSearches: this.getTopSearches(relevantRecords),
      taxonomicDistribution: this.getTaxonomicDistribution(relevantRecords),
      geographicDistribution: this.getGeographicDistribution(relevantRecords),
      temporalPatterns: this.getTemporalPatterns(relevantRecords),
      errorAnalysis: this.getErrorAnalysis(relevantRecords),
    };
  }

  // 인기 검색어 분석
  private getTopSearches(records: SearchRecord[]): TrendData['topSearches'] {
    const counts = new Map<string, number>();

    records.forEach(record => {
      const name = record.scientificName.toLowerCase();
      counts.set(name, (counts.get(name) || 0) + 1);
    });

    // 이전 기간과 비교하여 트렌드 계산
    const previousPeriodCounts = this.getPreviousPeriodCounts(records[0]?.timestamp || Date.now());

    return Array.from(counts.entries())
      .map(([name, count]) => {
        const prevCount = previousPeriodCounts.get(name) || 0;
        let trend: 'up' | 'down' | 'stable' = 'stable';

        if (count > prevCount * 1.2) trend = 'up';
        else if (count < prevCount * 0.8) trend = 'down';

        return { name, count, trend };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 20); // Top 20
  }

  // 분류학적 분포
  private getTaxonomicDistribution(records: SearchRecord[]): TrendData['taxonomicDistribution'] {
    const byKingdom: Record<string, number> = {};
    const familyCounts = new Map<string, number>();
    const genusCounts = new Map<string, number>();
    const speciesData = new Map<string, {
      genus: string;
      count: number;
      validCount: number;
      invalidCount: number;
      databases: Record<string, number>;
    }>();

    records.forEach(record => {
      if (record.kingdom) {
        byKingdom[record.kingdom] = (byKingdom[record.kingdom] || 0) + 1;
      }
      if (record.family) {
        familyCounts.set(record.family, (familyCounts.get(record.family) || 0) + 1);
      }
      if (record.genus) {
        genusCounts.set(record.genus, (genusCounts.get(record.genus) || 0) + 1);
      }

      // 종별 통계 수집
      const fullName = record.scientificName;
      if (fullName) {
        if (!speciesData.has(fullName)) {
          speciesData.set(fullName, {
            genus: record.genus || '',
            count: 0,
            validCount: 0,
            invalidCount: 0,
            databases: {}
          });
        }

        const species = speciesData.get(fullName)!;
        species.count++;
        if (record.isValid) {
          species.validCount++;
        } else {
          species.invalidCount++;
        }

        // 데이터베이스별 카운트
        const db = record.database;
        species.databases[db] = (species.databases[db] || 0) + 1;
      }
    });

    return {
      byKingdom,
      byFamily: Array.from(familyCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      byGenus: Array.from(genusCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      bySpecies: Array.from(speciesData.entries())
        .map(([name, data]) => ({
          name,
          ...data
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 50), // Top 50 species
    };
  }

  // 지역별 분포
  private getGeographicDistribution(records: SearchRecord[]): TrendData['geographicDistribution'] {
    const byCountry: Record<string, number> = {};
    const orgCounts = new Map<string, { type: string; count: number }>();

    records.forEach(record => {
      if (record.ipCountry) {
        byCountry[record.ipCountry] = (byCountry[record.ipCountry] || 0) + 1;
      }
      if (record.ipOrg) {
        const org = orgCounts.get(record.ipOrg) || {
          type: this.detectOrgType(record.ipOrg),
          count: 0
        };
        org.count++;
        orgCounts.set(record.ipOrg, org);
      }
    });

    return {
      byCountry,
      byOrganization: Array.from(orgCounts.entries())
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    };
  }

  // 시간 패턴 분석
  private getTemporalPatterns(records: SearchRecord[]): TrendData['temporalPatterns'] {
    const hourlyCount = new Array(24).fill(0);
    const dailyCount = new Array(7).fill(0);
    const monthlyCount = new Array(12).fill(0);

    records.forEach(record => {
      const date = new Date(record.timestamp);
      hourlyCount[date.getHours()]++;
      dailyCount[date.getDay()]++;
      monthlyCount[date.getMonth()]++;
    });

    // 평균 계산
    const days = records.length > 0 ?
      (Date.now() - Math.min(...records.map(r => r.timestamp))) / (1000 * 60 * 60 * 24) : 1;

    return {
      hourlyAverage: hourlyCount.map(count => Math.round(count / days)),
      dailyAverage: dailyCount.map(count => Math.round(count / (days / 7))),
      monthlyTotal: monthlyCount,
    };
  }

  // 오류 분석
  private getErrorAnalysis(records: SearchRecord[]): TrendData['errorAnalysis'] {
    const invalidRecords = records.filter(r => !r.isValid);
    const misspellings = new Map<string, { suggestion: string; count: number }>();
    const reasons: Record<string, number> = {};

    invalidRecords.forEach(record => {
      if (record.errorType) {
        reasons[record.errorType] = (reasons[record.errorType] || 0) + 1;
      }
    });

    return {
      commonMisspellings: Array.from(misspellings.values())
        .map(item => ({ input: '', ...item }))  // input 필드 추가
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      invalidationReasons: reasons,
    };
  }

  // IP 정보 가져오기 (실제로는 외부 서비스 사용)
  private async getGeoInfo(ip?: string): Promise<{ country: string; organization: string } | null> {
    if (!ip) return null;

    // 간단한 패턴 매칭 (실제로는 GeoIP 서비스 사용)
    // 한국 대학 예시
    if (ip.startsWith('147.46')) return { country: 'KR', organization: '서울대학교' };
    if (ip.startsWith('143.248')) return { country: 'KR', organization: 'KAIST' };
    if (ip.startsWith('147.47')) return { country: 'KR', organization: '연세대학교' };

    // 기본값
    if (ip.startsWith('1.') || ip.startsWith('39.')) return { country: 'KR', organization: 'Unknown' };
    if (ip.startsWith('8.')) return { country: 'US', organization: 'Unknown' };

    return { country: 'Unknown', organization: 'Unknown' };
  }

  // 조직 유형 판별
  private detectOrgType(org: string): string {
    const lowerOrg = org.toLowerCase();
    if (lowerOrg.includes('university') || lowerOrg.includes('대학')) return '대학';
    if (lowerOrg.includes('institute') || lowerOrg.includes('연구')) return '연구소';
    if (lowerOrg.includes('hospital') || lowerOrg.includes('병원')) return '의료기관';
    if (lowerOrg.includes('company') || lowerOrg.includes('corp')) return '기업';
    return '기타';
  }

  // 기간 변환
  private getPeriodMs(period: string): number {
    const day = 24 * 60 * 60 * 1000;
    switch (period) {
      case 'day': return day;
      case 'week': return 7 * day;
      case 'month': return 30 * day;
      case 'quarter': return 90 * day;
      case 'year': return 365 * day;
      default: return day;
    }
  }

  // 이전 기간 데이터 (트렌드 비교용)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private getPreviousPeriodCounts(_currentPeriodStart: number): Map<string, number> {
    // 실제로는 이전 기간 데이터와 비교
    return new Map();
  }

  // 오래된 기록 정리
  private cleanupOldRecords() {
    const cutoff = Date.now() - (this.RETENTION_DAYS * 24 * 60 * 60 * 1000);
    this.searchHistory = this.searchHistory.filter(record => record.timestamp > cutoff);
  }

  // 통계 내보내기 (CSV, JSON)
  exportStatistics(format: 'csv' | 'json', period: 'day' | 'week' | 'month' | 'quarter' | 'year'): string {
    const trends = this.analyzeTrends(period);

    if (format === 'json') {
      return JSON.stringify(trends, null, 2);
    }

    // CSV 포맷
    let csv = 'Category,Name,Count\n';
    trends.topSearches.forEach(item => {
      csv += `Top Search,"${item.name}",${item.count}\n`;
    });

    return csv;
  }
}

// 싱글톤 인스턴스
export const analyticsCollector = new AnalyticsCollector();