/**
 * Excel 파서 모듈
 *
 * calamine을 사용하여 Excel 파일(.xlsx)에서 학명 데이터를 읽어옵니다.
 *
 * 예상 Excel 구조:
 * | Row | Scientific Name  | Korean Name | Taxonomy Class |
 * |-----|------------------|-------------|----------------|
 * | 1   | Carex schmidtii  | 슈미트사초  | Magnoliopsida  |
 * | 2   | Zostera marina   | 거머리말    | Magnoliopsida  |
 */

use calamine::{Reader, Xlsx, open_workbook};
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::fs::File;

/// Excel 파일에서 읽어온 종 항목
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SpeciesItem {
    /// Excel 행 번호 (1-based, 헤더 제외)
    #[serde(rename = "rowId")]
    pub row_id: u32,

    /// 학명 (필수)
    #[serde(rename = "scientificName")]
    pub scientific_name: String,

    /// 국명 (선택)
    #[serde(rename = "koreanName", skip_serializing_if = "Option::is_none")]
    pub korean_name: Option<String>,

    /// 분류군 (선택, 예: "Magnoliopsida")
    #[serde(rename = "taxonomyClass", skip_serializing_if = "Option::is_none")]
    pub taxonomy_class: Option<String>,

    /// 현재 상태 (기본값: "pending")
    pub status: String,

    /// 시도 횟수 (기본값: 0)
    pub attempts: u32,

    /// 스케줄 예정 시간 (ISO 8601)
    #[serde(rename = "scheduledAt")]
    pub scheduled_at: String,
}

/// Excel 파일 정보
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExcelFileInfo {
    /// 파일 경로
    #[serde(rename = "filePath")]
    pub file_path: String,

    /// 파일 이름
    #[serde(rename = "fileName")]
    pub file_name: String,

    /// 파일 크기 (bytes)
    #[serde(rename = "fileSize")]
    pub file_size: u64,

    /// 시트 이름
    #[serde(rename = "sheetName")]
    pub sheet_name: String,

    /// 총 행 수 (헤더 제외)
    #[serde(rename = "totalRows")]
    pub total_rows: usize,

    /// 유효한 행 수 (빈 행 제외)
    #[serde(rename = "validRows")]
    pub valid_rows: usize,

    /// 업로드 시간 (ISO 8601)
    #[serde(rename = "uploadedAt")]
    pub uploaded_at: String,
}

/// Cell value를 String으로 변환하는 헬퍼 함수
fn cell_to_string(cell: &calamine::Data) -> String {
    match cell {
        calamine::Data::String(s) => s.trim().to_string(),
        calamine::Data::Float(f) => f.to_string(),
        calamine::Data::Int(i) => i.to_string(),
        calamine::Data::Bool(b) => b.to_string(),
        calamine::Data::DateTime(dt) => dt.to_string(),
        calamine::Data::Error(_) => String::new(),
        calamine::Data::Empty => String::new(),
        _ => String::new(),
    }
}

/// Excel 파일 파싱
///
/// # 인자
/// - `file_path`: Excel 파일 경로 (.xlsx)
///
/// # 반환
/// - `Ok(Vec<SpeciesItem>)`: 파싱된 종 항목 목록
/// - `Err(String)`: 에러 메시지
///
/// # 에러
/// - 파일을 찾을 수 없음
/// - Excel 형식이 잘못됨
/// - 시트를 읽을 수 없음
pub fn parse_excel_file(file_path: &str) -> Result<Vec<SpeciesItem>, String> {
    // 파일 존재 확인
    let path = Path::new(file_path);
    if !path.exists() {
        return Err(format!("File not found: {}", file_path));
    }

    // Excel 파일 열기
    let mut workbook: Xlsx<_> = open_workbook(file_path)
        .map_err(|e| format!("Failed to open Excel file: {}", e))?;

    // 첫 번째 시트 가져오기
    let sheet_names = workbook.sheet_names().to_vec();
    if sheet_names.is_empty() {
        return Err("No sheets found in Excel file".to_string());
    }

    let first_sheet_name = &sheet_names[0];
    let range = workbook
        .worksheet_range(first_sheet_name)
        .map_err(|e| format!("Failed to read sheet '{}': {}", first_sheet_name, e))?;

    let mut species_list = Vec::new();
    let now = chrono::Utc::now().to_rfc3339();

    // 헤더 스킵 (첫 번째 행)
    for (row_idx, row) in range.rows().enumerate().skip(1) {
        // 첫 번째 컬럼(학명)이 비어있으면 스킵
        if row.is_empty() || cell_to_string(&row[0]).is_empty() {
            continue;
        }

        let scientific_name = cell_to_string(&row[0]);

        // 학명이 비어있으면 스킵
        if scientific_name.is_empty() {
            continue;
        }

        // 국명 (두 번째 컬럼, 선택)
        let korean_name = if row.len() > 1 {
            let name = cell_to_string(&row[1]);
            if name.is_empty() {
                None
            } else {
                Some(name)
            }
        } else {
            None
        };

        // 분류군 (세 번째 컬럼, 선택)
        let taxonomy_class = if row.len() > 2 {
            let class = cell_to_string(&row[2]);
            if class.is_empty() {
                None
            } else {
                Some(class)
            }
        } else {
            None
        };

        species_list.push(SpeciesItem {
            row_id: (row_idx + 1) as u32, // Excel 행 번호 (헤더 제외, 1-based)
            scientific_name,
            korean_name,
            taxonomy_class,
            status: "pending".to_string(),
            attempts: 0,
            scheduled_at: now.clone(),
        });
    }

    if species_list.is_empty() {
        return Err("No valid data found in Excel file".to_string());
    }

    Ok(species_list)
}

