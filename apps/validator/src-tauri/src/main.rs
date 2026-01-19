// Prevents additional console window on Windows in release mode
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod excel_parser;
mod scheduler_db;
mod scheduler;

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::Manager;
use std::process::Command;

// TypeScript HistoryItem과 동일한 구조
#[derive(Debug, Clone, Serialize, Deserialize)]
struct HistoryItem {
    id: String,
    #[serde(rename = "scientificName")]
    scientific_name: String,
    #[serde(rename = "inputName")]
    input_name: String,
    database: String,
    result: serde_json::Value, // ValidationResult는 복잡한 객체라서 Value로 처리
    timestamp: i64,
    #[serde(rename = "sessionId", skip_serializing_if = "Option::is_none")]
    session_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    tags: Option<Vec<String>>,
}

// TypeScript ValidationSession과 동일한 구조
#[derive(Debug, Clone, Serialize, Deserialize)]
struct ValidationSession {
    id: String,
    name: String,
    timestamp: i64,
    database: String,
    #[serde(rename = "totalItems")]
    total_items: i32,
    #[serde(rename = "validItems")]
    valid_items: i32,
    #[serde(rename = "invalidItems")]
    invalid_items: i32,
    #[serde(rename = "errorItems")]
    error_items: i32,
    #[serde(rename = "type")]
    session_type: String, // 'manual' | 'file' | 'korean'
    #[serde(rename = "fileName", skip_serializing_if = "Option::is_none")]
    file_name: Option<String>,
}

// TypeScript FavoriteItem과 동일한 구조
#[derive(Debug, Clone, Serialize, Deserialize)]
struct FavoriteItem {
    #[serde(rename = "scientificName")]
    scientific_name: String,
    database: String,
    #[serde(rename = "addedAt")]
    added_at: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    note: Option<String>,
}

// TypeScript MonitoringItem과 동일한 구조
#[derive(Debug, Clone, Serialize, Deserialize)]
struct MonitoringItem {
    id: String,
    #[serde(rename = "scientificName")]
    scientific_name: String,
    database: String,

    // 초기 검증 결과
    #[serde(rename = "initialStatus")]
    initial_status: String,
    #[serde(rename = "initialAcceptedName", skip_serializing_if = "Option::is_none")]
    initial_accepted_name: Option<String>,
    #[serde(rename = "initialRank", skip_serializing_if = "Option::is_none")]
    initial_rank: Option<String>,
    #[serde(rename = "firstCheckedAt")]
    first_checked_at: String,

    // 모니터링 설정
    #[serde(rename = "checkInterval")]
    check_interval: String,
    #[serde(rename = "customIntervalDays", skip_serializing_if = "Option::is_none")]
    custom_interval_days: Option<i32>,
    #[serde(rename = "lastCheckedAt")]
    last_checked_at: String,
    #[serde(rename = "nextCheckAt", skip_serializing_if = "Option::is_none")]
    next_check_at: Option<String>,

    // 현재 상태
    #[serde(rename = "currentStatus")]
    current_status: String,
    #[serde(rename = "currentAcceptedName", skip_serializing_if = "Option::is_none")]
    current_accepted_name: Option<String>,
    #[serde(rename = "currentRank", skip_serializing_if = "Option::is_none")]
    current_rank: Option<String>,

    // 변경 감지
    #[serde(rename = "hasChanges")]
    has_changes: bool,
    changes: Vec<serde_json::Value>, // StatusChange는 복잡해서 Value로 처리

    // 사용자 메타데이터
    #[serde(skip_serializing_if = "Option::is_none")]
    note: Option<String>,
    tags: Vec<String>,

    // 관리 정보
    #[serde(rename = "createdAt")]
    created_at: String,
    #[serde(rename = "updatedAt")]
    updated_at: String,
    #[serde(rename = "isActive")]
    is_active: bool,
}

/// 로컬 스토리지 경로 가져오기
///
/// # Errors
/// 앱 데이터 디렉토리를 가져올 수 없을 때 에러 반환
fn get_storage_path(app_handle: &tauri::AppHandle, filename: &str) -> Result<PathBuf, String> {
    app_handle
        .path()
        .app_local_data_dir()
        .map(|p| p.join(filename))
        .map_err(|e| format!("Failed to get app data directory: {}", e))
}

