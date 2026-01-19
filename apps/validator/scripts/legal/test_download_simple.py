#!/usr/bin/env python3
"""
법령 PDF 다운로드 간단 테스트 스크립트

목적: 1개 법령만 다운로드해서 Playwright 작동 확인
"""

from playwright.sync_api import sync_playwright
import time
from pathlib import Path

# 다운로드 경로
DOWNLOAD_DIR = Path("data/legal").absolute()
DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)

def test_download():
    """야생생물보호법 별표1 하나만 다운로드 테스트"""

    print("\n" + "="*70)
    print("🧪 법령 PDF 다운로드 테스트 (Playwright)")
    print("="*70)
    print(f"\n📁 다운로드 경로: {DOWNLOAD_DIR}")
    print("\n⚙️  테스트 대상:")
    print("   - 법령: 야생생물보호법 시행규칙")
    print("   - 파일: 별표1 (멸종위기 I급)")
    print("   - URL: https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=131315")
    print("\n💡 참고:")
    print("   - 브라우저 창이 열립니다 (화면 표시)")
    print("   - 자동으로 별표를 찾아 클릭합니다")
    print("   - 찾지 못하면 수동으로 클릭해주세요 (10초 대기)")
    print("="*70)

    input("\n📌 시작하려면 Enter를 누르세요...")

    with sync_playwright() as p:
        print("\n🌐 브라우저 시작 중...")

        # 브라우저 실행 (화면 표시)
        browser = p.chromium.launch(
            headless=False,  # 화면 표시
            downloads_path=str(DOWNLOAD_DIR),
            slow_mo=500  # 각 동작을 500ms씩 천천히 (관찰용)
        )

        # 새 페이지
        context = browser.new_context(
            accept_downloads=True,
            viewport={'width': 1280, 'height': 900}
        )
        page = context.new_page()

        try:
            # 1단계: 법령 페이지 접속
            print("\n📄 Step 1: 법령 페이지 접속 중...")
            url = "https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=131315"
            page.goto(url, wait_until='networkidle', timeout=30000)
            print(f"   ✅ 접속 완료: {page.title()}")

            # 스크린샷 저장
            screenshot_dir = DOWNLOAD_DIR / "screenshots"
            screenshot_dir.mkdir(exist_ok=True)
            page.screenshot(path=str(screenshot_dir / "step1_page_loaded.png"))
            print(f"   📸 스크린샷 저장: step1_page_loaded.png")

            time.sleep(2)

            # 2단계: 별표/서식 탭 찾기
            print("\n🔍 Step 2: 별표/서식 탭 찾는 중...")

            # 여러 선택자 시도
            tab_found = False
            selectors_to_try = [
                ("텍스트 '별표'", "text=별표"),
                ("텍스트 '서식'", "text=서식"),
                ("링크 '별표'", "a:has-text('별표')"),
                ("링크 '서식'", "a:has-text('서식')"),
                ("버튼 '별표'", "button:has-text('별표')"),
                (".tab 클래스", ".tab:has-text('별표')"),
                ("li 요소", "li:has-text('별표')"),
            ]

            for desc, selector in selectors_to_try:
                try:
                    print(f"   🔎 시도: {desc} ({selector})")
                    element = page.locator(selector).first

                    if element.is_visible(timeout=2000):
                        print(f"   ✅ 발견! 클릭 중...")
                        element.click()
                        tab_found = True
                        time.sleep(2)

                        # 스크린샷
                        page.screenshot(path=str(screenshot_dir / "step2_tab_clicked.png"))
                        print(f"   📸 스크린샷 저장: step2_tab_clicked.png")
                        break
                except Exception as e:
                    print(f"   ❌ 실패: {str(e)[:50]}...")
                    continue

            if not tab_found:
                print("\n   ⚠️  자동으로 별표 탭을 찾지 못했습니다!")
                print("   💡 브라우저 창에서 수동으로 '별표' 또는 '서식' 탭을 클릭해주세요")
                print("   ⏳ 10초 대기합니다...")
                time.sleep(10)

                # 수동 클릭 후 스크린샷
                page.screenshot(path=str(screenshot_dir / "step2_manual_click.png"))
                print(f"   📸 스크린샷 저장: step2_manual_click.png")

            # 3단계: 별표1 PDF 다운로드
            print("\n📥 Step 3: 별표1 PDF 다운로드 시도...")

            pdf_found = False
            pdf_selectors = [
                ("텍스트 '별표1'", "text=별표1"),
                ("링크 '별표1'", "a:has-text('별표1')"),
                ("PDF 아이콘", "a[href*='.pdf']"),
                ("다운로드 링크", "a[href*='download']"),
            ]

            for desc, selector in pdf_selectors:
                try:
                    print(f"   🔎 시도: {desc} ({selector})")

                    # 다운로드 이벤트 대기
                    with page.expect_download(timeout=30000) as download_info:
                        element = page.locator(selector).first

                        if element.is_visible(timeout=2000):
                            print(f"   ✅ 발견! 클릭 중...")
                            element.click()

                            # 다운로드 완료 대기
                            download = download_info.value

                            # 파일 저장
                            save_path = DOWNLOAD_DIR / "야생생물보호법_별표1.pdf"
                            download.save_as(save_path)

                            print(f"   ✅ 다운로드 완료!")
                            print(f"   📁 저장 위치: {save_path}")

                            # 파일 정보
                            if save_path.exists():
                                size_mb = save_path.stat().st_size / (1024 * 1024)
                                print(f"   📊 파일 크기: {size_mb:.2f} MB")

                            pdf_found = True
                            break

                except Exception as e:
                    print(f"   ❌ 실패: {str(e)[:50]}...")
                    continue

            if not pdf_found:
                print("\n   ⚠️  자동으로 PDF를 다운로드하지 못했습니다!")
                print("   💡 브라우저 창에서 수동으로 '별표1'을 클릭해주세요")
                print("   ⏳ 20초 대기합니다...")
                time.sleep(20)

            # 최종 스크린샷
            page.screenshot(path=str(screenshot_dir / "step3_final.png"))
            print(f"\n   📸 최종 스크린샷 저장: step3_final.png")

            # 결과 확인
            print("\n" + "="*70)
            print("📊 테스트 결과")
            print("="*70)

            pdf_path = DOWNLOAD_DIR / "야생생물보호법_별표1.pdf"
            if pdf_path.exists():
                size_mb = pdf_path.stat().st_size / (1024 * 1024)
                print(f"✅ PDF 다운로드 성공!")
                print(f"   📁 파일: {pdf_path.name}")
                print(f"   📊 크기: {size_mb:.2f} MB")
                print(f"   📂 위치: {pdf_path}")

                # PDF 검증
                print(f"\n🔍 PDF 검증:")
                try:
                    with open(pdf_path, 'rb') as f:
                        header = f.read(4)
                        is_pdf = (header == b'%PDF')
                        print(f"   {'✅' if is_pdf else '❌'} PDF 형식: {is_pdf}")

                    if size_mb > 0.01:  # 10KB 이상
                        print(f"   ✅ 파일 크기: 정상 ({size_mb:.2f} MB)")
                    else:
                        print(f"   ⚠️  파일 크기: 너무 작음 ({size_mb:.2f} MB)")

                except Exception as e:
                    print(f"   ❌ 검증 실패: {e}")

                print("\n🎉 테스트 성공!")
                print("\n📋 다음 단계:")
                print("   1. PDF 파일 열어서 내용 확인")
                print("   2. 표 구조가 있는지 확인")
                print("   3. 문제 없으면 전체 법령 다운로드 진행")

            else:
                print("❌ PDF 다운로드 실패")
                print(f"\n📁 다운로드 폴더 확인:")
                print(f"   {DOWNLOAD_DIR}")

                # 다운로드 폴더의 모든 파일 출력
                files = list(DOWNLOAD_DIR.glob("*"))
                if files:
                    print(f"\n   발견된 파일:")
                    for f in files:
                        if f.is_file():
                            size_mb = f.stat().st_size / (1024 * 1024)
                            print(f"   - {f.name} ({size_mb:.2f} MB)")
                else:
                    print(f"   (파일 없음)")

                print("\n📸 스크린샷 확인:")
                print(f"   {screenshot_dir}")
                print("   → 어디서 실패했는지 스크린샷으로 확인하세요")

            print("\n" + "="*70)

        except Exception as e:
            print(f"\n❌ 오류 발생: {e}")
            import traceback
            traceback.print_exc()

        finally:
            # 브라우저 종료 전 대기
            print("\n⏳ 10초 후 브라우저를 종료합니다...")
            print("   (확인하고 싶으면 브라우저를 계속 보세요)")
            time.sleep(10)

            browser.close()
            print("✅ 브라우저 종료 완료")

if __name__ == '__main__':
    print("\n" + "="*70)
    print("법령 PDF 다운로드 테스트 스크립트")
    print("="*70)
    print("\n📦 필요한 패키지:")
    print("   pip install playwright")
    print("   playwright install chromium")
    print("\n⚠️  주의:")
    print("   - 처음 실행 시 chromium 브라우저가 자동으로 설치됩니다")
    print("   - 인터넷 연결이 필요합니다")
    print("   - 브라우저 창이 열리므로 확인할 수 있습니다")
    print("="*70)

    test_download()
