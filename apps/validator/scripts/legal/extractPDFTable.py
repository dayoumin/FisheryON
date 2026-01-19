"""
PDF에서 테이블 추출 (Docling 사용)

사용법:
    python scripts/legal/extractPDFTable.py <pdf_file_path>

예시:
    python scripts/legal/extractPDFTable.py data/legal/pdf/bylpyo1.pdf
"""

import sys
import os
from pathlib import Path

# UTF-8 출력 설정 (Windows 인코딩 문제 해결)
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')

from docling.document_converter import DocumentConverter
import pandas as pd

def extract_tables_from_pdf(pdf_path):
    """PDF 파일에서 모든 테이블 추출"""

    print("=" * 60)
    print("PDF 테이블 추출 시작")
    print("=" * 60)
    print(f"입력 파일: {pdf_path}\n")

    if not os.path.exists(pdf_path):
        print(f"❌ 파일을 찾을 수 없습니다: {pdf_path}")
        return

    try:
        # Docling DocumentConverter 생성
        print("1️⃣  Docling 초기화 중...")
        converter = DocumentConverter()

        # PDF 변환
        print("2️⃣  PDF 파싱 중...")
        result = converter.convert(pdf_path)

        print("✅ PDF 파싱 완료\n")

        # 문서 구조 분석
        print("3️⃣  문서 구조 분석...")
        doc = result.document

        print(f"   페이지 수: {len(doc.pages)}")

        # 테이블 추출 - Markdown과 텍스트로 변환
        print("\n4️⃣  전체 텍스트 및 Markdown 추출...")

        # 텍스트 추출
        full_text = doc.export_to_text()
        md_content = doc.export_to_markdown()

        # 출력 디렉토리 생성
        output_dir = Path("data/legal/current")
        output_dir.mkdir(parents=True, exist_ok=True)

        # 텍스트 파일 저장
        pdf_name = Path(pdf_path).stem
        text_file = output_dir / f"{pdf_name}_text.txt"
        with open(text_file, 'w', encoding='utf-8') as f:
            f.write(full_text)

        print(f"✅ 텍스트 저장 완료: {text_file}")
        print(f"   파일 크기: {len(full_text)} 문자")

        # Markdown 파일 저장
        md_file = output_dir / f"{pdf_name}.md"
        with open(md_file, 'w', encoding='utf-8') as f:
            f.write(md_content)

        print(f"✅ Markdown 저장 완료: {md_file}")
        print(f"   파일 크기: {len(md_content)} 문자")

        # 테이블 찾기 (Markdown에서)
        print("\n5️⃣  테이블 분석...")
        tables = []

        # Markdown에서 테이블 추출
        if '|' in md_content:
            print("   Markdown 테이블 발견!")
            # 간단한 테이블 카운트
            table_count = md_content.count('|---')
            print(f"   약 {table_count}개의 테이블 발견")
            tables_found = True
        else:
            print("   Markdown 테이블 없음")
            tables_found = False

        print(f"\n✅ 파싱 완료")

    except Exception as e:
        print(f"\n❌ 에러 발생: {e}")
        import traceback
        traceback.print_exc()

    print("\n" + "=" * 60)
    print("추출 완료")
    print("=" * 60)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("사용법: python extractPDFTable.py <pdf_file_path>")
        print("예시: python scripts/legal/extractPDFTable.py data/legal/pdf/bylpyo1.pdf")
        sys.exit(1)

    pdf_path = sys.argv[1]
    extract_tables_from_pdf(pdf_path)