/// 데이터를 JSON 파일로 저장하는 공통 함수
fn save_json<T: Serialize>(
    app_handle: &tauri::AppHandle,
    filename: &str,
    data: &T,
) -> Result<(), String> {
    let path = get_storage_path(app_handle, filename)?;

    // 디렉토리 생성
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create directory: {}", e))?;
    }

    let json = serde_json::to_string_pretty(data)
        .map_err(|e| format!("Failed to serialize data: {}", e))?;
    fs::write(path, json).map_err(|e| format!("Failed to write file: {}", e))?;

    Ok(())
}

/// JSON 파일에서 데이터 불러오는 공통 함수
fn load_json<T: for<'de> Deserialize<'de>>(
    app_handle: &tauri::AppHandle,
    filename: &str,
    default: T,
) -> Result<T, String> {
    let path = get_storage_path(app_handle, filename)?;

    if !path.exists() {
        return Ok(default);
    }

    let content = fs::read_to_string(path).map_err(|e| format!("Failed to read file: {}", e))?;
    serde_json::from_str(&content).map_err(|e| format!("Failed to parse JSON: {}", e))
}

// ============================================================================
// Tauri Commands
// ============================================================================

#[tauri::command]
fn save_history(app_handle: tauri::AppHandle, history: Vec<HistoryItem>) -> Result<(), String> {
    save_json(&app_handle, "validation-history.json", &history)
}

#[tauri::command]
fn load_history(app_handle: tauri::AppHandle) -> Result<Vec<HistoryItem>, String> {
    load_json(&app_handle, "validation-history.json", Vec::new())
}

#[tauri::command]
fn save_sessions(app_handle: tauri::AppHandle, sessions: Vec<ValidationSession>) -> Result<(), String> {
    save_json(&app_handle, "validation-sessions.json", &sessions)
}

#[tauri::command]
fn load_sessions(app_handle: tauri::AppHandle) -> Result<Vec<ValidationSession>, String> {
    load_json(&app_handle, "validation-sessions.json", Vec::new())
}

#[tauri::command]
fn save_favorites(app_handle: tauri::AppHandle, favorites: Vec<FavoriteItem>) -> Result<(), String> {
    save_json(&app_handle, "favorites.json", &favorites)
}

#[tauri::command]
fn load_favorites(app_handle: tauri::AppHandle) -> Result<Vec<FavoriteItem>, String> {
    load_json(&app_handle, "favorites.json", Vec::new())
}

#[tauri::command]
fn save_settings(app_handle: tauri::AppHandle, settings: serde_json::Value) -> Result<(), String> {
    save_json(&app_handle, "settings.json", &settings)
}

#[tauri::command]
fn load_settings(app_handle: tauri::AppHandle) -> Result<serde_json::Value, String> {
    load_json(&app_handle, "settings.json", serde_json::json!({}))
}

// ============================================================================
// Excel Parser Commands
// ============================================================================

#[tauri::command]
fn parse_excel_file(file_path: String) -> Result<Vec<excel_parser::SpeciesItem>, String> {
    excel_parser::parse_excel_file(&file_path)
}

#[tauri::command]
fn get_excel_info(file_path: String) -> Result<excel_parser::ExcelFileInfo, String> {
    excel_parser::get_excel_info(&file_path)
}

#[tauri::command]
fn parse_csv_file(file_path: String) -> Result<Vec<excel_parser::SpeciesItem>, String> {
    excel_parser::parse_csv_file(&file_path)
}

#[tauri::command]
fn get_csv_info(file_path: String) -> Result<excel_parser::ExcelFileInfo, String> {
    excel_parser::get_csv_info(&file_path)
}

// ============================================================================
// Scheduler Manager State (향후 글로벌 상태 관리 시 사용 예정)
// ============================================================================

#[allow(dead_code)]
struct SchedulerManagerState(Arc<Mutex<Option<scheduler::SchedulerManager>>>);

// ============================================================================
// Scheduler Database Commands
// ============================================================================

#[tauri::command]
fn create_validation_job(
    app_handle: tauri::AppHandle,
    job: scheduler_db::ValidationJob,
    species_items: Vec<excel_parser::SpeciesItem>,
) -> Result<String, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let mut db = scheduler_db::SchedulerDatabase::new(&db_path.to_string_lossy())
        .map_err(|e| format!("Failed to open database: {}", e))?;

    // 작업 저장
    db.save_job(&job)
        .map_err(|e| format!("Failed to save job: {}", e))?;

    // 종 항목 배치 저장
    db.save_species_batch(&job.id, &species_items)
        .map_err(|e| format!("Failed to save species: {}", e))?;

    Ok(job.id)
}

