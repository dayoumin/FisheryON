#!/usr/bin/env python3
"""
Docling을 활용한 법률 별표 PDF 파싱 스크립트

목적: 법령정보센터에서 다운로드한 별표 PDF를 파싱하여 Markdown과 JSON으로 변환
"""

from docling.document_converter import DocumentConverter
import json
import os
import sys

# PDF 파일 목록
PDF_FILES = [
    {
        'path': 'data/legal/야생생물보호법_별표1.pdf',
        'law': '야생생물보호법 시행규칙',
        'table': '별표1',
        'description': '멸종위기 야생생물 I급',
        'category': 'endangered_i'
    },
    {
        'path': 'data/legal/야생생물보호법_별표2.pdf',
        'law': '야생생물보호법 시행규칙',
        'table': '별표2',
        'description': '멸종위기 야생생물 II급',
        'category': 'endangered_ii'
    },
    {
        'path': 'data/legal/생물다양성보전법_별표1_농림축산.pdf',
        'law': '생물다양성보전법 시행규칙',
        'table': '별표1-농림축산식품부',
        'description': '국외반출승인대상 생물자원 (농림축산식품부 소관)',
        'category': 'export_restricted',
        'department': '농림축산식품부'
    },
    {
        'path': 'data/legal/생물다양성보전법_별표1_환경부.pdf',
        'law': '생물다양성보전법 시행규칙',
        'table': '별표1-환경부',
        'description': '국외반출승인대상 생물자원 (환경부 소관)',
        'category': 'export_restricted',
        'department': '환경부'
    },
    {
        'path': 'data/legal/생물다양성보전법_별표1_해양수산.pdf',
        'law': '생물다양성보전법 시행규칙',
        'table': '별표1-해양수산부',
        'description': '국외반출승인대상 생물자원 (해양수산부 소관)',
        'category': 'export_restricted',
        'department': '해양수산부'
    },
    {
        'path': 'data/legal/생물다양성보전법_별표1_산림청.pdf',
        'law': '생물다양성보전법 시행규칙',
        'table': '별표1-산림청',
        'description': '국외반출승인대상 생물자원 (산림청 소관)',
        'category': 'export_restricted',
        'department': '산림청'
    },
    {
        'path': 'data/legal/해양생태계보전법_별표1.pdf',
        'law': '해양생태계보전법 시행규칙',
        'table': '별표1',
        'description': '해양보호생물',
        'category': 'marine_protected'
    }
]

def parse_pdf(pdf_info):
    """PDF 파일을 파싱하여 Markdown과 JSON으로 변환"""
    print(f"\n{'='*60}")
    print(f"파싱 중: {pdf_info['description']}")
    print(f"파일: {pdf_info['path']}")
    print('='*60)

    if not os.path.exists(pdf_info['path']):
        print(f"  ⚠️  파일 없음: {pdf_info['path']}")
        print(f"  → 법령정보센터에서 다운로드 필요")
        return False

    try:
        # DocumentConverter 초기화
        converter = DocumentConverter()

        # PDF 변환
        print("  📄 PDF 변환 중...")
        result = converter.convert(pdf_info['path'])

        # Markdown 저장
        md_path = pdf_info['path'].replace('.pdf', '.md')
        with open(md_path, 'w', encoding='utf-8') as f:
            f.write(result.document.export_to_markdown())
        print(f"  ✅ Markdown 저장: {md_path}")

        # JSON 저장 (표 구조 포함)
        json_path = pdf_info['path'].replace('.pdf', '.json')
        with open(json_path, 'w', encoding='utf-8') as f:
            json.dump(
                result.document.export_to_dict(),
                f,
                ensure_ascii=False,
                indent=2
            )
        print(f"  ✅ JSON 저장: {json_path}")

        # 메타데이터 저장
        meta_path = pdf_info['path'].replace('.pdf', '-meta.json')
        metadata = {
            'law': pdf_info['law'],
            'table': pdf_info['table'],
            'description': pdf_info['description'],
            'source_file': pdf_info['path'],
            'markdown_file': md_path,
            'json_file': json_path,
            'parsed_at': None  # Will be set by JavaScript upload script
        }
        with open(meta_path, 'w', encoding='utf-8') as f:
            json.dump(metadata, f, ensure_ascii=False, indent=2)
        print(f"  ✅ 메타데이터 저장: {meta_path}")

        return True

    except Exception as e:
        print(f"  ❌ 파싱 실패: {str(e)}")
        return False

def main():
    """메인 실행 함수"""
    print("\n" + "="*60)
    print("법률 별표 PDF 파싱 시작")
    print("="*60)

    # Docling 설치 확인
    try:
        import docling
        print(f"\n✅ Docling 버전: {docling.__version__ if hasattr(docling, '__version__') else 'Unknown'}")
    except ImportError:
        print("\n❌ Docling이 설치되지 않았습니다.")
        print("   설치 명령: pip install docling")
        sys.exit(1)

    # 각 PDF 파일 파싱
    success_count = 0
    missing_count = 0
    error_count = 0

    for pdf_info in PDF_FILES:
        if not os.path.exists(pdf_info['path']):
            missing_count += 1
        else:
            result = parse_pdf(pdf_info)
            if result:
                success_count += 1
            else:
                error_count += 1

    # 결과 요약
    print("\n" + "="*60)
    print("파싱 결과 요약")
    print("="*60)
    print(f"✅ 성공: {success_count}개")
    print(f"⚠️  파일 없음: {missing_count}개")
    print(f"❌ 실패: {error_count}개")
    print(f"📊 총 파일: {len(PDF_FILES)}개")

    # 실패가 있으면 종료 코드 1 반환
    if missing_count > 0 or error_count > 0:
        print("\n❌ 일부 파일 처리 실패")
        sys.exit(1)

    if missing_count > 0:
        print("\n" + "="*60)
        print("다운로드 필요한 파일")
        print("="*60)
        for pdf_info in PDF_FILES:
            if not os.path.exists(pdf_info['path']):
                print(f"\n📥 {pdf_info['description']}")
                print(f"   법률: {pdf_info['law']}")
                print(f"   파일명: {os.path.basename(pdf_info['path'])}")
                print(f"   → 법령정보센터에서 다운로드 후 {pdf_info['path']}에 저장")

    if success_count > 0:
        print("\n" + "="*60)
        print("다음 단계")
        print("="*60)
        print("1. 생성된 Markdown 파일을 열어서 확인")
        print("2. 표 구조가 정확한지 검토")
        print("3. 학명/국명이 올바르게 파싱되었는지 확인")
        print("4. 오류가 있다면 수동으로 수정")
        print("5. 정제된 데이터를 Supabase에 업로드")
        print("   → node scripts/legal/upload_docling_results.js")

    print("\n" + "="*60)
    print("완료!")
    print("="*60 + "\n")

if __name__ == '__main__':
    main()
