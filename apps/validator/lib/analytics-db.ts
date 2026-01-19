// 데이터베이스 기반 통계 수집 시스템
import { supabaseAdmin, supabasePublic } from './supabase-admin';
import type { Database } from './types';
import type { ValidationResult } from '@/app/lib/types';

export interface SearchLog {
  id?: string;
  timestamp: string;
  scientific_name: string;
  database: string;
  is_valid: boolean;
  genus?: string;
  species?: string;
  family?: string;
  kingdom?: string;
  country?: string;
  organization?: string;
  search_type: 'manual' | 'file';
  error_type?: string;
  valid_name?: string;
}

export interface TrendData {
  topSearches: Array<{
    name: string;
    count: number;
    trend: 'up' | 'down' | 'stable';
  }>;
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
  geographicDistribution: {
    byCountry: Record<string, number>;
    byOrganization: Array<{ name: string; type: string; count: number }>;
  };
  temporalPatterns: {
    hourlyAverage: number[];
    dailyAverage: number[];
    monthlyTotal: number[];
  };
  errorAnalysis: {
    commonMisspellings: Array<{ input: string; suggestion: string; count: number }>;
    invalidationReasons: Record<string, number>;
  };
}

class AnalyticsDB {
  // 검색 로그 저장 (서버 사이드)
  async recordSearch(data: {
    scientificName: string;
    database: Database;
    isValid: boolean;
    result?: Partial<ValidationResult>;
    ip?: string;
    searchType: 'manual' | 'file';
  }): Promise<void> {
    // 서버 사이드에서만 실행
    if (typeof window !== 'undefined') {
      console.warn('recordSearch should only be called server-side');
      return;
    }

    // Service role key가 없으면 로컬 로깅만
    if (!supabaseAdmin) {
      console.log('[Analytics] No service key, skipping DB save:', data.scientificName);
      return;
    }

    try {
      const log: SearchLog = {
        timestamp: new Date().toISOString(),
        scientific_name: data.scientificName,
        database: data.database,
        is_valid: data.isValid,
        search_type: data.searchType,
      };

      // 분류학적 정보 추출
      if (data.result) {
        log.genus = data.result.genus;
        log.family = data.result.family;
        log.kingdom = data.result.kingdom;

        // 종명 추출
        const nameParts = data.scientificName.trim().split(' ');
        if (nameParts.length >= 2) {
          log.species = nameParts[1];
        }

        if (data.result.acceptedName) {
          log.valid_name = data.result.acceptedName;
        }
      }

      // IP 기반 지역 정보 (추후 구현)
      // const geoInfo = await this.getGeoInfo(data.ip);
      // log.country = geoInfo?.country;
      // log.organization = geoInfo?.organization;

      // DB에 저장
      const { error } = await supabaseAdmin
        .from('search_logs')
        .insert([log]);

      if (error) {
        console.error('[Analytics] Failed to save log:', error);
      }
    } catch (err) {
      console.error('[Analytics] Error recording search:', err);
    }
  }

  // 트렌드 분석 (클라이언트/서버 모두)
  async analyzeTrends(period: 'day' | 'week' | 'month' | 'quarter' | 'year'): Promise<TrendData> {
    const client = supabaseAdmin || supabasePublic;

    // 기간 계산
    const now = new Date();
    const startDate = new Date();
    switch (period) {
      case 'day':
        startDate.setDate(now.getDate() - 1);
        break;
      case 'week':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'quarter':
        startDate.setMonth(now.getMonth() - 3);
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
    }

    try {
      // 기간 내 모든 로그 가져오기
      const { data: logs, error } = await client
        .from('search_logs')
        .select('*')
        .gte('timestamp', startDate.toISOString())
        .order('timestamp', { ascending: false });

      if (error) {
        console.error('[Analytics] Failed to fetch logs:', error);
        return this.getEmptyTrendData();
      }

      if (!logs || logs.length === 0) {
        return this.getEmptyTrendData();
      }

      // 통계 계산
      return this.calculateTrends(logs as SearchLog[]);
    } catch (err) {
      console.error('[Analytics] Error analyzing trends:', err);
      return this.getEmptyTrendData();
    }
  }

  // 트렌드 계산 (메모리에서)
  private calculateTrends(logs: SearchLog[]): TrendData {
    // 인기 검색어
    const searchCounts = new Map<string, number>();
    logs.forEach(log => {
      searchCounts.set(log.scientific_name, (searchCounts.get(log.scientific_name) || 0) + 1);
    });

    const topSearches = Array.from(searchCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        trend: 'stable' as const // 추후 이전 기간과 비교하여 계산
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 100);

    // 분류학적 분포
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

    logs.forEach(log => {
      // Kingdom
      if (log.kingdom) {
        byKingdom[log.kingdom] = (byKingdom[log.kingdom] || 0) + 1;
      }

      // Family
      if (log.family) {
        familyCounts.set(log.family, (familyCounts.get(log.family) || 0) + 1);
      }

      // Genus
      if (log.genus) {
        genusCounts.set(log.genus, (genusCounts.get(log.genus) || 0) + 1);
      }

      // Species
      const fullName = log.scientific_name;
      if (!speciesData.has(fullName)) {
        speciesData.set(fullName, {
          genus: log.genus || '',
          count: 0,
          validCount: 0,
          invalidCount: 0,
          databases: {}
        });
      }

      const species = speciesData.get(fullName)!;
      species.count++;
      if (log.is_valid) {
        species.validCount++;
      } else {
        species.invalidCount++;
      }
      species.databases[log.database] = (species.databases[log.database] || 0) + 1;
    });

    // 시간 패턴
    const hourCounts = new Array(24).fill(0);
    const dayCounts = new Array(7).fill(0);
    const monthCounts = new Array(12).fill(0);

    logs.forEach(log => {
      const date = new Date(log.timestamp);
      hourCounts[date.getHours()]++;
      dayCounts[date.getDay()]++;
      monthCounts[date.getMonth()]++;
    });

    // 지역 분포 (임시 - 실제 구현 필요)
    const byCountry: Record<string, number> = { 'KR': logs.length };
    const byOrganization: Array<{ name: string; type: string; count: number }> = [];

    return {
      topSearches,
      taxonomicDistribution: {
        byKingdom,
        byFamily: Array.from(familyCounts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 50),
        byGenus: Array.from(genusCounts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 50),
        bySpecies: Array.from(speciesData.entries())
          .map(([name, data]) => ({ name, ...data }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 50)
      },
      geographicDistribution: {
        byCountry,
        byOrganization
      },
      temporalPatterns: {
        hourlyAverage: hourCounts.map(c => Math.round(c / 30)), // 30일 평균
        dailyAverage: dayCounts.map(c => Math.round(c / 4)), // 4주 평균
        monthlyTotal: monthCounts
      },
      errorAnalysis: {
        commonMisspellings: [],
        invalidationReasons: {}
      }
    };
  }

  // 빈 트렌드 데이터
  private getEmptyTrendData(): TrendData {
    return {
      topSearches: [],
      taxonomicDistribution: {
        byKingdom: {},
        byFamily: [],
        byGenus: [],
        bySpecies: []
      },
      geographicDistribution: {
        byCountry: {},
        byOrganization: []
      },
      temporalPatterns: {
        hourlyAverage: new Array(24).fill(0),
        dailyAverage: new Array(7).fill(0),
        monthlyTotal: new Array(12).fill(0)
      },
      errorAnalysis: {
        commonMisspellings: [],
        invalidationReasons: {}
      }
    };
  }
}

// 싱글톤 인스턴스
export const analyticsDB = new AnalyticsDB();