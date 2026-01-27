import { ValidationResult } from "@/app/lib/types";
import { Validator } from "./types";
import {
  validateAndFormatDate,
  InputValidator
} from "./utils";
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Database 타입 정의
interface Database {
  public: {
    Tables: {
      lpsn_names: {
        Row: {
          id: number;
          scientific_name: string;
          accepted_name?: string;
          authority?: string;
          type_strain?: string;
          status?: string;
          lpsn_url?: string;
          record_no?: string;
          record_link?: string;
          reference?: string;
          synonyms?: Array<{ synonym_name: string; status: string; reference?: string; authority?: string }>;
          domain?: string;
          phylum?: string;
          class?: string;
          order?: string;
          family?: string;
          genus?: string;
          last_modified?: string;
          risk_group?: number;
          risk_notes?: string;
        };
      };
      lpsn_metadata: {
        Row: {
          id: number;
          key: string;
          value?: string;
          total_records?: number;
          processed_at?: string;
        };
      };
    };
  };
}

// Supabase 클라이언트 초기화
function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase 환경 변수가 설정되지 않았습니다');
  }
  
  return createClient<Database>(supabaseUrl, supabaseAnonKey);
}

export class LPSNValidatorSupabase implements Validator {
  private supabase: SupabaseClient<Database>;

  constructor() {
    this.supabase = getSupabaseClient();
  }

  async validate(
    scientificName: string
  ): Promise<Partial<ValidationResult>> {
    const validation = InputValidator.validateScientificName(scientificName);
    const result: ValidationResult = {
      original: scientificName,
      scientificName: validation.sanitized,
      isValid: false,
      status: '',
      acceptedName: '',
      lpsn: {
        valid: false,
        link: '',
        synonyms: []
      }
    };

    try {
      // 성능 개선: OR 쿼리 대신 순차 검색 (인덱스 최적화)
      // 1차: scientific_name으로 정확한 매칭 시도
      const result1 = await this.supabase
        .from('lpsn_names')
        .select('*')
        .eq('scientific_name', validation.sanitized)
        .limit(1) as { data: Database['public']['Tables']['lpsn_names']['Row'][] | null; error: Error | null };

      if (result1.error) {
        console.error('Supabase 조회 오류:', result1.error);
        result.status = 'Error';
        if (result.lpsn) {
          result.lpsn.error = 'LPSN 데이터베이스 조회 실패';
        }
        return result;
      }

      let data = result1.data;

      // 2차: scientific_name에서 찾지 못한 경우 accepted_name으로 검색
      if (!data || data.length === 0) {
        const acceptedResult = await this.supabase
          .from('lpsn_names')
          .select('*')
          .eq('accepted_name', validation.sanitized)
          .limit(1) as { data: Database['public']['Tables']['lpsn_names']['Row'][] | null; error: Error | null };

        if (acceptedResult.error) {
          console.error('Supabase accepted_name 조회 오류:', acceptedResult.error);
          result.status = 'Error';
          if (result.lpsn) {
            result.lpsn.error = 'LPSN 데이터베이스 조회 실패';
          }
          return result;
        }

        data = acceptedResult.data;
      }

      if (!data || data.length === 0) {
        result.status = 'Not Found';
        if (result.lpsn) {
          result.lpsn.valid = false;
          result.lpsn.link = `https://lpsn.dsmz.de/search?word=${encodeURIComponent(scientificName)}`;
        }
        return result;
      }

      const record = data[0];

      // 결과 처리
      const isValid = !!(record.status?.toLowerCase().includes('valid') ||
                     record.status?.toLowerCase().includes('correct'));

      result.isValid = isValid;
      result.status = isValid ? 'Accepted' : 'Unaccepted';
      result.acceptedName = record.accepted_name || record.scientific_name;
      
      // 명명자 정보
      if (record.authority) {
        result.authority = {
          name: record.authority,
          link: record.reference || ''
        };
      }

      // LPSN 특정 정보
      result.lpsn = {
        valid: isValid,
        link: record.lpsn_url || `https://lpsn.dsmz.de/search?word=${encodeURIComponent(scientificName)}`,
        nomenclaturalStatus: {
          status: record.status || ''
        },
        typeStrain: record.type_strain ? {
          strain: record.type_strain,
          link: ''
        } : undefined,
        synonyms: (record.synonyms || []).map(s => ({
          name: s.synonym_name,
          status: s.status,
          authority: s.authority,
          reference: s.reference
        })),
        method: 'supabase',
        // 추가 필드
        recordNo: record.record_no,
        recordLink: record.record_link
      };


      // 분류 정보
      if (record.domain) result.domain = record.domain;
      if (record.phylum) result.phylum = record.phylum;
      if (record.class) result.class = record.class;
      if (record.order) result.order = record.order;
      if (record.family) result.family = record.family;
      if (record.genus) result.genus = record.genus;

      // 변경일
      if (record.last_modified) {
        result.lastModified = validateAndFormatDate(record.last_modified);
      }

      return result;

    } catch (error) {
      console.error("LPSN Supabase 처리 중 오류:", error);
      result.status = '오류';
      result.lpsn = { 
        valid: false, 
        link: "",
        error: error instanceof Error ? error.message : "알 수 없는 오류"
      };
      return result;
    }
  }

  isSupported(): boolean {
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      return !!(supabaseUrl && supabaseAnonKey);
    } catch {
      return false;
    }
  }

  async getMetadata(): Promise<{ data_version?: string; total_records?: number } | null> {
    try {
      const { data, error } = await this.supabase
        .from('lpsn_metadata')
        .select('*')
        .eq('key', 'data_version')
        .single() as { data: Database['public']['Tables']['lpsn_metadata']['Row'] | null; error: Error | null };

      if (error || !data) {
        return null;
      }

      return {
        data_version: data.value,
        total_records: data.total_records
      };
    } catch {
      return null;
    }
  }
}