#[tauri::command]
fn get_validation_job(
    app_handle: tauri::AppHandle,
    job_id: String,
) -> Result<Option<scheduler_db::ValidationJob>, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let db = scheduler_db::SchedulerDatabase::new(&db_path.to_string_lossy())
        .map_err(|e| format!("Failed to open database: {}", e))?;

    db.get_job(&job_id)
        .map_err(|e| format!("Failed to get job: {}", e))
}

#[tauri::command]
fn get_all_validation_jobs(
    app_handle: tauri::AppHandle,
) -> Result<Vec<scheduler_db::ValidationJob>, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let db = scheduler_db::SchedulerDatabase::new(&db_path.to_string_lossy())
        .map_err(|e| format!("Failed to open database: {}", e))?;

    db.get_all_jobs()
        .map_err(|e| format!("Failed to get jobs: {}", e))
}

#[tauri::command]
fn update_job_status(
    app_handle: tauri::AppHandle,
    job_id: String,
    status: String,
) -> Result<(), String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let db = scheduler_db::SchedulerDatabase::new(&db_path.to_string_lossy())
        .map_err(|e| format!("Failed to open database: {}", e))?;

    db.update_job_status(&job_id, &status)
        .map_err(|e| format!("Failed to update status: {}", e))
}

#[tauri::command]
fn get_pending_species(
    app_handle: tauri::AppHandle,
    job_id: String,
    limit: u32,
) -> Result<Vec<excel_parser::SpeciesItem>, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let db = scheduler_db::SchedulerDatabase::new(&db_path.to_string_lossy())
        .map_err(|e| format!("Failed to open database: {}", e))?;

    db.get_species_by_status(&job_id, "pending", limit, 0)
        .map_err(|e| format!("Failed to get species: {}", e))
}

#[tauri::command]
fn get_job_statistics(
    app_handle: tauri::AppHandle,
    job_id: String,
) -> Result<serde_json::Value, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let db = scheduler_db::SchedulerDatabase::new(&db_path.to_string_lossy())
        .map_err(|e| format!("Failed to open database: {}", e))?;

    let total = db.count_total_species(&job_id)
        .map_err(|e| format!("Failed to count total: {}", e))?;
    let pending = db.count_species_by_status(&job_id, "pending")
        .map_err(|e| format!("Failed to count pending: {}", e))?;
    let success = db.count_species_by_status(&job_id, "success")
        .map_err(|e| format!("Failed to count success: {}", e))?;
    let failed = db.count_species_by_status(&job_id, "failed")
        .map_err(|e| format!("Failed to count failed: {}", e))?;

    Ok(serde_json::json!({
        "total": total,
        "pending": pending,
        "success": success,
        "failed": failed,
        "completed": total - pending,
    }))
}

// ============================================================================
// Scheduler Commands
// ============================================================================

#[tauri::command]
fn start_scheduler_job(
    app_handle: tauri::AppHandle,
    job_id: String,
) -> Result<(), String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let manager = scheduler::SchedulerManager::new(db_path.to_string_lossy().to_string());

    manager.start_job(job_id)
}

#[tauri::command]
fn pause_scheduler_job(
    app_handle: tauri::AppHandle,
    job_id: String,
) -> Result<(), String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let manager = scheduler::SchedulerManager::new(db_path.to_string_lossy().to_string());

    manager.pause_job(job_id)
}

#[tauri::command]
fn resume_scheduler_job(
    app_handle: tauri::AppHandle,
    job_id: String,
) -> Result<(), String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let manager = scheduler::SchedulerManager::new(db_path.to_string_lossy().to_string());

    manager.resume_job(job_id)
}

#[tauri::command]
fn stop_scheduler_job(
    app_handle: tauri::AppHandle,
    job_id: String,
) -> Result<(), String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let manager = scheduler::SchedulerManager::new(db_path.to_string_lossy().to_string());

    manager.stop_job(job_id)
}

#[tauri::command]
fn get_scheduler_status(
    app_handle: tauri::AppHandle,
    job_id: String,
) -> Result<scheduler::SchedulerStatus, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let manager = scheduler::SchedulerManager::new(db_path.to_string_lossy().to_string());

    manager.get_status(&job_id)
}

