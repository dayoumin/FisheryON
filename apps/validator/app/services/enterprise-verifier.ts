// 기관 네트워크용 안전한 검증 시스템
// Scientific Name Validator - Enterprise Verifier

import { ValidationResult } from '@/app/lib/types';
import { getEnterpriseNetworkAdapter } from '@/lib/enterprise-network';

// COL 분류 정보의 완성도를 점수로 계산하는 헬퍼 함수
function getClassificationScore(classification: Array<{ name: string; rank: string }>): number {
  if (!classification || !Array.isArray(classification)) return 0;
  
  // 주요 분류 계급의 존재 여부로 점수 계산
  const importantRanks = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus', 'species'];
  let score = classification.length; // 기본 점수는 분류 항목 수
  
  // 중요한 분류 계급이 있으면 추가 점수
  for (const rank of importantRanks) {
    if (classification.some(c => c.rank === rank)) {
      score += 10; // 중요한 계급마다 10점 추가
    }
  }
  
  return score;
}

// Next.js 환경을 위한 process 타입 선언
declare const process: {
  env: Record<string, string | undefined>;
};

interface EnterpriseValidationConfig {
  enableSslBypass: boolean;
  enableProxyDetection: boolean;
  maxRetries: number;
  timeoutMs: number;
}

class EnterpriseVerifier {
  private config: EnterpriseValidationConfig;
  private networkAdapter: unknown;

  constructor() {
    this.config = this.loadEnterpriseConfig();
    this.networkAdapter = getEnterpriseNetworkAdapter();
  }

  private loadEnterpriseConfig(): EnterpriseValidationConfig {
    const env = typeof window === 'undefined' ? process.env : {};
    
    return {
      enableSslBypass: env.SCIENTIFIC_NAME_VALIDATOR_SSL_BYPASS === 'true',
      enableProxyDetection: !!(env.HTTP_PROXY || env.HTTPS_PROXY),
      maxRetries: parseInt(env.MAX_NETWORK_RETRIES || '3'),
      timeoutMs: parseInt(env.NETWORK_TIMEOUT || '30000')
    };
  }

  /**
   * 기본적인 학명 형식 검사
   */
  private validateScientificName(name: string): { isValid: boolean; sanitized: string; error?: string } {
    if (!name || typeof name !== 'string') {
      return { isValid: false, sanitized: '', error: '학명이 제공되지 않았습니다.' };
    }

    const sanitized = name.trim();
    
    if (sanitized.length === 0) {
      return { isValid: false, sanitized: '', error: '빈 학명은 허용되지 않습니다.' };
    }

    if (sanitized.length > 200) {
      return { isValid: false, sanitized: '', error: '학명이 너무 깁니다.' };
    }

    // 기본적인 학명 형식 검사 (문자, 공백, 기본 구두점만 허용)
    const validNamePattern = /^[a-zA-Z][a-zA-Z\s.\-'()]*[a-zA-Z)]$/;
    if (!validNamePattern.test(sanitized)) {
      return { isValid: false, sanitized: '', error: '올바른 학명 형식이 아닙니다.' };
    }

    return { isValid: true, sanitized };
  }

  /**
   * 기관 네트워크 환경에서 안전한 WoRMS 검증
   */
  public async validateWormsEnterprise(scientificName: string): Promise<ValidationResult> {
    // 기본적인 입력 검사
    const validation = this.validateScientificName(scientificName);
    if (!validation.isValid) {
      return {
        original: scientificName,
        scientificName: scientificName,
        isValid: false,
        status: "입력 오류",
        worms: {
          valid: false,
          link: "",
          error: validation.error
        }
      } as ValidationResult;
    }

    const result: ValidationResult = {
      original: scientificName,
      scientificName: validation.sanitized,
      isValid: false,
      status: "미검증",
    };

    if (!this.networkAdapter) {
      result.isValid = false;
      result.status = "네트워크 오류";
      return result;
    }

    try {
      const timestamp = Date.now();
      const encodedName = encodeURIComponent(validation.sanitized);
      const url = `https://www.marinespecies.org/rest/AphiaRecordsByName/${encodedName}?like=false&marine_only=false&_t=${timestamp}`;

      console.log(`기관 네트워크 WoRMS 검증: ${validation.sanitized}`);
      
      interface NetworkAdapter {
        safeApiCall<T>(url: string, options: RequestInit): Promise<T>;
      }
      
      const wormsResult = await (this.networkAdapter as NetworkAdapter).safeApiCall(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      });

      if (wormsResult && Array.isArray(wormsResult) && wormsResult.length > 0) {
        const record = wormsResult[0];
        const isAccepted = record.status === "accepted";
        
        // 환경 정보 확인
        const isMarine = record.isMarine === 1;
        const isFreshwater = record.isFreshwater === 1;
        const isBrackish = record.isBrackish === 1;
        const isTerrestrial = record.isTerrestrial === 1;
        
        // 경고 메시지는 여기에서 처리
        let warningMessage = undefined;
        if (isFreshwater && !isMarine) {
          warningMessage = `💧 담수 생물입니다. WoRMS에서 검증된 정보입니다 (AphiaID: ${record.AphiaID}).`;
        } else if (isTerrestrial && !isMarine) {
          warningMessage = `🌱 육상 생물입니다. WoRMS에서 검증된 정보입니다 (AphiaID: ${record.AphiaID}).`;
        } else if (isBrackish && !isMarine) {
          warningMessage = `🌊 기수 생물입니다. WoRMS에서 검증된 정보입니다 (AphiaID: ${record.AphiaID}).`;
        }
        
        // WoRMS taxlist 방식으로 학명 검색하여 정확한 종 페이지로 연결
        const encodedScientificName = encodeURIComponent(record.scientificname);
        const linkUrl = `https://www.marinespecies.org/aphia.php?p=taxlist&tName=${encodedScientificName}`;
        
        result.worms = {
          valid: isAccepted,
          link: linkUrl,
          aphiaId: record.AphiaID?.toString(),
          warning: warningMessage,
        };
        
        if (isAccepted) {
          const classificationScore = getClassificationScore(record.classification);
          if (classificationScore < 0.7) {
            result.status = `주의`;
          }
          result.isValid = true;
          result.status = "유효";
          result.acceptedName = record.valid_name || record.scientificname;
          result.authority = record.authority;
          result.kingdom = record.kingdom;
          result.phylum = record.phylum;
          result.class = record.class;
          result.order = record.order;
          result.family = record.family;
          result.genus = record.genus;
          result.rank = record.rank;
          result.commonName = record.vernacular?.[0]?.vernacular || "";
        } else {
          result.status = `무효 (${record.status})`;
          if (record.valid_name && record.valid_name !== record.scientificname) {
            result.acceptedName = record.valid_name;
            result.status += ` - 유효명: ${record.valid_name}`;
          }
        }

        console.log(`WoRMS 검증 완료: ${validation.sanitized} → ${result.status}`);
      } else {
        result.worms = { valid: false, link: "" };
        console.log(`WoRMS 검증 결과 없음: ${validation.sanitized}`);
      }

    } catch (error) {
      console.error(`WoRMS 검증 오류 (${validation.sanitized}):`, error);
      result.worms = { 
        valid: false, 
        link: "",
        error: `기관 네트워크 연결 오류: ${error instanceof Error ? error.message : '알 수 없는 오류'}`
      };
    }

    return result;
  }

