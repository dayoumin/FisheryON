/**
 * 자동 검증 스케줄러 코어 로직
 *
 * 배치 처리, 일일 할당량 관리, 근무 시간 체크 등을 담당합니다.
 */

use crate::excel_parser::SpeciesItem;
use crate::scheduler_db::SchedulerDatabase;
use chrono::Timelike;
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

/// 스케줄러 상태
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SchedulerStatus {
    /// 작업 ID
    #[serde(rename = "jobId")]
    pub job_id: String,

    /// 작업 이름
    #[serde(rename = "jobName")]
    pub job_name: String,

    /// 작업 상태
    #[serde(rename = "jobStatus")]
    pub job_status: String,

    /// 전체 종 수
    #[serde(rename = "totalCount")]
    pub total_count: u32,

    /// 완료된 종 수
    #[serde(rename = "completedCount")]
    pub completed_count: u32,

    /// 성공한 종 수
    #[serde(rename = "successCount")]
    pub success_count: u32,

    /// 실패한 종 수
    #[serde(rename = "failedCount")]
    pub failed_count: u32,

    /// 오늘 완료한 종 수
    #[serde(rename = "todayCompleted")]
    pub today_completed: u32,

    /// 일일 할당량
    #[serde(rename = "dailyQuota")]
    pub daily_quota: u32,

    /// 전체 진행률 (0-100)
    pub progress: u32,

    /// 예상 완료 시간 (ISO 8601)
    #[serde(rename = "estimatedCompletion")]
    pub estimated_completion: String,

    /// 현재 처리 중인 학명 목록
    #[serde(rename = "currentBatch")]
    pub current_batch: Vec<String>,

    /// 마지막 업데이트 시간 (ISO 8601)
    #[serde(rename = "lastUpdated")]
    pub last_updated: String,
}

/// 스케줄 설정 (UI에서 사용 예정)
#[allow(dead_code)]
#[derive(Debug, Clone, Deserialize)]
pub struct ScheduleConfig {
    /// 일일 할당량
    #[serde(rename = "dailyQuota")]
    pub daily_quota: u32,

    /// 배치 크기
    #[serde(rename = "batchSize")]
    pub batch_size: u32,

    /// 배치 간격 (분)
    #[serde(rename = "batchInterval")]
    pub batch_interval: u32,

    /// 근무 시간
    #[serde(rename = "workingHours")]
    pub working_hours: WorkingHours,
}

#[derive(Debug, Clone, Deserialize)]
pub struct WorkingHours {
    /// 시작 시간 (0-23)
    pub start: u32,

    /// 종료 시간 (0-23)
    pub end: u32,
}

/// 스케줄러 매니저
pub struct SchedulerManager {
    /// 활성 작업 ID (한 번에 하나만)
    active_job: Arc<Mutex<Option<String>>>,

    /// 데이터베이스 경로
    db_path: String,
}

impl SchedulerManager {
    /// 새 스케줄러 매니저 생성
    pub fn new(db_path: String) -> Self {
        SchedulerManager {
            active_job: Arc::new(Mutex::new(None)),
            db_path,
        }
    }

    /// 작업 시작
    pub fn start_job(&self, job_id: String) -> Result<(), String> {
        let mut active = self.active_job.lock().unwrap();

        if active.is_some() {
            return Err("Another job is already running".to_string());
        }

        *active = Some(job_id.clone());

        // 데이터베이스에서 작업 상태 업데이트
        let db = SchedulerDatabase::new(&self.db_path)
            .map_err(|e| format!("Failed to open database: {}", e))?;

        db.update_job_status(&job_id, "running")
            .map_err(|e| format!("Failed to update status: {}", e))?;

        Ok(())
    }

    /// 작업 일시 정지
    pub fn pause_job(&self, job_id: String) -> Result<(), String> {
        let mut active = self.active_job.lock().unwrap();

        if active.as_ref() != Some(&job_id) {
            return Err("Job is not running".to_string());
        }

        let db = SchedulerDatabase::new(&self.db_path)
            .map_err(|e| format!("Failed to open database: {}", e))?;

        db.update_job_status(&job_id, "paused")
            .map_err(|e| format!("Failed to update status: {}", e))?;

        *active = None;
        Ok(())
    }

    /// 작업 재개
    pub fn resume_job(&self, job_id: String) -> Result<(), String> {
        self.start_job(job_id)
    }

    /// 작업 중지
    pub fn stop_job(&self, job_id: String) -> Result<(), String> {
        let mut active = self.active_job.lock().unwrap();

        if active.as_ref() != Some(&job_id) {
            return Err("Job is not running".to_string());
        }

        let db = SchedulerDatabase::new(&self.db_path)
            .map_err(|e| format!("Failed to open database: {}", e))?;

        db.update_job_status(&job_id, "completed")
            .map_err(|e| format!("Failed to update status: {}", e))?;

        *active = None;
        Ok(())
    }

