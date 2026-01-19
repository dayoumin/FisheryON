export const dynamic = 'force-static';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Tauri 빌드 시 정적 내보내기 지원

// Secure server-side Supabase client with service role key
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Initialize supabase client only when needed
function getSupabaseClient() {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Missing required Supabase environment variables');
  }
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

interface SearchLogEntry {
  scientific_name: string;
  database: 'worms' | 'col' | 'lpsn';
  is_valid: boolean;
  region?: string;
  country?: string;
}

// Rate limiting: max 100 log entries per request
const MAX_BATCH_SIZE = 100;
const RATE_LIMIT_PER_IP = 1000; // per hour

// Simple in-memory rate limiting (consider Redis for production)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

function getRealIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const real = request.headers.get('x-real-ip');
  
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  
  if (real) {
    return real.trim();
  }
  
  return 'unknown';
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const hourMs = 60 * 60 * 1000;
  
  const existing = rateLimitStore.get(ip);
  
  if (!existing || now > existing.resetTime) {
    rateLimitStore.set(ip, { count: 1, resetTime: now + hourMs });
    return true;
  }
  
  if (existing.count >= RATE_LIMIT_PER_IP) {
    return false;
  }
  
  existing.count++;
  return true;
}

// Clean up old rate limit entries
setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of Array.from(rateLimitStore.entries())) {
    if (now > data.resetTime) {
      rateLimitStore.delete(ip);
    }
  }
}, 60 * 60 * 1000); // Clean every hour

// POST /api/analytics - Log search analytics
export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const clientIP = getRealIP(request);
    if (!checkRateLimit(clientIP)) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Try again later.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    
    // Validate request body
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const { logs } = body;
    
    if (!Array.isArray(logs)) {
      return NextResponse.json(
        { error: 'logs must be an array' },
        { status: 400 }
      );
    }
    
    if (logs.length === 0) {
      return NextResponse.json({ success: true, message: 'No logs to process' });
    }
    
    if (logs.length > MAX_BATCH_SIZE) {
      return NextResponse.json(
        { error: `Batch size exceeded. Maximum ${MAX_BATCH_SIZE} entries allowed.` },
        { status: 400 }
      );
    }

    // Validate and sanitize each log entry
    const validatedLogs: SearchLogEntry[] = [];
    
    for (const log of logs) {
      if (!log || typeof log !== 'object') {
        continue;
      }
      
      const { scientific_name, database, is_valid, region, country } = log;
      
      // Required fields validation
      if (!scientific_name || typeof scientific_name !== 'string') {
        continue;
      }
      
      if (!database || !['worms', 'col', 'lpsn'].includes(database)) {
        continue;
      }
      
      if (typeof is_valid !== 'boolean') {
        continue;
      }
      
      // Sanitize and validate optional fields
      const sanitizedLog: SearchLogEntry = {
        scientific_name: scientific_name.trim().slice(0, 200), // Limit length
        database: database as 'worms' | 'col' | 'lpsn',
        is_valid
      };
      
      if (region && typeof region === 'string') {
        sanitizedLog.region = region.trim().slice(0, 100);
      }
      
      if (country && typeof country === 'string') {
        sanitizedLog.country = country.trim().slice(0, 100);
      }
      
      validatedLogs.push(sanitizedLog);
    }
    
    if (validatedLogs.length === 0) {
      return NextResponse.json(
        { error: 'No valid log entries found' },
        { status: 400 }
      );
    }

    // Insert logs into Supabase
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('search_logs')
      .insert(validatedLogs);

    if (error) {
      console.error('Failed to insert search logs:', error);
      return NextResponse.json(
        { error: 'Failed to save analytics data' },
        { status: 500 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      message: `Successfully logged ${validatedLogs.length} entries` 
    });

  } catch (error) {
    console.error('Analytics API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// GET /api/analytics - Get analytics stats (public read access)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'daily';
    const days = parseInt(searchParams.get('days') || '30');
    
    if (days > 365) {
      return NextResponse.json(
        { error: 'Maximum 365 days allowed' },
        { status: 400 }
      );
    }

    let data;
    
    const supabase = getSupabaseClient();

    if (type === 'daily') {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      
      const { data: dailyData, error } = await supabase
        .from('daily_stats')
        .select('*')
        .gte('date', startDate.toISOString().split('T')[0])
        .order('date', { ascending: false })
        .limit(days);
      
      if (error) {
        console.error('Failed to fetch daily stats:', error);
        return NextResponse.json(
          { error: 'Failed to fetch statistics' },
          { status: 500 }
        );
      }
      
      data = dailyData;
    } else if (type === 'hourly') {
      const startDate = new Date();
      startDate.setHours(startDate.getHours() - (days * 24));
      
      const { data: hourlyData, error } = await supabase
        .from('hourly_stats')
        .select('*')
        .gte('hour', startDate.toISOString())
        .order('hour', { ascending: false })
        .limit(days * 24);
      
      if (error) {
        console.error('Failed to fetch hourly stats:', error);
        return NextResponse.json(
          { error: 'Failed to fetch statistics' },
          { status: 500 }
        );
      }
      
      data = hourlyData;
    } else {
      return NextResponse.json(
        { error: 'Invalid type parameter. Use "daily" or "hourly"' },
        { status: 400 }
      );
    }

    return NextResponse.json({ 
      success: true,
      type,
      data: data || []
    });

  } catch (error) {
    console.error('Analytics GET API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Method not allowed for other HTTP methods
export async function PUT() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}

export async function DELETE() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}