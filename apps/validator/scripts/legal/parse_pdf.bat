@echo off
REM Python 3.13으로 PDF 파싱 실행
REM 사용법: parse_pdf.bat <pdf_file_path>

if "%~1"=="" (
    echo 사용법: parse_pdf.bat ^<pdf_file_path^>
    echo 예시: parse_pdf.bat data/legal/pdf/bylpyo1_capture_inland.pdf
    exit /b 1
)

echo.
echo ============================================================
echo PDF 파싱 시작 (Python 3.13 + Docling)
echo ============================================================
echo 입력 파일: %~1
echo.

py -3.13 "%~dp0extractPDFTable.py" "%~1"

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ✅ 파싱 완료!
) else (
    echo.
    echo ❌ 파싱 실패 (에러 코드: %ERRORLEVEL%)
)

exit /b %ERRORLEVEL%
