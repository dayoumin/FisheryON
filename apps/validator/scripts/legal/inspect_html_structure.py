#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
법령정보센터 HTML 구조 확인 스크립트

목적: 별표 탭과 PDF 링크의 실제 HTML 구조 파악
"""

import sys
import io
# Windows 인코딩 문제 해결
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

from playwright.sync_api import sync_playwright
import time
from pathlib import Path

def inspect_html():
    """HTML 구조 출력"""

    print("\n" + "="*70)
    print("[HTML 구조 분석] 법령정보센터")
    print("="*70)

    with sync_playwright() as p:
        # 브라우저 실행 (화면 표시)
        browser = p.chromium.launch(headless=False, slow_mo=1000)
        page = browser.new_page()

        try:
            # 법령 페이지 접속
            url = "https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=131315"
            print(f"\n[접속] {url}")
            page.goto(url, wait_until='networkidle', timeout=30000)
            time.sleep(3)

            print(f"[완료] 페이지 로딩: {page.title()}")

            # === 1단계: 탭 메뉴 HTML 구조 분석 ===
            print("\n" + "="*70)
            print("[1단계] 탭 메뉴 구조 분석")
            print("="*70)

            # 탭 관련 키워드로 검색
            tab_keywords = ["별표", "서식", "탭", "tab"]

            for keyword in tab_keywords:
                print(f"\n[검색] '{keyword}' 키워드:")

                # 모든 요소 찾기
                elements = page.locator(f"text={keyword}").all()

                if elements:
                    print(f"   [발견] {len(elements)}개 요소")

                    for i, elem in enumerate(elements[:5], 1):  # 최대 5개만
                        try:
                            # HTML 태그 정보
                            tag = elem.evaluate("el => el.tagName")
                            text = elem.text_content()[:50]

                            # 속성 정보
                            attrs = elem.evaluate("""el => {
                                const attrs = {};
                                for (let attr of el.attributes) {
                                    attrs[attr.name] = attr.value;
                                }
                                return attrs;
                            }""")

                            print(f"\n   [{i}] <{tag.lower()}>")
                            print(f"       텍스트: {text}")
                            print(f"       속성: {attrs}")

                            # 부모 요소 정보
                            parent_tag = elem.evaluate("el => el.parentElement?.tagName")
                            parent_class = elem.evaluate("el => el.parentElement?.className")
                            print(f"       부모: <{parent_tag.lower() if parent_tag else 'none'}> class='{parent_class}'")

                        except Exception as e:
                            print(f"   [오류] 요소 분석 실패: {e}")
                else:
                    print(f"   [없음]")

            # === 2단계: 사용자가 수동으로 별표 탭 클릭 ===
            print("\n" + "="*70)
            print("[2단계] 수동으로 '별표' 탭 클릭하세요")
            print("="*70)
            print("[안내] 브라우저 창에서 '별표' 또는 '서식' 탭을 클릭하세요")
            print("[대기] 15초...")
            time.sleep(15)

            # === 3단계: PDF 링크 HTML 구조 분석 ===
            print("\n" + "="*70)
            print("[3단계] PDF 링크 구조 분석")
            print("="*70)

            # PDF 관련 키워드 검색
            pdf_keywords = ["별표1", "별표", "PDF", "pdf", "다운로드"]

            for keyword in pdf_keywords:
                print(f"\n[검색] '{keyword}' 키워드:")

                elements = page.locator(f"text={keyword}").all()

                if elements:
                    print(f"   [발견] {len(elements)}개 요소")

                    for i, elem in enumerate(elements[:5], 1):
                        try:
                            tag = elem.evaluate("el => el.tagName")
                            text = elem.text_content()[:50]

                            attrs = elem.evaluate("""el => {
                                const attrs = {};
                                for (let attr of el.attributes) {
                                    attrs[attr.name] = attr.value;
                                }
                                return attrs;
                            }""")

                            print(f"\n   [{i}] <{tag.lower()}>")
                            print(f"       텍스트: {text}")
                            print(f"       속성: {attrs}")

                            # href 특히 확인
                            if 'href' in attrs:
                                print(f"       [HREF] {attrs['href']}")

                            # onclick 확인
                            if 'onclick' in attrs:
                                print(f"       [ONCLICK] {attrs['onclick'][:100]}")

                        except Exception as e:
                            print(f"   [오류] 요소 분석 실패: {e}")
                else:
                    print(f"   [없음]")

            # === 4단계: <a> 태그 중 .pdf 포함 찾기 ===
            print("\n" + "="*70)
            print("[4단계] PDF 다운로드 링크 찾기 (<a> 태그 분석)")
            print("="*70)

            # 모든 <a> 태그 찾기
            all_links = page.locator("a").all()
            print(f"\n[통계] 전체 <a> 태그 개수: {len(all_links)}")

            # .pdf 또는 download가 포함된 링크 찾기
            pdf_links = []
            for link in all_links:
                try:
                    href = link.get_attribute("href") or ""
                    onclick = link.get_attribute("onclick") or ""
                    text = link.text_content()[:50]

                    # PDF 관련 링크인지 확인
                    if ('.pdf' in href.lower() or
                        'download' in href.lower() or
                        'download' in onclick.lower() or
                        '별표' in text):

                        pdf_links.append({
                            'text': text,
                            'href': href[:100],
                            'onclick': onclick[:100]
                        })
                except:
                    continue

            if pdf_links:
                print(f"\n[발견] PDF 관련 링크 {len(pdf_links)}개:")
                for i, link in enumerate(pdf_links[:10], 1):
                    print(f"\n   [{i}]")
                    print(f"       텍스트: {link['text']}")
                    print(f"       href: {link['href']}")
                    if link['onclick']:
                        print(f"       onclick: {link['onclick']}")
            else:
                print("\n[없음] PDF 관련 링크를 찾지 못했습니다")

            # === 5단계: 전체 페이지 HTML 저장 ===
            print("\n" + "="*70)
            print("[5단계] 전체 HTML 저장")
            print("="*70)

            html_content = page.content()
            output_file = Path("data/legal/page_html.html")
            output_file.parent.mkdir(parents=True, exist_ok=True)

            with open(output_file, 'w', encoding='utf-8') as f:
                f.write(html_content)

            print(f"[저장 완료] {output_file}")
            print(f"[파일 크기] {len(html_content) / 1024:.1f} KB")

            # === 결과 요약 ===
            print("\n" + "="*70)
            print("[완료] 분석 완료")
            print("="*70)
            print("\n다음 파일들을 확인하세요:")
            print(f"   1. {output_file} - 전체 HTML")
            print("\n위 출력 결과를 복사해서 보내주세요!")
            print("   정확한 선택자를 만들 수 있습니다")

        except Exception as e:
            print(f"\n[오류] {e}")
            import traceback
            traceback.print_exc()

        finally:
            print("\n[대기] 10초 후 브라우저 종료...")
            time.sleep(10)
            browser.close()

if __name__ == '__main__':
    inspect_html()
