export const dynamic = 'force-static';

import { type NextRequest, NextResponse } from "next/server";
import { diagnoseEnterpriseNetwork } from "@/lib/enterprise-network";
import { checkEnterpriseNetworkStatus } from "@/app/services/enterprise-verifier";
import { ENTERPRISE_NETWORK_CONFIG } from "@/app/constants";

// Next.js 환경을 위한 process 타입 선언
declare const process: {
  env: Record<string, string | undefined>;
};

// Tauri 빌드 시 정적 내보내기 지원

export async function GET() {
  try {
    // 기관 네트워크 진단 실행
    const diagnosis = await diagnoseEnterpriseNetwork();
    const networkStatus = await checkEnterpriseNetworkStatus();
    
    // 기본 환경 변수 상태 확인
    const envStatus = {
      sslBypass: !!process.env.SCIENTIFIC_NAME_VALIDATOR_SSL_BYPASS,
      proxySettings: !!(process.env.HTTP_PROXY || process.env.HTTPS_PROXY)
    };

    // 응답 데이터 구성
    const response = {
      timestamp: new Date().toISOString(),
      success: diagnosis.success,
      networkStatus: networkStatus.status,
      connectivity: diagnosis.connectivity,
      environmentVariables: envStatus,
      requiredDomains: ENTERPRISE_NETWORK_CONFIG.REQUIRED_DOMAINS,
      requiredPorts: ENTERPRISE_NETWORK_CONFIG.REQUIRED_PORTS,
      networkReport: diagnosis.report,
      recommendations: networkStatus.recommendations
    };

    return NextResponse.json(response, { 
      status: 200,
      headers: {
        'Cache-Control': 'no-cache',
        'Content-Type': 'application/json'
      }
    });

  } catch (error) {
    console.error("기관 네트워크 진단 중 오류:", error);
    
    return NextResponse.json(
      { 
        error: "기관 네트워크 진단 중 오류가 발생했습니다.",
        details: error instanceof Error ? error.message : '알 수 없는 오류',
        timestamp: new Date().toISOString()
      }, 
      { 
        status: 500,
        headers: {
          'Cache-Control': 'no-cache',
          'Content-Type': 'application/json'
        }
      }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { testType, targetUrl } = await request.json();
    
    // 기본적인 테스트 타입들
    switch (testType) {
      case 'connectivity':
        const connectivity = await diagnoseEnterpriseNetwork();
        return NextResponse.json({ 
          success: true, 
          result: connectivity.connectivity,
          timestamp: new Date().toISOString()
        });
        
      case 'endpoint':
        if (!targetUrl) {
          return NextResponse.json(
            { error: "대상 URL이 필요합니다." },
            { status: 400 }
          );
        }
        
        try {
          const { getEnterpriseNetworkAdapter } = await import("@/lib/enterprise-network");
          const adapter = getEnterpriseNetworkAdapter();
          const startTime = Date.now();
          
          await adapter.safeApiCall(targetUrl, { method: 'GET' });
          const responseTime = Date.now() - startTime;
          
          return NextResponse.json({
            success: true,
            url: targetUrl,
            responseTime,
            status: 'accessible',
            timestamp: new Date().toISOString()
          });
        } catch (error) {
          return NextResponse.json({
            success: false,
            url: targetUrl,
            error: error instanceof Error ? error.message : '알 수 없는 오류',
            status: 'inaccessible',
            timestamp: new Date().toISOString()
          });
        }
        
      default:
        return NextResponse.json(
          { error: "지원하지 않는 테스트 타입입니다." },
          { status: 400 }
        );
    }
    
  } catch (error) {
    console.error("기관 네트워크 테스트 중 오류:", error);
    
    return NextResponse.json(
      { 
        error: "기관 네트워크 테스트 중 오류가 발생했습니다.",
        details: error instanceof Error ? error.message : '알 수 없는 오류',
        timestamp: new Date().toISOString()
      }, 
      { status: 500 }
    );
  }
} 