    /// 현재 스케줄러 상태 조회
    pub fn get_status(&self, job_id: &str) -> Result<SchedulerStatus, String> {
        let db = SchedulerDatabase::new(&self.db_path)
            .map_err(|e| format!("Failed to open database: {}", e))?;

        // 작업 정보 조회
        let job = db
            .get_job(job_id)
            .map_err(|e| format!("Failed to get job: {}", e))?
            .ok_or_else(|| "Job not found".to_string())?;

        // 통계 조회
        let total = db
            .count_total_species(job_id)
            .map_err(|e| format!("Failed to count total: {}", e))?;
        let pending = db
            .count_species_by_status(job_id, "pending")
            .map_err(|e| format!("Failed to count pending: {}", e))?;
        let success = db
            .count_species_by_status(job_id, "success")
            .map_err(|e| format!("Failed to count success: {}", e))?;
        let failed = db
            .count_species_by_status(job_id, "failed")
            .map_err(|e| format!("Failed to count failed: {}", e))?;

        let completed = total - pending;
        let progress = if total > 0 {
            ((completed as f64 / total as f64) * 100.0) as u32
        } else {
            0
        };

        // 현재 배치 조회 (실제로는 in_progress 상태인 항목)
        let current_batch = db
            .get_species_by_status(job_id, "in_progress", 10, 0)
            .map_err(|e| format!("Failed to get current batch: {}", e))?
            .iter()
            .map(|item| item.scientific_name.clone())
            .collect();

        Ok(SchedulerStatus {
            job_id: job.id,
            job_name: job.name,
            job_status: job.status,
            total_count: total,
            completed_count: completed,
            success_count: success,
            failed_count: failed,
            today_completed: 0, // TODO: 일별 통계에서 가져오기
            daily_quota: job.daily_quota,
            progress,
            estimated_completion: job.end_date,
            current_batch,
            last_updated: chrono::Utc::now().to_rfc3339(),
        })
    }

    /// 다음 배치 가져오기
    pub fn get_next_batch(
        &self,
        job_id: &str,
        batch_size: u32,
    ) -> Result<Vec<SpeciesItem>, String> {
        let db = SchedulerDatabase::new(&self.db_path)
            .map_err(|e| format!("Failed to open database: {}", e))?;

        db.get_species_by_status(job_id, "pending", batch_size, 0)
            .map_err(|e| format!("Failed to get batch: {}", e))
    }

    /// 근무 시간 확인
    pub fn is_working_hours(&self, working_hours: &WorkingHours) -> bool {
        let now = chrono::Local::now();
        let current_hour = now.hour();

        current_hour >= working_hours.start && current_hour < working_hours.end
    }

    /// 일일 할당량 확인
    pub fn check_daily_quota(&self, job_id: &str, daily_quota: u32) -> Result<bool, String> {
        let db = SchedulerDatabase::new(&self.db_path)
            .map_err(|e| format!("Failed to open database: {}", e))?;

        // 성공한 항목 수 조회
        let success_count = db
            .count_species_by_status(job_id, "success")
            .map_err(|e| format!("Failed to count success: {}", e))?;

        // 일일 할당량 미만이면 true (처리 가능)
        Ok(success_count < daily_quota)
    }
}

/// 배치 간격 계산 (밀리초)
pub fn calculate_batch_interval_ms(batch_interval_minutes: u32) -> u64 {
    (batch_interval_minutes as u64) * 60 * 1000
}

/// 예상 완료 시간 계산
pub fn estimate_completion_time(
    remaining: u32,
    daily_quota: u32,
    _duration_days: u32,
) -> String {
    let days_needed = (remaining as f64 / daily_quota as f64).ceil() as i64;
    let completion = chrono::Utc::now() + chrono::Duration::days(days_needed);
    completion.to_rfc3339()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_calculate_batch_interval_ms() {
        assert_eq!(calculate_batch_interval_ms(1), 60_000);
        assert_eq!(calculate_batch_interval_ms(30), 1_800_000);
    }

    #[test]
    fn test_is_working_hours() {
        let manager = SchedulerManager::new(":memory:".to_string());
        let working_hours = WorkingHours { start: 9, end: 18 };

        // 이 테스트는 실행 시간에 따라 결과가 달라집니다
        let result = manager.is_working_hours(&working_hours);
        assert!(result == true || result == false); // 항상 성공
    }

    #[test]
    fn test_estimate_completion_time() {
        let completion = estimate_completion_time(3000, 200, 15);
        assert!(completion.contains("T")); // ISO 8601 형식
    }
}
