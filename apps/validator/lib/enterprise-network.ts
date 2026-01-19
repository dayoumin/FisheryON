// 기관 네트워크 환경 대응 모듈
// Scientific Name Validator - Enterprise Network Adapter

// Next.js 환경을 위한 process 타입 선언
declare const process: {
  env: Record<string, string | undefined>;
  on?: (event: string, listener: () => void) => void;
};

interface ProxySettings {
  http?: string;
  https?: string;
  bypass?: string[];
}

interface EnterpriseNetworkConfig {
  sslBypass: boolean;
  customCaBundle?: string;
  proxySettings?: ProxySettings;
  userAgent: string;
  connectionTimeout: number;
  maxRetries: number;
  retryDelay: number;
}

class EnterpriseNetworkAdapter {
  private config: EnterpriseNetworkConfig;
  private proxyDetected: boolean = false;

  constructor() {
    this.config = this.loadConfiguration();
    this.detectProxySettings();
  }

  private loadConfiguration(): EnterpriseNetworkConfig {
    const env = typeof window === 'undefined' ? process.env : ({} as Record<string, string | undefined>);
    
    const sslBypass = env.SCIENTIFIC_NAME_VALIDATOR_SSL_BYPASS === 'true';
    const customCaBundle = env.NODE_EXTRA_CA_CERTS;
    
    return {
      sslBypass,
      customCaBundle,
      userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 ScientificNameValidator/1.0`,
      connectionTimeout: parseInt(env.NETWORK_TIMEOUT || '30000'),
      maxRetries: parseInt(env.MAX_NETWORK_RETRIES || '3'),
      retryDelay: parseInt(env.NETWORK_RETRY_DELAY || '2000'),
      proxySettings: undefined // detectProxySettings에서 설정
    };
  }

  private detectProxySettings(): void {
    if (typeof window === 'undefined') {
      const httpProxy = process.env.HTTP_PROXY || process.env.http_proxy;
      const httpsProxy = process.env.HTTPS_PROXY || process.env.https_proxy;
      const noProxy = process.env.NO_PROXY || process.env.no_proxy;

      if (httpProxy || httpsProxy) {
        this.proxyDetected = true;
        this.config.proxySettings = {
          http: httpProxy,
          https: httpsProxy,
          bypass: noProxy?.split(',').map((s: string) => s.trim()) || []
        };
        console.log('기관 프록시 감지됨');
      }
    }
  }

  /**
   * SSL 보안 설정
   */
  private configureSslSecurity(): void {
    // 1. 기관 CA Bundle 우선 사용
    if (this.config.customCaBundle) {
      console.log('기관 CA Bundle 사용');
      return;
    }
    
    // 2. SSL 우회 (필요시에만)
    if (this.config.sslBypass && typeof process !== 'undefined') {
      console.warn('⚠️ SSL 검증 우회 활성화 - 보안 위험 있음');
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    }
  }

  /**
   * 기관 네트워크 환경에 맞는 fetch 옵션 생성
   */
  public createSafeFetchOptions(originalOptions: RequestInit = {}): RequestInit {
    const headers = new Headers(originalOptions.headers);
    
    // 기관 친화적 User-Agent 설정
    headers.set('User-Agent', this.config.userAgent);
    headers.set('Accept', 'application/json, text/plain, */*');
    headers.set('Accept-Language', 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7');
    
    // 캐싱 방지
    headers.set('Cache-Control', 'no-cache');

    const fetchOptions: RequestInit = {
      ...originalOptions,
      headers,
      mode: 'cors',
      cache: 'no-store',
      credentials: 'omit',
    };

    // SSL 설정
    if (typeof window === 'undefined') {
      this.configureSslSecurity();
    }

    return fetchOptions;
  }

  /**
   * 기관 네트워크 안전한 API 호출
   */
  public async safeApiCall<T>(
    url: string,
    options: RequestInit = {},
    retryCount: number = 0
  ): Promise<T> {
    const safeOptions = this.createSafeFetchOptions(options);
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.connectionTimeout);

      console.log(`API 호출: ${url}`);

      const response = await fetch(url, {
        ...safeOptions,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`API 호출 실패: ${response.status} ${response.statusText}`);
      }

      const text = await response.text();
      if (!text || text.trim() === '') {
        throw new Error('빈 응답 수신');
      }

      console.log(`API 호출 성공: ${response.status}`);
      return JSON.parse(text);
    } catch (error) {
      if (retryCount < this.config.maxRetries) {
        const delay = this.config.retryDelay;
        console.warn(`API 호출 실패, ${delay}ms 후 재시도 (${retryCount + 1}/${this.config.maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.safeApiCall(url, options, retryCount + 1);
      }
      console.error(`API 호출 최종 실패: ${url}`, error);
      throw error;
    }
  }

  /**
   * 네트워크 연결성 테스트
   */
  public async checkNetworkConnectivity(): Promise<{
    internetAccess: boolean;
    proxyDetected: boolean;
    testResults: Array<{
      name: string;
      url: string;
      status: string;
      responseTime: number;
      error?: string;
    }>;
  }> {
    const testUrls = [
      { name: '연결성 테스트', url: 'https://httpbin.org/get' },
      { name: 'WoRMS API 테스트', url: 'https://www.marinespecies.org/rest/AphiaRecordsByName/test' }
    ];

    const testResults = [];
    let internetAccess = false;

    for (const testConfig of testUrls) {
      const startTime = Date.now();
      try {
        await this.safeApiCall(testConfig.url, { method: 'GET' });
        const responseTime = Date.now() - startTime;
        
        testResults.push({
          name: testConfig.name,
          url: testConfig.url,
          status: 'success',
          responseTime
        });
        
        internetAccess = true;
      } catch (error) {
        const responseTime = Date.now() - startTime;
        testResults.push({
          name: testConfig.name,
          url: testConfig.url,
          status: 'failed',
          responseTime,
          error: error instanceof Error ? error.message : '알 수 없는 오류'
        });
      }
    }

    return {
      internetAccess,
      proxyDetected: this.proxyDetected,
      testResults
    };
  }

  /**
   * 네트워크 관리자용 보고서 생성
   */
  public generateNetworkReport(): string {
    const timestamp = new Date().toISOString();
    
    return `
🏢 Scientific Name Validator 기관 네트워크 환경 보고서
생성 시간: ${timestamp}
============================================================

📊 네트워크 환경:
- 프록시 감지: ${this.proxyDetected ? '감지됨' : '감지되지 않음'}
- SSL 우회: ${this.config.sslBypass ? '⚠️ 활성화' : '✅ 비활성화'}
- 기관 CA Bundle: ${this.config.customCaBundle ? '설정됨' : '설정되지 않음'}

🌍 허용 필요 도메인:
- www.marinespecies.org (WoRMS API)
- lpsn.dsmz.de (LPSN API)
- httpbin.org (연결 테스트)

🔌 허용 필요 포트:
- 443 (HTTPS)
- 80 (HTTP)

📋 설정 가이드:
1. 위의 도메인들을 화이트리스트에 추가
2. 프록시 환경변수 설정 (HTTP_PROXY, HTTPS_PROXY)
3. 필요시 NODE_EXTRA_CA_CERTS로 기관 CA Bundle 설정
4. SSL 문제 발생시 SCIENTIFIC_NAME_VALIDATOR_SSL_BYPASS=true 설정

============================================================
`;
  }
}

// 전역 인스턴스
let enterpriseAdapter: EnterpriseNetworkAdapter | null = null;

/**
 * 기관 네트워크 어댑터 인스턴스 반환
 */
export function getEnterpriseNetworkAdapter(): EnterpriseNetworkAdapter {
  if (!enterpriseAdapter) {
    enterpriseAdapter = new EnterpriseNetworkAdapter();
  }
  return enterpriseAdapter;
}

/**
 * 기관 네트워크 환경에서 안전한 WoRMS API 호출
 */
export async function safeWormsApiCall(scientificName: string): Promise<unknown> {
  const adapter = getEnterpriseNetworkAdapter();
  const timestamp = Date.now();
  const url = `https://www.marinespecies.org/rest/AphiaRecordsByName/${encodeURIComponent(scientificName)}?like=false&marine_only=false&_t=${timestamp}`;
  
  return adapter.safeApiCall(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
    }
  });
}

/**
 * 기관 네트워크 환경 진단
 */
export async function diagnoseEnterpriseNetwork(): Promise<{
  success: boolean;
  report: string;
  connectivity: {
    internetAccess: boolean;
    proxyDetected: boolean;
    testResults: Array<{
      name: string;
      url: string;
      status: string;
      responseTime: number;
      error?: string;
    }>;
  };
}> {
  const adapter = getEnterpriseNetworkAdapter();
  
  try {
    const connectivity = await adapter.checkNetworkConnectivity();
    const report = adapter.generateNetworkReport();
    
    return {
      success: connectivity.internetAccess,
      report,
      connectivity
    };
  } catch (error) {
    return {
      success: false,
      report: `네트워크 진단 실패: ${error instanceof Error ? error.message : '알 수 없는 오류'}`,
      connectivity: {
        internetAccess: false,
        proxyDetected: false,
        testResults: []
      }
    };
  }
}

export default EnterpriseNetworkAdapter; 