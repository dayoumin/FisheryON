import { createClient } from '@supabase/supabase-js';
import axios from 'axios';
import * as cheerio from 'cheerio';
import * as iconv from 'iconv-lite';

// 법제처 Open API 기본 정보
const LAW_API_CONFIG = {
  baseURL: 'https://www.law.go.kr/DRF/lawService.do',
  target: 'prec', // 조항 조회
  encoding: 'EUC-KR', // 인코딩
};

// 주요 법률 ID 목록
const LAW_IDS = {
  ENDANGERED_SPECIES: '004987', // 야생생물 보호 및 관리에 관한 법률 시행규칙
  EXPORT_RESTRICTION: '005421', // 생물자원의 국외반출승인 등에 관한 규정
  MARINE_PROTECTED: '010651', // 해양생태계 보전 및 관리에 관한 법률 시행규칙
};

// 법적 상태 필드 매핑
const LEGAL_STATUS_MAPPING: Record<string, Record<string, string>> = {
  '야생생물보호법': {
    '별표1': 'endangered_species', // 제1급 멸종위기야생생물
    '별표2': 'endangered_species', // 제2급 멸종위기야생생물
  },
  '생물다양성보전법': {
    '별표1': 'export_restricted', // 국외반출승인대상생물자원
  },
  '해양생태계 보전 및 관리에 관한 법률': {
    '별표1': 'marine_protected', // 해양보호대상생물
  },
  '문화재보호법': {
    '천연기념물': 'natural_monument', // 천연기념물
  }
};

// 법적 생물 정보 타입
export interface LegalSpecies {
  scientificName: string;
  koreanName: string | null;
  fullText: string;
  source: string;
  law: string;
  statusField: string;
  grade?: string; // 멸종위기등급 (1급, 2급)
  category?: string; // 분류 (동물, 식물, 미생물)
  collectedAt: string;
}

// 법률 개정사항 타입
export interface LawUpdate {
  lawId: string;
  lawName: string;
  lastUpdate: Date;
  changes: string[];
}

export class LegalDataCollector {
  private readonly supabase;