#[tauri::command]
fn get_next_batch(
    app_handle: tauri::AppHandle,
    job_id: String,
    batch_size: u32,
) -> Result<Vec<excel_parser::SpeciesItem>, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let manager = scheduler::SchedulerManager::new(db_path.to_string_lossy().to_string());

    manager.get_next_batch(&job_id, batch_size)
}

#[tauri::command]
fn update_species_result(
    app_handle: tauri::AppHandle,
    job_id: String,
    row_id: u32,
    status: String,
    result: Option<String>,
    error: Option<String>,
) -> Result<(), String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let db = scheduler_db::SchedulerDatabase::new(&db_path.to_string_lossy())
        .map_err(|e| format!("Failed to open database: {}", e))?;

    db.update_species_item(
        &job_id,
        row_id,
        &status,
        result.as_deref(),
        error.as_deref(),
    )
    .map_err(|e| format!("Failed to update species item: {}", e))
}

#[tauri::command]
fn check_daily_quota(
    app_handle: tauri::AppHandle,
    job_id: String,
    daily_quota: u32,
) -> Result<bool, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let manager = scheduler::SchedulerManager::new(db_path.to_string_lossy().to_string());

    manager.check_daily_quota(&job_id, daily_quota)
}

#[tauri::command]
fn is_working_hours(
    app_handle: tauri::AppHandle,
    start_hour: u32,
    end_hour: u32,
) -> Result<bool, String> {
    let db_path = get_storage_path(&app_handle, "scheduler.db")?;
    let manager = scheduler::SchedulerManager::new(db_path.to_string_lossy().to_string());

    let working_hours = scheduler::WorkingHours {
        start: start_hour,
        end: end_hour,
    };

    Ok(manager.is_working_hours(&working_hours))
}

// ============================================================================
// Monitoring Commands
// ============================================================================

#[tauri::command]
fn save_monitoring(app_handle: tauri::AppHandle, items: Vec<MonitoringItem>) -> Result<(), String> {
    save_json(&app_handle, "monitoring-items.json", &items)
}

#[tauri::command]
fn load_monitoring(app_handle: tauri::AppHandle) -> Result<Vec<MonitoringItem>, String> {
    load_json(&app_handle, "monitoring-items.json", Vec::new())
}

#[tauri::command]
fn add_monitoring_item(app_handle: tauri::AppHandle, item: MonitoringItem) -> Result<(), String> {
    let mut items: Vec<MonitoringItem> = load_json(&app_handle, "monitoring-items.json", Vec::new())?;
    items.push(item);
    save_json(&app_handle, "monitoring-items.json", &items)
}

#[tauri::command]
fn update_monitoring_item(app_handle: tauri::AppHandle, updated_item: MonitoringItem) -> Result<(), String> {
    let mut items: Vec<MonitoringItem> = load_json(&app_handle, "monitoring-items.json", Vec::new())?;

    if let Some(pos) = items.iter().position(|item| item.id == updated_item.id) {
        items[pos] = updated_item;
        save_json(&app_handle, "monitoring-items.json", &items)
    } else {
        Err(format!("Monitoring item with id {} not found", updated_item.id))
    }
}

#[tauri::command]
fn delete_monitoring_item(app_handle: tauri::AppHandle, id: String) -> Result<(), String> {
    let mut items: Vec<MonitoringItem> = load_json(&app_handle, "monitoring-items.json", Vec::new())?;
    items.retain(|item| item.id != id);
    save_json(&app_handle, "monitoring-items.json", &items)
}

// Windows 작업 스케줄러 관련 함수
#[tauri::command]
fn setup_windows_task(_app_handle: tauri::AppHandle, interval: String, start_time: String) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        // 앱 실행 파일 경로 가져오기
        let exe_path = std::env::current_exe()
            .map_err(|e| format!("Failed to get exe path: {}", e))?;

        let exe_path_str = exe_path.to_string_lossy().to_string();

        // 작업 스케줄러 간격 변환
        let (schedule_type, modifier) = match interval.as_str() {
            "daily" => ("DAILY", "1"),
            "weekly" => ("WEEKLY", "1"),
            "monthly" => ("MONTHLY", "1"),
            _ => return Err("Invalid interval".to_string()),
        };

        // 작업 이름
        let task_name = "ScientificNameValidator_AutoCheck";

        // 작업 스케줄러 등록 명령어 (schtasks)
        let output = Command::new("schtasks")
            .args(&[
                "/Create",
                "/TN", task_name,
                "/TR", &format!("\"{}\" --auto-check", exe_path_str),
                "/SC", schedule_type,
                "/MO", modifier,
                "/ST", &start_time, // 사용자 설정 시간
                "/F", // 기존 작업 덮어쓰기
            ])
            .output()
            .map_err(|e| format!("Failed to execute schtasks: {}", e))?;

        if output.status.success() {
            Ok(format!("Task scheduled successfully: {}", task_name))
        } else {
            let error_msg = String::from_utf8_lossy(&output.stderr);
            Err(format!("Failed to create task: {}", error_msg))
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err("Task scheduler is only supported on Windows".to_string())
    }
}

