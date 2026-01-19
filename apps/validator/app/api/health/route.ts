export const dynamic = 'force-static';

import { NextResponse } from 'next/server';
import { WoRMSValidator } from '@/app/services/validators/wormsValidator';
import { COLValidator } from '@/app/services/validators/colValidator';
import { LPSNValidatorSupabase } from '@/app/services/validators/lpsnValidatorSupabase';

// Tauri 빌드 시 정적 내보내기 지원

export async function GET() {
  const results = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      worms: { status: 'unknown', message: '' },
      col: { status: 'unknown', message: '' },
      lpsn: { status: 'unknown', message: '' }
    }
  };

  // WoRMS 테스트
  try {
    const wormsValidator = new WoRMSValidator();
    const testResult = await wormsValidator.validate('Escherichia coli');
    
    if (testResult.worms?.valid) {
      results.services.worms = { status: 'healthy', message: 'API responding correctly' };
    } else if (testResult.worms?.error) {
      results.services.worms = { status: 'error', message: testResult.worms.error };
      results.status = 'degraded';
    } else {
      results.services.worms = { status: 'warning', message: 'No valid result returned' };
      results.status = 'degraded';
    }
  } catch (error) {
    results.services.worms = { 
      status: 'error', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
    results.status = 'degraded';
  }

  // COL 테스트
  try {
    const colValidator = new COLValidator();
    const testResult = await colValidator.validate('Escherichia coli');
    
    if (testResult.col?.valid) {
      results.services.col = { status: 'healthy', message: 'API responding correctly' };
    } else if (testResult.col?.error) {
      results.services.col = { status: 'error', message: testResult.col.error };
      results.status = 'degraded';
    } else {
      results.services.col = { status: 'warning', message: 'No valid result returned' };
      results.status = 'degraded';
    }
  } catch (error) {
    results.services.col = { 
      status: 'error', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
    results.status = 'degraded';
  }

  // LPSN 테스트 (Supabase 통해서만 작동)
  try {
    const lpsnValidator = new LPSNValidatorSupabase();
    const testResult = await lpsnValidator.validate('Escherichia coli');
    
    if (testResult.lpsn?.valid) {
      results.services.lpsn = { status: 'healthy', message: 'Supabase DB responding correctly' };
    } else if (testResult.lpsn?.error) {
      results.services.lpsn = { status: 'error', message: testResult.lpsn.error };
      results.status = 'degraded';
    } else {
      results.services.lpsn = { status: 'warning', message: 'No valid result returned' };
      results.status = 'degraded';
    }
  } catch (error) {
    results.services.lpsn = { 
      status: 'error', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
    results.status = 'degraded';
  }

  const httpStatus = results.status === 'ok' ? 200 : 503;
  return NextResponse.json(results, { status: httpStatus });
}