  constructor() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Supabase 환경 변수가 설정되지 않았습니다.');
    }

    this.supabase = createClient(supabaseUrl, supabaseKey);
  }

  // 멸종위기야생생물 목록 수집
  async collectEndangeredSpecies(): Promise<LegalSpecies[]> {
    console.log('멸종위기야생생물 목록 수집 시작...');
    
    const lawId = LAW_IDS.ENDANGERED_SPECIES;
    const speciesList: LegalSpecies[] = [];
    
    try {
      // 별표 1 (제1급 멸종위기야생생물)
      const grade1Species = await this.parseLegalClause(lawId, '별표1', '야생생물보호법');
      speciesList.push(...grade1Species.map(s => ({ 
        ...s, 
        grade: '1급',
        statusField: 'endangered_species'
      })));
      
      // 별표 2 (제2급 멸종위기야생생물)
      const grade2Species = await this.parseLegalClause(lawId, '별표2', '야생생물보호법');
      speciesList.push(...grade2Species.map(s => ({ 
        ...s, 
        grade: '2급',
        statusField: 'endangered_species'
      })));
      
      console.log(`멸종위기야생생물 목록 수집 완료: ${speciesList.length}개 종`);
      return speciesList;
    } catch (error) {
      console.error('멸종위기야생생물 목록 수집 실패:', error);
      throw error;
    }
  }
  
  // 국외반출승인대상생물자원 목록 수집
  async collectExportRestrictedSpecies(): Promise<LegalSpecies[]> {
    console.log('국외반출승인대상생물자원 목록 수집 시작...');
    
    const lawId = LAW_IDS.EXPORT_RESTRICTION;
    
    try {
      const speciesList = await this.parseLegalClause(lawId, '별표1', '생물다양성보전법');
      const processedList = speciesList.map(s => ({ 
        ...s, 
        statusField: 'export_restricted'
      }));
      
      console.log(`국외반출승인대상생물자원 목록 수집 완료: ${processedList.length}개 종`);
      return processedList;
    } catch (error) {
      console.error('국외반출승인대상생물자원 목록 수집 실패:', error);
      throw error;
    }
  }
  
  // 해양보호대상생물 목록 수집
  async collectMarineProtectedSpecies(): Promise<LegalSpecies[]> {
    console.log('해양보호대상생물 목록 수집 시작...');
    
    const lawId = LAW_IDS.MARINE_PROTECTED;
    const speciesList: LegalSpecies[] = [];
    
    try {
      // 해양보호대상생물 (별표 1)
      const marineSpecies = await this.parseLegalClause(lawId, '별표1', '해양생태계 보전 및 관리에 관한 법률');
      speciesList.push(...marineSpecies.map(s => ({ 
        ...s, 
        statusField: 'marine_protected'
      })));
      
      console.log(`해양보호대상생물 목록 수집 완료: ${speciesList.length}개 종`);
      return speciesList;
    } catch (error) {
      console.error('해양보호대상생물 목록 수집 실패:', error);
      throw error;
    }
  }
  
  // 법률 조항 파싱
  private async parseLegalClause(lawId: string, clauseId: string, lawName: string): Promise<LegalSpecies[]> {
    try {
      const response = await axios.get(
        `${LAW_API_CONFIG.baseURL}?target=${LAW_API_CONFIG.target}&lawId=${lawId}&clauseId=${clauseId}`,
        {
          responseType: 'arraybuffer',
          headers: { 'Accept': 'application/xml, text/xml' },
          timeout: 30000 // 30초 타임아웃
        }
      );
      
      // EUC-KR → UTF-8 변환
      const xmlContent = iconv.decode(response.data, 'EUC-KR');
      const $ = cheerio.load(xmlContent, { xmlMode: true });
      
      const speciesList: LegalSpecies[] = [];
      
      $('prec').each((_index, element) => {
        const $prec = $(element);
        const text = $prec.text().trim();
        
        // 학명 추출 패턴 (이탤릭체 또는 괄호 안의 학명)
        const scientificNameMatch = text.match(/<i>([A-Z][a-z]+(?:\s+[a-z]+)*\s+[A-Z][a-z]+(?:\s+[a-z]+)*)<\/i>/) ||
                                 text.match(/\(([A-Z][a-z]+(?:\s+[a-z]+)*\s+[A-Z][a-z]+(?:\s+[a-z]+)*)\)/) ||
                                 text.match(/([A-Z][a-z]+(?:\s+[a-z]+)*\s+[A-Z][a-z]+(?:\s+[a-z]+)*)/);
        
        // 국명 추출 패턴
        const koreanNameMatch = text.match(/[가-힣]+(?:\s*[가-힣]+)*(?=\s*[(<]|$)/);
        
        if (scientificNameMatch) {
          const scientificName = scientificNameMatch[1] || scientificNameMatch[0];
          const koreanName = koreanNameMatch ? koreanNameMatch[0] : null;
          
          // 분류 추출 (동물, 식물, 미생물 등)
          let category = '미분류';
          if (text.includes('동물') || text.includes('포유류') || text.includes('조류') || 
              text.includes('어류') || text.includes('파충류') || text.includes('양서류') || 
              text.includes('곤충')) {
            category = '동물';
          } else if (text.includes('식물') || text.includes('수목') || text.includes('초본') || 
                     text.includes('목본') || text.includes('식생')) {
            category = '식물';
          } else if (text.includes('균류') || text.includes('박테리아') || text.includes('미생물')) {
            category = '미생물';
          }
          
          speciesList.push({
            scientificName,
            koreanName,
            fullText: text,
            source: `법제처 ${lawId} ${clauseId}`,
            law: lawName,
            statusField: LEGAL_STATUS_MAPPING[lawName]?.[clauseId] || 'unknown',
            category,
            collectedAt: new Date().toISOString()
          });
        }
      });
      
      return speciesList;
    } catch (error) {
      console.error(`법률 조항 파싱 실패 (${lawId} ${clauseId}):`, error);
      throw error;
    }
  }
  
  // 법률 개정사항 확인
  async checkLawUpdates(days: number = 30): Promise<LawUpdate[]> {
    console.log(`최근 ${days}일간 법률 개정사항 확인 시작...`);
    
    try {
      const updates: LawUpdate[] = [];
      const currentDate = new Date();
      const checkDate = new Date(currentDate.getTime() - (days * 24 * 60 * 60 * 1000));
      
      // 실제 구현에서는 법제처 API를 통해 최신 개정사항을 확인해야 함
      // 여기서는 시뮬레이션으로 구현
      for (const [lawId, lawName] of Object.entries({
        [LAW_IDS.ENDANGERED_SPECIES]: '야생생물보호법',
        [LAW_IDS.EXPORT_RESTRICTION]: '생물다양성보전법',
        [LAW_IDS.MARINE_PROTECTED]: '해양생태계 보전법'
      })) {
        // 시뮬레이션: 실제로는 법제처 API를 호출하여 최신 개정일을 확인
        updates.push({
          lawId,
          lawName,
          lastUpdate: checkDate,
          changes: [] // 실제로는 변경된 내용을 파싱
        });
      }
      
      console.log(`법률 개정사항 확인 완료: ${updates.length}개 법률`);
      return updates;
    } catch (error) {
      console.error('법률 개정사항 확인 실패:', error);
      throw error;
    }
  }
}