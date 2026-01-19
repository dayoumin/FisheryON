import { createClient } from '@supabase/supabase-js';

// 서버 사이드에서만 사용 - 쓰기 권한이 있는 service_role 키 사용
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// 서비스 역할 클라이언트 (서버 사이드 전용)
export const supabaseAdmin = supabaseServiceKey ?
  createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }) : null;

// 공개 클라이언트 (읽기 전용)
export const supabasePublic = createClient(
  supabaseUrl,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);