/// Excel 파일 정보 가져오기
///
/// # 인자
/// - `file_path`: Excel 파일 경로 (.xlsx)
///
/// # 반환
/// - `Ok(ExcelFileInfo)`: 파일 정보
/// - `Err(String)`: 에러 메시지
pub fn get_excel_info(file_path: &str) -> Result<ExcelFileInfo, String> {
    let path = Path::new(file_path);
    if !path.exists() {
        return Err(format!("File not found: {}", file_path));
    }

    // 파일 메타데이터 가져오기
    let metadata = std::fs::metadata(file_path)
        .map_err(|e| format!("Failed to get file metadata: {}", e))?;

    let file_size = metadata.len();
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("unknown")
        .to_string();

    // Excel 파일 열기
    let mut workbook: Xlsx<_> = open_workbook(file_path)
        .map_err(|e| format!("Failed to open Excel file: {}", e))?;

    let sheet_names = workbook.sheet_names().to_vec();
    if sheet_names.is_empty() {
        return Err("No sheets found in Excel file".to_string());
    }

    let first_sheet_name = sheet_names[0].clone();
    let range = workbook
        .worksheet_range(&first_sheet_name)
        .map_err(|e| format!("Failed to read sheet '{}': {}", first_sheet_name, e))?;

    let total_rows = range.rows().count().saturating_sub(1); // 헤더 제외

    // 유효한 행 수 계산 (학명이 비어있지 않은 행)
    let valid_rows = range
        .rows()
        .skip(1)
        .filter(|row| !row.is_empty() && !cell_to_string(&row[0]).is_empty())
        .count();

    let now = chrono::Utc::now().to_rfc3339();

    Ok(ExcelFileInfo {
        file_path: file_path.to_string(),
        file_name,
        file_size,
        sheet_name: first_sheet_name,
        total_rows,
        valid_rows,
        uploaded_at: now,
    })
}

/// CSV 파일 파싱
///
/// # 인자
/// - `file_path`: CSV 파일 경로 (.csv)
///
/// # 반환
/// - `Ok(Vec<SpeciesItem>)`: 파싱된 종 항목 목록
/// - `Err(String)`: 에러 메시지
///
/// # CSV 형식
/// - 첫 번째 행: 헤더 (학명, 국명, 분류군)
/// - 학명 컬럼은 필수, 나머지는 선택
pub fn parse_csv_file(file_path: &str) -> Result<Vec<SpeciesItem>, String> {
    // 파일 존재 확인
    let path = Path::new(file_path);
    if !path.exists() {
        return Err(format!("File not found: {}", file_path));
    }

    // CSV 파일 열기
    let file = File::open(file_path)
        .map_err(|e| format!("Failed to open CSV file: {}", e))?;

    let mut reader = csv::ReaderBuilder::new()
        .has_headers(true)
        .flexible(true) // 컬럼 수가 다를 수 있음
        .from_reader(file);

    let mut species_list = Vec::new();
    let now = chrono::Utc::now().to_rfc3339();

    for (row_idx, result) in reader.records().enumerate() {
        let record = result
            .map_err(|e| format!("Failed to read CSV row {}: {}", row_idx + 2, e))?;

        // 첫 번째 컬럼(학명)이 비어있으면 스킵
        if record.is_empty() || record.get(0).map_or(true, |s| s.trim().is_empty()) {
            continue;
        }

        let scientific_name = record.get(0)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .ok_or_else(|| format!("Empty scientific name at row {}", row_idx + 2))?;

        // 국명 (두 번째 컬럼, 선택)
        let korean_name = record.get(1)
            .and_then(|s| {
                let trimmed = s.trim();
                if trimmed.is_empty() { None } else { Some(trimmed.to_string()) }
            });

        // 분류군 (세 번째 컬럼, 선택)
        let taxonomy_class = record.get(2)
            .and_then(|s| {
                let trimmed = s.trim();
                if trimmed.is_empty() { None } else { Some(trimmed.to_string()) }
            });

        species_list.push(SpeciesItem {
            row_id: (row_idx + 1) as u32, // CSV 행 번호 (헤더 제외, 1-based)
            scientific_name,
            korean_name,
            taxonomy_class,
            status: "pending".to_string(),
            attempts: 0,
            scheduled_at: now.clone(),
        });
    }

    if species_list.is_empty() {
        return Err("No valid data found in CSV file".to_string());
    }

    Ok(species_list)
}

