@echo off
echo LPSN 데이터 로컬 테스트
echo ====================

echo.
echo 1. 데이터 처리 중...
node process-data.js

echo.
echo 2. Supabase 업로드 (환경변수 필요)
echo SUPABASE_URL과 SUPABASE_ANON_KEY를 설정하세요
echo set SUPABASE_URL=your_supabase_url
echo set SUPABASE_ANON_KEY=your_supabase_anon_key
echo.
echo 환경변수 설정 후:
echo node upload-to-supabase.js