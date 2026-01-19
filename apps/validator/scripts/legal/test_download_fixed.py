#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
법령 PDF 다운로드 테스트 스크립트 (수정 버전)

발견한 사실:
- PDF 다운로드 링크: href="flDownload.do?gubun=&flSeq=..."
- 텍스트가 없고 아이콘만 있음
- 따라서 href 속성으로 직접 찾아야 함
"""

import sys
import io
# Windows 인코딩 문제 해결
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

from playwright.sync_api import sync_playwright
import time
from pathlib import Path

# 다운로드 경로
DOWNLOAD_DIR = Path("data/legal").absolute()
DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)

def test_download():
    """PDF 다운로드 테스트 (수정 버전)"""

    print("\n" + "="*70)
    print("[테스트] 법령 PDF 다운로드 (수정 버전)")
    print("="*70)
    print(f"\n[경로] {DOWNLOAD_DIR}")
    print("\n[대상]")
    print("   - 법령: 야생생물보호법 시행규칙")
    print("   - 파일: 별표1 (멸종위기 I급)")
    print("="*70)
    print("\n[자동 시작] 3초 후...")
    time.sleep(3)

    with sync_playwright() as p:
        print("\n[브라우저] 시작 중...")

        # 브라우저 실행
        browser = p.chromium.launch(
            headless=False,  # 화면 표시
            downloads_path=str(DOWNLOAD_DIR),
            slow_mo=500
        )

        context = browser.new_context(accept_downloads=True)
        page = context.new_page()

        try:
            # 1단계: 페이지 접속
            print("\n[1단계] 페이지 접속...")
            url = "https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=131315"
            page.goto(url, wait_until='networkidle', timeout=30000)
            print(f"   [완료] {page.title()}")
            time.sleep(2)

            # 2단계: 별표·서식 버튼 클릭
            print("\n[2단계] 별표·서식 버튼 클릭...")

            try:
                # ID로 정확히 찾기 (HTML에서 확인: id='bylView')
                byl_button = page.locator("#bylView")

                if byl_button.is_visible(timeout=5000):
                    print("   [발견] 별표·서식 버튼")
                    byl_button.click()
                    print("   [클릭] 완료")
                    time.sleep(3)  # 별표 목록 로딩 대기
                else:
                    print("   [실패] 버튼이 보이지 않음")
                    print("   [안내] 수동으로 '별표·서식' 버튼을 클릭하세요")
                    time.sleep(10)

            except Exception as e:
                print(f"   [오류] {e}")
                print("   [안내] 수동으로 '별표·서식' 버튼을 클릭하세요")
                time.sleep(10)

            # 3단계: 별표1 제목 클릭 (내용 펼치기)
            print("\n[3단계] 별표1 항목 펼치기...")

            try:
                # "[별표 1]" 텍스트가 있는 링크 클릭
                byulpyo1_title = page.locator("a:has-text('[별표 1]')").first

                if byulpyo1_title.is_visible(timeout=5000):
                    print("   [발견] [별표 1] 멸종위기 야생생물")
                    byulpyo1_title.click()
                    print("   [클릭] 완료")
                    time.sleep(2)  # PDF 링크 표시 대기
                else:
                    print("   [실패] 별표1을 찾지 못함")
                    print("   [안내] 수동으로 '[별표 1]'을 클릭하세요")
                    time.sleep(10)

            except Exception as e:
                print(f"   [오류] {e}")
                print("   [안내] 수동으로 '[별표 1]'을 클릭하세요")
                time.sleep(10)

            # 4단계: PDF 다운로드 링크 클릭
            print("\n[4단계] PDF 다운로드...")

            try:
                # flDownload.do가 포함된 링크 찾기 (첫 번째 것 = .pdf)
                # HTML 분석 결과: flSeq=108390369가 PDF 링크
                pdf_link = page.locator("a[href*='flDownload.do'][href*='flSeq=108390369']:not([href*='hwpx'])").first

                if pdf_link.is_visible(timeout=5000):
                    print("   [발견] PDF 다운로드 링크")

                    # 다운로드 시작
                    with page.expect_download(timeout=30000) as download_info:
                        pdf_link.click()
                        print("   [클릭] 다운로드 시작...")

                        # 다운로드 완료 대기
                        download = download_info.value

                        # 파일 저장
                        save_path = DOWNLOAD_DIR / "야생생물보호법_별표1.pdf"
                        download.save_as(save_path)

                        print(f"   [완료] 다운로드 성공!")
                        print(f"   [경로] {save_path}")

                        if save_path.exists():
                            size_mb = save_path.stat().st_size / (1024 * 1024)
                            print(f"   [크기] {size_mb:.2f} MB")

                else:
                    print("   [실패] PDF 링크가 보이지 않음")
                    print("   [안내] 수동으로 PDF 아이콘을 클릭하세요")
                    time.sleep(20)

            except Exception as e:
                print(f"   [오류] {e}")
                print("   [안내] 수동으로 PDF 아이콘을 클릭하세요")
                time.sleep(20)

            # 결과 확인
            print("\n" + "="*70)
            print("[결과]")
            print("="*70)

            pdf_path = DOWNLOAD_DIR / "야생생물보호법_별표1.pdf"
            if pdf_path.exists():
                size_mb = pdf_path.stat().st_size / (1024 * 1024)
                print("[성공] PDF 다운로드 완료!")
                print(f"   [파일] {pdf_path.name}")
                print(f"   [크기] {size_mb:.2f} MB")
                print(f"   [위치] {pdf_path}")

                # PDF 검증
                print(f"\n[검증]")
                try:
                    with open(pdf_path, 'rb') as f:
                        header = f.read(4)
                        is_pdf = (header == b'%PDF')
                        print(f"   [PDF 형식] {'OK' if is_pdf else 'FAIL'}")

                    if size_mb > 0.01:
                        print(f"   [파일 크기] OK ({size_mb:.2f} MB)")
                    else:
                        print(f"   [파일 크기] 너무 작음 ({size_mb:.2f} MB)")

                except Exception as e:
                    print(f"   [검증 실패] {e}")

                print("\n[다음 단계]")
                print("   1. PDF 파일 열어서 내용 확인")
                print("   2. 전체 법령 다운로드 스크립트 작성")

            else:
                print("[실패] PDF 다운로드 안 됨")
                print(f"\n[확인] 다운로드 폴더:")
                print(f"   {DOWNLOAD_DIR}")

                files = list(DOWNLOAD_DIR.glob("*"))
                if files:
                    print(f"\n   [파일 목록]")
                    for f in files:
                        if f.is_file():
                            size_mb = f.stat().st_size / (1024 * 1024)
                            print(f"   - {f.name} ({size_mb:.2f} MB)")
                else:
                    print(f"   (파일 없음)")

            print("\n" + "="*70)

        except Exception as e:
            print(f"\n[오류] {e}")
            import traceback
            traceback.print_exc()

        finally:
            print("\n[대기] 10초 후 브라우저 종료...")
            time.sleep(10)
            browser.close()
            print("[종료] 완료")

if __name__ == '__main__':
    test_download()