/// CSV 파일 정보 가져오기
///
/// # 인자
/// - `file_path`: CSV 파일 경로 (.csv)
///
/// # 반환
/// - `Ok(ExcelFileInfo)`: 파일 정보 (sheet_name은 "CSV")
/// - `Err(String)`: 에러 메시지
pub fn get_csv_info(file_path: &str) -> Result<ExcelFileInfo, String> {
    let path = Path::new(file_path);
    if !path.exists() {
        return Err(format!("File not found: {}", file_path));
    }

    // 파일 메타데이터 가져오기
    let metadata = std::fs::metadata(file_path)
        .map_err(|e| format!("Failed to get file metadata: {}", e))?;

    let file_size = metadata.len();
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("unknown")
        .to_string();

    // CSV 파일 열기
    let file = File::open(file_path)
        .map_err(|e| format!("Failed to open CSV file: {}", e))?;

    let mut reader = csv::ReaderBuilder::new()
        .has_headers(true)
        .flexible(true)
        .from_reader(file);

    let mut total_rows = 0;
    let mut valid_rows = 0;

    for result in reader.records() {
        total_rows += 1;
        if let Ok(record) = result {
            if !record.is_empty() && record.get(0).map_or(false, |s| !s.trim().is_empty()) {
                valid_rows += 1;
            }
        }
    }

    let now = chrono::Utc::now().to_rfc3339();

    Ok(ExcelFileInfo {
        file_path: file_path.to_string(),
        file_name,
        file_size,
        sheet_name: "CSV".to_string(),
        total_rows,
        valid_rows,
        uploaded_at: now,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_cell_to_string() {
        use calamine::Data;

        assert_eq!(cell_to_string(&Data::String("test".to_string())), "test");
        assert_eq!(cell_to_string(&Data::String("  test  ".to_string())), "test");
        assert_eq!(cell_to_string(&Data::Float(3.14)), "3.14");
        assert_eq!(cell_to_string(&Data::Int(42)), "42");
        assert_eq!(cell_to_string(&Data::Bool(true)), "true");
        assert_eq!(cell_to_string(&Data::Empty), "");
    }

    #[test]
    fn test_parse_excel_file_not_found() {
        let result = parse_excel_file("nonexistent.xlsx");
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("File not found"));
    }

    #[test]
    fn test_species_item_serialization() {
        let item = SpeciesItem {
            row_id: 1,
            scientific_name: "Carex schmidtii".to_string(),
            korean_name: Some("슈미트사초".to_string()),
            taxonomy_class: Some("Magnoliopsida".to_string()),
            status: "pending".to_string(),
            attempts: 0,
            scheduled_at: "2025-01-12T00:00:00Z".to_string(),
        };

        let json = serde_json::to_string(&item).unwrap();
        assert!(json.contains("scientificName"));
        assert!(json.contains("koreanName"));
        assert!(json.contains("taxonomyClass"));
        assert!(json.contains("rowId"));
    }

    #[test]
    fn test_excel_info_serialization() {
        let info = ExcelFileInfo {
            file_path: "/path/to/file.xlsx".to_string(),
            file_name: "file.xlsx".to_string(),
            file_size: 1024,
            sheet_name: "Sheet1".to_string(),
            total_rows: 100,
            valid_rows: 95,
            uploaded_at: "2025-01-12T00:00:00Z".to_string(),
        };

        let json = serde_json::to_string(&info).unwrap();
        assert!(json.contains("filePath"));
        assert!(json.contains("fileName"));
        assert!(json.contains("totalRows"));
        assert!(json.contains("validRows"));
    }
}
