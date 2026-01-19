export const dynamic = 'force-static';

import { type NextRequest, NextResponse } from "next/server"
import { ValidationResult } from "@/app/lib/types"
import * as XLSX from 'xlsx';

// Tauri 빌드 시 정적 내보내기 지원

export async function POST(request: NextRequest) {
  try {
    const { results, selectedDatabase }: { results: ValidationResult[], selectedDatabase: string } = await request.json()

    // 선택된 데이터베이스에 따라 다른 헤더 생성
    let headers: string[] = [
      "학명",
      "유효성",
      "유효 학명",
      "일반명",
      "명명자",
      "계"
    ];

    if (selectedDatabase === 'worms') {
      headers = [...headers, "문", "강", "목", "과", "속", "서식지", "WoRMS 유효성", "WoRMS 링크", "WoRMS AphiaID", "이명", "원기재명", "업데이트 날짜"];
    } else if (selectedDatabase === 'col') {
      headers = [...headers, "문", "강", "목", "과", "속", "분류계급", "CoL 유효성", "CoL 링크", "CoL ID", "링크 출처", "업데이트 날짜"];
    } else if (selectedDatabase === 'lpsn') {
      headers = [...headers, "문", "강", "목", "과", "속", "LPSN 유효성", "LPSN 링크", "기준 균주", "명명 상태", "레코드 번호", "업데이트 날짜"];
    }

    // 선택된 데이터베이스에 따라 다른 데이터 생성
    const data = results.map((result) => {
      const baseData = [
        result.scientificName,
        result.isValid ? "유효" : "무효",
        result.acceptedName || "",
        result.commonName || "",
        result.authority?.name || "",
        result.kingdom || "",
      ];

      if (selectedDatabase === 'worms') {
        // 이명 정보 정리
        const synonymsText = result.worms?.synonyms?.map(s => s.name).join('; ') || "";
        const basionymText = result.worms?.basionym?.name || "";
        
        return [
          ...baseData,
          result.phylum || "",
          result.class || "",
          result.order || "",
          result.family || "",
          result.genus || "",
          "", // 서식지 (현재 미구현)
          result.worms?.valid ? "유효" : "무효",
          result.worms?.link || "",
          result.worms?.aphiaId || "",
          synonymsText,
          basionymText,
          result.lastModified || "",
        ];
      } else if (selectedDatabase === 'col') {
        return [
          ...baseData,
          result.phylum || "",
          result.class || "",
          result.order || "",
          result.family || "",
          result.genus || "",
          result.rank || "",
          result.col?.id ? "유효" : "무효",
          result.col?.url || "",
          result.col?.id || "",
          result.col?.linkSource || "",
          result.lastModified || "",
        ];
      } else if (selectedDatabase === 'lpsn') {
        return [
          ...baseData,
          result.phylum || "",
          result.class || "",
          result.order || "",
          result.family || "",
          result.genus || "",
          result.lpsn?.valid ? "유효" : "무효",
          result.lpsn?.link || "",
          result.lpsn?.typeStrain?.strain || "",
          result.lpsn?.nomenclaturalStatus?.status || "",
          result.lpsn?.lpsnId || "",
          result.lastModified || "",
        ];
      }
      
      return baseData;
    });

    // 워크북 생성
    const wb = XLSX.utils.book_new();
    // 워크시트 생성 (헤더 포함)
    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);

    // 열 너비 자동 조정
    const maxWidths = headers.map((h, i) => {
      const columnData = data.map(row => String(row[i] || ""));
      const maxLength = Math.max(
        h.length,
        ...columnData.map(str => str.length)
      );
      return Math.min(50, maxLength); // 최대 50자로 제한
    });

    ws['!cols'] = maxWidths.map(width => ({ width }));

    // 워크시트를 워크북에 추가
    XLSX.utils.book_append_sheet(wb, ws, "Validation Results");

    // XLSX 파일로 변환
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="validation_results.xlsx"'
      }
    });

  } catch (error) {
    console.error("Error generating Excel:", error);
    return NextResponse.json({ error: "Failed to generate Excel file" }, { status: 500 });
  }
}
