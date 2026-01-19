#!/usr/bin/env python3
"""
법령정보센터 PDF 자동 다운로드 스크립트 (Playwright 사용)

Playwright 장점:
- Selenium보다 빠르고 안정적
- 브라우저 자동 설치
- 더 간단한 API
- 헤드리스 모드 지원

설치:
pip install playwright
playwright install chromium
"""

from playwright.sync_api import sync_playwright
import os
import time
from pathlib import Path

# 다운로드 경로
DOWNLOAD_DIR = Path("data/legal").absolute()
DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)

# 다운로드할 법령 목록
LAWS = [
    {
        'url': 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=131315',
        'name': '야생생물보호법 시행규칙',
        'attachments': [
            {'name': '별표1', 'filename': '야생생물보호법_별표1.pdf'},
            {'name': '별표2', 'filename': '야생생물보호법_별표2.pdf'}
        ]
    },
    {
        'url': 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=011761',
        'name': '생물다양성보전법 시행규칙',
        'attachments': [
            {'name': '별표1', 'filename': '생물다양성보전법_별표1_전체.pdf'}
        ]
    },
    {
        'url': 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=230859',
        'name': '해양생태계보전법 시행규칙',
        'attachments': [
            {'name': '별표1', 'filename': '해양생태계보전법_별표1.pdf'}
        ]
    }
]

def download_law_attachments(page, law_info):
    """특정 법령의 별표 PDF 다운로드"""
    print(f"\n{'='*70}")
    print(f"📥 {law_info['name']}")
    print(f"🔗 {law_info['url']}")
    print('='*70)

    try:
        # 페이지 이동
        print("  📄 페이지 로딩 중...")
        page.goto(law_info['url'], wait_until='networkidle', timeout=30000)
        time.sleep(2)

        # 별표/서식 탭 찾기 및 클릭
        print("  🔍 별표/서식 탭 찾는 중...")

        # 여러 가지 선택자 시도
        tab_selectors = [
            "text=별표",
            "text=서식",
            "a:has-text('별표')",
            "button:has-text('별표')",
            "[title*='별표']",
            ".tab:has-text('별표')"
        ]

        tab_clicked = False
        for selector in tab_selectors:
            try:
                tab_button = page.locator(selector).first
                if tab_button.is_visible(timeout=2000):
                    print(f"  ✅ 별표 탭 발견: {selector}")
                    tab_button.click()
                    time.sleep(2)
                    tab_clicked = True
                    break
            except:
                continue

        if not tab_clicked:
            print("  ⚠️  별표 탭을 자동으로 찾지 못했습니다.")
            print("  💡 수동 모드: 브라우저 창에서 '별표' 탭을 클릭해주세요 (10초 대기)")
            time.sleep(10)

        # 각 별표 다운로드
        for attachment in law_info['attachments']:
            try:
                print(f"\n  📎 {attachment['name']} 다운로드 시도...")

                # PDF 링크 찾기
                pdf_selectors = [
                    f"a:has-text('{attachment['name']}')",
                    f"button:has-text('{attachment['name']}')",
                    f"[title*='{attachment['name']}']",
                    f"text={attachment['name']}"
                ]

                link_found = False
                for selector in pdf_selectors:
                    try:
                        # 다운로드 이벤트 대기 설정
                        with page.expect_download(timeout=30000) as download_info:
                            link = page.locator(selector).first
                            if link.is_visible(timeout=2000):
                                print(f"    ✅ 링크 발견: {selector}")
                                link.click()
                                link_found = True

                                # 다운로드 완료 대기
                                download = download_info.value

                                # 파일 저장
                                save_path = DOWNLOAD_DIR / attachment['filename']
                                download.save_as(save_path)

                                print(f"    ✅ 저장 완료: {attachment['filename']}")
                                print(f"    📁 경로: {save_path}")
                                time.sleep(1)
                                break
                    except Exception as e:
                        continue

                if not link_found:
                    print(f"    ❌ {attachment['name']} 링크를 찾지 못했습니다")
                    print(f"    💡 수동으로 다운로드해주세요")

            except Exception as e:
                print(f"    ❌ 다운로드 실패: {e}")

        return True

    except Exception as e:
        print(f"  ❌ 법령 처리 실패: {e}")
        return False

def main():
    """메인 실행"""
    print("\n" + "="*70)
    print("🚀 법령정보센터 PDF 자동 다운로드 (Playwright)")
    print("="*70)
    print(f"\n📁 다운로드 경로: {DOWNLOAD_DIR}")
    print("\n⚙️  설정:")
    print("  - 브라우저: Chromium")
    print("  - 헤드리스: 비활성화 (화면 표시)")
    print("  - 타임아웃: 30초")
    print("\n💡 참고:")
    print("  - 자동으로 찾지 못하면 수동으로 클릭해주세요")
    print("  - 브라우저 창이 자동으로 열립니다")
    print("  - 다운로드 진행 상황을 확인할 수 있습니다\n")

    input("📌 시작하려면 Enter를 누르세요...")

    success_count = 0
    total_pdfs = sum(len(law['attachments']) for law in LAWS)
    downloaded_pdfs = 0

    with sync_playwright() as p:
        # 브라우저 실행
        print("\n🌐 브라우저 시작 중...")
        browser = p.chromium.launch(
            headless=False,  # 화면 표시 (디버깅용)
            downloads_path=str(DOWNLOAD_DIR)
        )

        # 새 페이지 생성
        context = browser.new_context(
            accept_downloads=True,
            viewport={'width': 1280, 'height': 720}
        )
        page = context.new_page()

        try:
            # 각 법령 처리
            for law_info in LAWS:
                if download_law_attachments(page, law_info):
                    success_count += 1
                    downloaded_pdfs += len(law_info['attachments'])

            # 결과 요약
            print("\n" + "="*70)
            print("📊 다운로드 결과")
            print("="*70)
            print(f"✅ 처리 완료: {success_count}/{len(LAWS)} 법령")
            print(f"📎 다운로드: {downloaded_pdfs}/{total_pdfs} PDF")
            print(f"📁 저장 위치: {DOWNLOAD_DIR}")

            # 다운로드된 파일 목록
            print("\n📄 다운로드된 파일:")
            pdf_files = sorted(DOWNLOAD_DIR.glob("*.pdf"))
            if pdf_files:
                for pdf_file in pdf_files:
                    size_mb = pdf_file.stat().st_size / (1024 * 1024)
                    print(f"  ✅ {pdf_file.name} ({size_mb:.2f} MB)")
            else:
                print("  ⚠️  다운로드된 파일이 없습니다")

            # 다음 단계 안내
            print("\n" + "="*70)
            print("📋 다음 단계")
            print("="*70)
            print("1. 다운로드된 파일 확인")
            print(f"   → {DOWNLOAD_DIR}")
            print("\n2. 생물다양성보전법 별표1을 4개 부처로 분리 (수동)")
            print("   → 온라인 도구: https://www.ilovepdf.com/split_pdf")
            print("   → 또는 Python 스크립트 실행")
            print("\n3. Docling 파싱 실행")
            print("   → python scripts/legal/parse_pdf_with_docling.py")
            print("\n4. 결과 확인")
            print("   → notepad data\\legal\\*.md")

        except Exception as e:
            print(f"\n❌ 오류 발생: {e}")

        finally:
            # 브라우저 종료 전 대기
            print("\n⏳ 5초 후 브라우저를 종료합니다...")
            time.sleep(5)
            browser.close()
            print("✅ 브라우저 종료 완료")

if __name__ == '__main__':
    main()
