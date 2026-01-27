import { type NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import type { LiteratureItemWithAnalysis, LiteratureAnalysisResult } from '@/app/types/first-record';

interface ExportRequest {
  scientificName: string;
  results: Array<LiteratureItemWithAnalysis & { analysis?: LiteratureAnalysisResult }>;
}

export async function POST(request: NextRequest) {
  try {
    const { scientificName, results }: ExportRequest = await request.json();

    if (!results || results.length === 0) {
      return NextResponse.json({ error: 'No results to export' }, { status: 400 });
    }

    // 워크북 생성
    const wb = XLSX.utils.book_new();

    // Sheet 1: 검색 결과 요약
    const summaryHeaders = [
      '제목',
      '연도',
      '출처',
      '후보 여부',
      '신뢰도',
      '한국 키워드',
      '최초기록 키워드',
      '채집지',
      'AI 분석 이유',
      'URL',
    ];

    const summaryData = results.map((item) => [
      item.title,
      item.year || '',
      item.source?.toUpperCase() || '',
      item.analysis?.isCandidate === true ? '✓ 후보' : item.analysis?.isCandidate === false ? '✗' : '미분석',
      item.analysis ? `${(item.analysis.confidence * 100).toFixed(0)}%` : '',
      item.analysis?.hasKoreaKeyword ? '✓' : '',
      item.analysis?.hasFirstRecordKeyword ? '✓' : '',
      item.analysis?.detectedLocality || item.locality || '',
      item.analysis?.reasoning || '',
      item.url || '',
    ]);

    const summarySheet = XLSX.utils.aoa_to_sheet([summaryHeaders, ...summaryData]);

    // 열 너비 설정
    summarySheet['!cols'] = [
      { wch: 60 },  // 제목
      { wch: 8 },   // 연도
      { wch: 10 },  // 출처
      { wch: 10 },  // 후보 여부
      { wch: 8 },   // 신뢰도
      { wch: 12 },  // 한국 키워드
      { wch: 15 },  // 최초기록 키워드
      { wch: 30 },  // 채집지
      { wch: 50 },  // AI 분석 이유
      { wch: 40 },  // URL
    ];

    XLSX.utils.book_append_sheet(wb, summarySheet, '검색 결과');

    // Sheet 2: 후보 문헌 상세
    const candidates = results.filter((item) => item.analysis?.isCandidate === true);
    if (candidates.length > 0) {
      const candidateHeaders = [
        '제목',
        '연도',
        '출처',
        '저자',
        '초록/내용',
        '채집지',
        '채집일',
        '좌표',
        '신뢰도',
        '관련 인용문',
        'URL',
      ];

      const candidateData = candidates.map((item) => [
        item.title,
        item.year || '',
        item.source?.toUpperCase() || '',
        item.authors?.join('; ') || '',
        item.abstract || '',
        item.locality || item.analysis?.detectedLocality || '',
        item.eventDate || '',
        item.coordinates ? `${item.coordinates.lat}, ${item.coordinates.lng}` : '',
        item.analysis ? `${(item.analysis.confidence * 100).toFixed(0)}%` : '',
        item.analysis?.relevantQuotes?.join(' | ') || '',
        item.url || '',
      ]);

      const candidateSheet = XLSX.utils.aoa_to_sheet([candidateHeaders, ...candidateData]);

      candidateSheet['!cols'] = [
        { wch: 60 },  // 제목
        { wch: 8 },   // 연도
        { wch: 10 },  // 출처
        { wch: 30 },  // 저자
        { wch: 80 },  // 초록
        { wch: 30 },  // 채집지
        { wch: 12 },  // 채집일
        { wch: 20 },  // 좌표
        { wch: 8 },   // 신뢰도
        { wch: 50 },  // 관련 인용문
        { wch: 40 },  // URL
      ];

      XLSX.utils.book_append_sheet(wb, candidateSheet, '후보 문헌');
    }

    // Sheet 3: 표본 데이터 (GBIF/OBIS)
    const specimens = results.filter((item) => item.source === 'gbif' || item.source === 'obis');
    if (specimens.length > 0) {
      const specimenHeaders = [
        '제목',
        '출처',
        '채집지',
        '채집일',
        '위도',
        '경도',
        '기관 코드',
        '카탈로그 번호',
        '후보 여부',
        'URL',
      ];

      const specimenData = specimens.map((item) => [
        item.title,
        item.source?.toUpperCase() || '',
        item.locality || '',
        item.eventDate || '',
        item.coordinates?.lat || '',
        item.coordinates?.lng || '',
        item.institutionCode || '',
        item.catalogNumber || '',
        item.analysis?.isCandidate === true ? '✓ 후보' : '',
        item.url || '',
      ]);

      const specimenSheet = XLSX.utils.aoa_to_sheet([specimenHeaders, ...specimenData]);

      specimenSheet['!cols'] = [
        { wch: 50 },  // 제목
        { wch: 8 },   // 출처
        { wch: 40 },  // 채집지
        { wch: 12 },  // 채집일
        { wch: 12 },  // 위도
        { wch: 12 },  // 경도
        { wch: 15 },  // 기관 코드
        { wch: 20 },  // 카탈로그 번호
        { wch: 10 },  // 후보 여부
        { wch: 40 },  // URL
      ];

      XLSX.utils.book_append_sheet(wb, specimenSheet, '표본 데이터');
    }

    // XLSX 파일로 변환
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // 파일명 생성 (특수문자 제거)
    const safeFileName = scientificName.replace(/[^a-zA-Z0-9가-힣\s]/g, '').replace(/\s+/g, '_');
    const timestamp = new Date().toISOString().split('T')[0];

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${safeFileName}_first_record_${timestamp}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Error generating Excel:', error);
    return NextResponse.json(
      { error: 'Failed to generate Excel file' },
      { status: 500 }
    );
  }
}