@echo off
echo LPSN 데이터 Supabase 업로드
echo ==========================

REM Supabase 환경변수 설정 (여기에 실제 값을 입력하세요)
set SUPABASE_URL=https://ofspmylvvhbsgmeyrupv.supabase.co
set SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9mc3BteWx2dmhic2dtZXlydXB2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM1MDU0MTcsImV4cCI6MjA2OTA4MTQxN30.hFowa0R8Ir1-SG8xajafUNaQWUSjJKJZKWdH9HGi3cQ
echo.
echo 환경변수 확인:
echo SUPABASE_URL: %SUPABASE_URL%
echo SUPABASE_ANON_KEY: %SUPABASE_ANON_KEY:~0,20%...

echo.
echo 업로드를 시작하려면 아무 키나 누르세요...
pause > nul

node upload-to-supabase.js

pause