#[tauri::command]
fn remove_windows_task() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let task_name = "ScientificNameValidator_AutoCheck";

        let output = Command::new("schtasks")
            .args(&["/Delete", "/TN", task_name, "/F"])
            .output()
            .map_err(|e| format!("Failed to execute schtasks: {}", e))?;

        if output.status.success() {
            Ok("Task removed successfully".to_string())
        } else {
            // 작업이 없으면 오류가 발생하지만, 이건 정상으로 간주
            Ok("Task not found or already removed".to_string())
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err("Task scheduler is only supported on Windows".to_string())
    }
}

#[tauri::command]
fn check_task_exists() -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        let task_name = "ScientificNameValidator_AutoCheck";

        let output = Command::new("schtasks")
            .args(&["/Query", "/TN", task_name])
            .output()
            .map_err(|e| format!("Failed to execute schtasks: {}", e))?;

        Ok(output.status.success())
    }

    #[cfg(not(target_os = "windows"))]
    {
        Ok(false)
    }
}

fn main() {
    // CLI 인자 확인
    let args: Vec<String> = std::env::args().collect();
    let is_auto_check = args.iter().any(|arg| arg == "--auto-check");

    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            save_history,
            load_history,
            save_sessions,
            load_sessions,
            save_favorites,
            load_favorites,
            save_settings,
            load_settings,
            parse_excel_file,
            get_excel_info,
            parse_csv_file,
            get_csv_info,
            create_validation_job,
            get_validation_job,
            get_all_validation_jobs,
            update_job_status,
            get_pending_species,
            get_job_statistics,
            start_scheduler_job,
            pause_scheduler_job,
            resume_scheduler_job,
            stop_scheduler_job,
            get_scheduler_status,
            get_next_batch,
            update_species_result,
            check_daily_quota,
            is_working_hours,
            save_monitoring,
            load_monitoring,
            add_monitoring_item,
            update_monitoring_item,
            delete_monitoring_item,
            setup_windows_task,
            remove_windows_task,
            check_task_exists,
        ])
        .setup(move |app| {
            #[cfg(debug_assertions)]
            {
                // 개발 모드에서만 DevTools 열기
                if let Some(window) = app.get_webview_window("main") {
                    window.open_devtools();
                }
            }

            // 자동 체크 모드면 플래그 전달
            if is_auto_check {
                if let Some(window) = app.get_webview_window("main") {
                    // JavaScript로 플래그 전달
                    let _ = window.eval("window.__AUTO_CHECK_MODE__ = true;");
                }
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_history_item_serialization() {
        let item = HistoryItem {
            id: "test-1".to_string(),
            scientific_name: "Homo sapiens".to_string(),
            input_name: "Homo sapiens".to_string(),
            database: "CoL".to_string(),
            result: serde_json::json!({"status": "valid"}),
            timestamp: 1234567890,
            session_id: None,
            tags: None,
        };

        let json = serde_json::to_string(&item).unwrap();
        assert!(json.contains("scientificName"));
        assert!(json.contains("Homo sapiens"));
    }

    #[test]
    fn test_validation_session_serialization() {
        let session = ValidationSession {
            id: "session-1".to_string(),
            name: "Test Session".to_string(),
            timestamp: 1234567890,
            database: "WoRMS".to_string(),
            total_items: 10,
            valid_items: 8,
            invalid_items: 2,
            error_items: 0,
            session_type: "manual".to_string(),
            file_name: None,
        };

        let json = serde_json::to_string(&session).unwrap();
        assert!(json.contains("totalItems"));
        assert!(json.contains("validItems"));
    }
}
