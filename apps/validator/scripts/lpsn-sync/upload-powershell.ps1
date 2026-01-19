# LPSN 데이터 Supabase 업로드 스크립트

Write-Host "LPSN 데이터 Supabase 업로드" -ForegroundColor Green
Write-Host "==========================" -ForegroundColor Green

# Supabase 환경변수 설정
$env:SUPABASE_URL = "https://ofspmylvvhbsgmeyrupv.supabase.co"
$env:SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9mc3BteWx2dmhic2dtZXlydXB2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM1MDU0MTcsImV4cCI6MjA2OTA4MTQxN30.hFowa0R8Ir1-SG8xajafUNaQWUSjJKJZKWdH9HGi3cQ"

Write-Host "`n환경변수 확인:" -ForegroundColor Yellow
Write-Host "SUPABASE_URL: $($env:SUPABASE_URL)"
Write-Host "SUPABASE_ANON_KEY: $($env:SUPABASE_ANON_KEY.Substring(0, 20))..."

Write-Host "`n업로드를 시작합니다..." -ForegroundColor Cyan
node upload-to-supabase.js

Write-Host "`n완료되었습니다." -ForegroundColor Green
Read-Host "Press Enter to exit"