  /**
   * 기관 네트워크 환경 상태 확인
   */
  public async checkEnterpriseNetworkStatus(): Promise<{
    status: 'healthy' | 'degraded' | 'unavailable';
    details: {
      connectivity: boolean;
      proxyDetected: boolean;
      latency: number;
      lastCheck: string;
    };
    recommendations: string[];
  }> {
    const startTime = Date.now();
    let status: 'healthy' | 'degraded' | 'unavailable' = 'unavailable';
    const recommendations: string[] = [];

    try {
      interface ConnectivityAdapter {
        checkNetworkConnectivity(): Promise<{
          internetAccess: boolean;
          proxyDetected: boolean;
        }>;
      }
      
      const connectivity = await (this.networkAdapter as ConnectivityAdapter).checkNetworkConnectivity();
      const latency = Date.now() - startTime;

      if (connectivity.internetAccess) {
        status = latency < 5000 ? 'healthy' : 'degraded';
      }

      if (connectivity.proxyDetected) {
        recommendations.push('프록시 환경이 감지되었습니다.');
      }

      if (latency > 10000) {
        recommendations.push('네트워크 응답 시간이 느립니다.');
      }

      return {
        status,
        details: {
          connectivity: connectivity.internetAccess,
          proxyDetected: connectivity.proxyDetected,
          latency,
          lastCheck: new Date().toISOString()
        },
        recommendations
      };

    } catch (error) {
      recommendations.push(`네트워크 상태 확인 실패: ${error instanceof Error ? error.message : '알 수 없는 오류'}`);
      
      return {
        status: 'unavailable',
        details: {
          connectivity: false,
          proxyDetected: false,
          latency: Date.now() - startTime,
          lastCheck: new Date().toISOString()
        },
        recommendations
      };
    }
  }

  /**
   * 기관 네트워크 설정 정보 반환
   */
  public getEnterpriseConfig(): EnterpriseValidationConfig & {
    requiredDomains: string[];
    requiredPorts: number[];
  } {
    return {
      ...this.config,
      requiredDomains: [
        'www.marinespecies.org',
        'lpsn.dsmz.de',
        'httpbin.org'
      ],
      requiredPorts: [443, 80]
    };
  }
}

// 전역 인스턴스
let enterpriseVerifier: EnterpriseVerifier | null = null;

/**
 * 기관 네트워크 검증기 인스턴스 반환
 */
export function getEnterpriseVerifier(): EnterpriseVerifier {
  if (!enterpriseVerifier) {
    enterpriseVerifier = new EnterpriseVerifier();
  }
  return enterpriseVerifier;
}

/**
 * 기관 네트워크 환경에서 안전한 WoRMS 검증 (간편 함수)
 */
export async function validateWormsEnterprise(scientificName: string): Promise<ValidationResult> {
  const verifier = getEnterpriseVerifier();
  return verifier.validateWormsEnterprise(scientificName);
}

/**
 * 기관 네트워크 상태 확인 (간편 함수)
 */
export async function checkEnterpriseNetworkStatus(): Promise<{
  status: 'healthy' | 'degraded' | 'unavailable';
  details: {
    connectivity: boolean;
    proxyDetected: boolean;
    latency: number;
    lastCheck: string;
  };
  recommendations: string[];
}> {
  const verifier = getEnterpriseVerifier();
  return verifier.checkEnterpriseNetworkStatus();
}

export default EnterpriseVerifier; 