#!/usr/bin/env python3
"""
법령정보센터 PDF 자동 다운로드 스크립트 (Selenium 사용)

주의:
- 이 스크립트는 브라우저를 자동으로 제어합니다
- Chrome 브라우저와 ChromeDriver가 필요합니다
- 법령정보센터의 구조가 변경되면 작동하지 않을 수 있습니다

설치 필요:
pip install selenium webdriver-manager
"""

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options
from webdriver_manager.chrome import ChromeDriverManager
import time
import os

# 다운로드 설정
DOWNLOAD_DIR = os.path.abspath("data/legal")
os.makedirs(DOWNLOAD_DIR, exist_ok=True)

# 다운로드할 법령 목록
LAWS = [
    {
        'url': 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=131315',
        'name': '야생생물보호법 시행규칙',
        'tables': ['별표1', '별표2']
    },
    {
        'url': 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=011761',
        'name': '생물다양성보전법 시행규칙',
        'tables': ['별표1']  # 나중에 수동으로 분리 필요
    },
    {
        'url': 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=230859',
        'name': '해양생태계보전법 시행규칙',
        'tables': ['별표1']
    }
]

def setup_driver():
    """Chrome 드라이버 설정"""
    chrome_options = Options()

    # 다운로드 설정
    prefs = {
        "download.default_directory": DOWNLOAD_DIR,
        "download.prompt_for_download": False,
        "download.directory_upgrade": True,
        "plugins.always_open_pdf_externally": True  # PDF를 브라우저에서 열지 않고 다운로드
    }
    chrome_options.add_experimental_option("prefs", prefs)

    # 헤드리스 모드 (브라우저 창 안 보이게)
    # chrome_options.add_argument("--headless")  # 테스트 시에는 주석 처리 (화면 보면서)

    # ChromeDriver 자동 설치 및 실행
    service = Service(ChromeDriverManager().install())
    driver = webdriver.Chrome(service=service, options=chrome_options)

    return driver

def download_law_pdfs(driver, law_info):
    """특정 법령의 PDF 다운로드"""
    print(f"\n{'='*60}")
    print(f"📥 {law_info['name']} 다운로드 중...")
    print(f"URL: {law_info['url']}")
    print('='*60)

    try:
        # 법령 페이지 열기
        driver.get(law_info['url'])
        time.sleep(2)  # 페이지 로딩 대기

        # 별표/서식 탭 클릭
        # 주의: 실제 법령정보센터의 HTML 구조에 맞게 수정 필요
        try:
            # 방법 1: 텍스트로 찾기
            tab_button = WebDriverWait(driver, 10).until(
                EC.element_to_be_clickable((By.XPATH, "//a[contains(text(), '별표') or contains(text(), '서식')]"))
            )
            tab_button.click()
            time.sleep(2)

            print("  ✅ 별표/서식 탭 클릭 완료")
        except Exception as e:
            print(f"  ⚠️  별표 탭 찾기 실패: {e}")
            print("  💡 수동으로 별표 탭을 클릭해주세요 (10초 대기)")
            time.sleep(10)

        # 각 별표 PDF 다운로드
        for table_name in law_info['tables']:
            try:
                print(f"\n  📄 {table_name} 다운로드 중...")

                # PDF 다운로드 링크 찾기
                # 주의: 실제 HTML 구조에 맞게 XPath 수정 필요
                pdf_link = WebDriverWait(driver, 10).until(
                    EC.element_to_be_clickable((By.XPATH, f"//a[contains(text(), '{table_name}')]"))
                )
                pdf_link.click()

                # 다운로드 완료 대기 (5초)
                time.sleep(5)

                print(f"  ✅ {table_name} 다운로드 완료")

            except Exception as e:
                print(f"  ❌ {table_name} 다운로드 실패: {e}")

        return True

    except Exception as e:
        print(f"  ❌ 법령 다운로드 실패: {e}")
        return False

def main():
    """메인 실행 함수"""
    print("\n" + "="*60)
    print("법령정보센터 PDF 자동 다운로드")
    print("="*60)
    print(f"\n다운로드 경로: {DOWNLOAD_DIR}\n")

    # ⚠️ 중요: 이 스크립트는 법령정보센터의 실제 HTML 구조를 확인 후 수정 필요
    print("⚠️  주의사항:")
    print("1. 이 스크립트는 법령정보센터의 HTML 구조에 따라 수정이 필요합니다")
    print("2. Chrome 브라우저가 설치되어 있어야 합니다")
    print("3. 처음 실행 시 ChromeDriver가 자동으로 다운로드됩니다")
    print("4. 브라우저가 자동으로 열리고 닫힙니다\n")

    input("계속하려면 Enter를 누르세요...")

    driver = None
    try:
        # Chrome 드라이버 설정
        driver = setup_driver()

        # 각 법령 다운로드
        success_count = 0
        for law_info in LAWS:
            if download_law_pdfs(driver, law_info):
                success_count += 1

        # 결과 요약
        print("\n" + "="*60)
        print("다운로드 완료")
        print("="*60)
        print(f"성공: {success_count}/{len(LAWS)}")
        print(f"\n다운로드된 파일 위치: {DOWNLOAD_DIR}")
        print("\n다음 단계:")
        print("1. 다운로드된 파일 확인")
        print("2. 파일명 정리 (필요 시)")
        print("3. 생물다양성보전법 별표1을 4개 부처로 분리 (수동)")
        print("4. python scripts/legal/parse_pdf_with_docling.py 실행")

    except Exception as e:
        print(f"\n❌ 오류 발생: {e}")

    finally:
        if driver:
            # 브라우저 종료
            print("\n브라우저를 종료합니다...")
            time.sleep(2)
            driver.quit()

if __name__ == '__main__':
    main()
