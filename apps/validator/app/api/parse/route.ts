export const dynamic = 'force-static';

/**
 * 파일 파싱 API
 * 
 * 중요: 이 파일은 CSV와 Excel 파일을 정확하게 파싱하기 위해 XLSX 라이브러리를 사용합니다.
 * 단순한 텍스트 분할(split)로는 따옴표로 묶인 필드나 복잡한 CSV 구조를 처리할 수 없습니다.
 * 
 * 주의사항:
 * 1. CSV 파일에서 쉼표(,)로 단순 분할하면 학명 내부의 쉼표가 문제가 됩니다
 *    예: "Escherichia coli (Migula, 1895)" → 잘못 분할됨
 * 2. 이 코드는 따옴표로 묶인 필드를 올바르게 처리합니다
 * 3. Excel 파일도 XLSX 라이브러리로 정확하게 파싱합니다
 * 
 * DO NOT SIMPLIFY THIS CODE - 복잡해 보여도 정확한 파싱을 위해 필요합니다.
 */
import { type NextRequest, NextResponse } from "next/server"
import * as XLSX from 'xlsx'


// Tauri 빌드 시 정적 내보내기 지원

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: "파일이 제공되지 않았습니다." }, { status: 400 })
    }

    // 파일 타입 검증
    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/csv'
    ]

    if (!allowedTypes.includes(file.type) && !file.name.match(/\.(csv|xlsx|xls)$/i)) {
      return NextResponse.json({ error: "지원하지 않는 파일 형식입니다. CSV, XLS, XLSX 파일만 업로드 가능합니다." }, { status: 400 })
    }

    // 파일 크기 검증 (10MB 제한)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "파일 크기는 10MB를 초과할 수 없습니다." }, { status: 400 })
    }

    const buffer = await file.arrayBuffer()
    let names: string[] = []

    try {
      if (file.name.toLowerCase().endsWith('.csv')) {
        // CSV 파일 처리
        const text = new TextDecoder('utf-8').decode(buffer)
        const lines = text.split(/\r?\n/)
        
        // 첫 번째 줄이 헤더인지 확인하고 학명 컬럼 찾기
        const firstLine = lines[0]?.trim()
        let startIndex = 0
        let scientificNameColumnIndex = 0 // 기본값: 첫 번째 컬럼
        
        if (firstLine) {
          const headers = firstLine.split(',').map(h => h.replace(/"/g, '').trim())
          
          // 학명 관련 컬럼 찾기
          const scientificNameColumn = headers.findIndex(header => {
            const headerLower = header.toLowerCase()
            return headerLower.includes('scientific') || 
                   header.includes('학명') || 
                   headerLower.includes('name') ||
                   headerLower === 'species'
          })
          
          if (scientificNameColumn !== -1) {
            scientificNameColumnIndex = scientificNameColumn
            startIndex = 1 // 헤더가 있으므로 두 번째 줄부터 시작
          }
        }

        names = lines
          .slice(startIndex)
          .map(line => {
            // CSV 파싱 개선: 따옴표로 묶인 필드 처리
            const parts = [];
            let current = '';
            let inQuotes = false;
            
            for (let i = 0; i < line.length; i++) {
              const char = line[i];
              
              if (char === '"') {
                inQuotes = !inQuotes;
              } else if (char === ',' && !inQuotes) {
                parts.push(current.trim());
                current = '';
              } else {
                current += char;
              }
            }
            parts.push(current.trim());
            
            if (parts.length > scientificNameColumnIndex) {
              return parts[scientificNameColumnIndex]?.replace(/"/g, '').trim()
            }
            return ''
          })
          .filter(name => {
            if (!name || name.length === 0) return false;
            // 한글이 포함된 학명 제외
            const hasKorean = /[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(name);
            if (hasKorean) return false;
            // 라틴 문자로만 구성된 학명만 허용
            const isValidLatin = /^[a-zA-Z][a-zA-Z\s.\-'()]*[a-zA-Z)]?$/.test(name);
            return isValidLatin;
          })
      } else {
        // Excel 파일 처리
        const workbook = XLSX.read(buffer, { type: 'buffer' })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as string[][]

        if (data.length === 0) {
          return NextResponse.json({ error: "빈 파일입니다." }, { status: 400 })
        }

        // 첫 번째 줄이 헤더인지 확인하고 학명 컬럼 찾기
        const firstRow = data[0]
        let startIndex = 0
        let scientificNameColumnIndex = 0 // 기본값: 첫 번째 컬럼
        
        if (firstRow && Array.isArray(firstRow)) {
          // 학명 관련 컬럼 찾기
          const scientificNameColumn = firstRow.findIndex((cell) => {
            if (typeof cell === 'string') {
              const cellLower = cell.toLowerCase()
              return cellLower.includes('scientific') || 
                     cell.includes('학명') || 
                     cellLower.includes('name') ||
                     cellLower === 'species'
            }
            return false
          })
          
          if (scientificNameColumn !== -1) {
            scientificNameColumnIndex = scientificNameColumn
            startIndex = 1 // 헤더가 있으므로 두 번째 줄부터 시작
          }
        }

        names = data
          .slice(startIndex)
          .map(row => {
            // 찾은 학명 컬럼 인덱스 사용
            if (Array.isArray(row) && row.length > scientificNameColumnIndex) {
              return String(row[scientificNameColumnIndex] || '').trim()
            }
            return ''
          })
          .filter(name => {
            if (!name || name.length === 0) return false;
            // 한글이 포함된 학명 제외
            const hasKorean = /[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(name);
            if (hasKorean) return false;
            // 라틴 문자로만 구성된 학명만 허용
            const isValidLatin = /^[a-zA-Z][a-zA-Z\s.\-'()]*[a-zA-Z)]?$/.test(name);
            return isValidLatin;
          })
      }

      if (names.length === 0) {
        return NextResponse.json({ error: "파일에서 유효한 학명을 찾을 수 없습니다." }, { status: 400 })
      }

      // 중복 제거
      const uniqueNames = Array.from(new Set(names))

      return NextResponse.json({ 
        names: uniqueNames,
        totalCount: uniqueNames.length 
      })

    } catch (parseError) {
      console.error("File parsing error:", parseError)
      
      // 더 구체적인 에러 메시지 제공
      let errorMessage = "파일 파싱 중 오류가 발생했습니다."
      
      if (parseError instanceof Error) {
        if (parseError.message.includes('Invalid UTF-8')) {
          errorMessage = "파일 인코딩 오류: UTF-8 형식으로 저장된 파일을 사용해주세요."
        } else if (parseError.message.includes('Unsupported file')) {
          errorMessage = "지원하지 않는 파일 형식입니다. CSV 또는 Excel 파일을 사용해주세요."
        } else if (parseError.message.includes('corrupted')) {
          errorMessage = "파일이 손상되었습니다. 파일을 다시 확인해주세요."
        }
        
        // 개발 환경에서는 실제 에러 메시지도 포함
        if (process.env.NODE_ENV === 'development') {
          errorMessage += ` (${parseError.message})`
        }
      }
      
      return NextResponse.json({ error: errorMessage }, { status: 400 })
    }

  } catch (error) {
    console.error("File upload error:", error)
    return NextResponse.json({ error: "파일 업로드 중 오류가 발생했습니다." }, { status: 500 })
  }
} 