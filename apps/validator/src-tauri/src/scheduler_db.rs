/**
 * 스케줄러 SQLite 데이터베이스 모듈
 *
 * 자동 검증 스케줄러의 상태를 SQLite 데이터베이스에 저장/로드합니다.
 *
 * 테이블 구조:
 * - validation_jobs: 검증 작업 정보
 * - species_items: 종 항목 목록 (3000+ 행)
 * - daily_statistics: 일별 통계
 */

use crate::excel_parser::SpeciesItem;
use rusqlite::{params, Connection, OptionalExtension, Result as SqlResult, Row};
use serde::{Deserialize, Serialize};
use std::path::Path;

/// 검증 작업
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValidationJob {
    /// 작업 ID (UUID)
    pub id: String,

    /// 작업 이름
    pub name: String,

    /// 전체 종 수
    #[serde(rename = "totalCount")]
    pub total_count: u32,

    /// 일일 할당량
    #[serde(rename = "dailyQuota")]
    pub daily_quota: u32,

    /// 처리 기간 (일)
    #[serde(rename = "durationDays")]
    pub duration_days: u32,

    /// 시작 일시 (ISO 8601)
    #[serde(rename = "startDate")]
    pub start_date: String,

    /// 종료 예정 일시 (ISO 8601)
    #[serde(rename = "endDate")]
    pub end_date: String,

    /// 작업 상태 (pending, running, paused, completed, failed)
    pub status: String,

    /// 스케줄 설정 (JSON)
    pub config: String,

    /// 생성 시간 (ISO 8601)
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// 마지막 업데이트 시간 (ISO 8601)
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

/// 일별 통계
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyStatistics {
    /// ID (자동 증가)
    pub id: i64,

    /// 작업 ID
    #[serde(rename = "jobId")]
    pub job_id: String,

    /// 날짜 (YYYY-MM-DD)
    pub date: String,

    /// 처리한 종 수
    #[serde(rename = "processedCount")]
    pub processed_count: u32,

    /// 성공한 종 수
    #[serde(rename = "successCount")]
    pub success_count: u32,

    /// 실패한 종 수
    #[serde(rename = "failedCount")]
    pub failed_count: u32,

    /// 평균 처리 시간 (초)
    #[serde(rename = "averageTime")]
    pub average_time: f64,
}

/// 스케줄러 데이터베이스
pub struct SchedulerDatabase {
    conn: Connection,
}

impl SchedulerDatabase {
    /// 새 데이터베이스 연결 생성
    ///
    /// # 인자
    /// - `db_path`: SQLite 데이터베이스 파일 경로
    ///
    /// # 에러
    /// - 데이터베이스 연결 실패
    /// - 테이블 생성 실패
    pub fn new(db_path: &str) -> SqlResult<Self> {
        let path = Path::new(db_path);

        // 디렉토리 생성
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| {
                rusqlite::Error::ToSqlConversionFailure(Box::new(e))
            })?;
        }

        let conn = Connection::open(db_path)?;
        let db = SchedulerDatabase { conn };
        db.create_tables()?;
        Ok(db)
    }

    /// 테이블 생성
    fn create_tables(&self) -> SqlResult<()> {
        // validation_jobs 테이블
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS validation_jobs (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                total_count INTEGER NOT NULL,
                daily_quota INTEGER NOT NULL,
                duration_days INTEGER NOT NULL,
                start_date TEXT NOT NULL,
                end_date TEXT NOT NULL,
                status TEXT NOT NULL,
                config TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )",
            [],
        )?;

        // species_items 테이블
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS species_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id TEXT NOT NULL,
                row_id INTEGER NOT NULL,
                scientific_name TEXT NOT NULL,
                korean_name TEXT,
                taxonomy_class TEXT,
                status TEXT NOT NULL,
                result TEXT,
                attempts INTEGER NOT NULL DEFAULT 0,
                last_attempt TEXT,
                scheduled_at TEXT NOT NULL,
                error TEXT,
                FOREIGN KEY (job_id) REFERENCES validation_jobs(id) ON DELETE CASCADE
            )",
            [],
        )?;

        // 인덱스 생성 (성능 최적화)
        self.conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_species_job_id ON species_items(job_id)",
            [],
        )?;

        self.conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_species_status ON species_items(status)",
            [],
        )?;

        self.conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_species_job_status
             ON species_items(job_id, status)",
            [],
        )?;

        // daily_statistics 테이블
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS daily_statistics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id TEXT NOT NULL,
                date TEXT NOT NULL,
                processed_count INTEGER NOT NULL,
                success_count INTEGER NOT NULL,
                failed_count INTEGER NOT NULL,
                average_time REAL NOT NULL,
                FOREIGN KEY (job_id) REFERENCES validation_jobs(id) ON DELETE CASCADE,
                UNIQUE(job_id, date)
            )",
            [],
        )?;

        Ok(())
    }

    // ========================================================================
    // ValidationJob 관련 메서드
    // ========================================================================

    /// 작업 저장 (INSERT OR REPLACE)
    pub fn save_job(&self, job: &ValidationJob) -> SqlResult<()> {
        self.conn.execute(
            "INSERT OR REPLACE INTO validation_jobs
             (id, name, total_count, daily_quota, duration_days, start_date, end_date,
              status, config, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            params![
                job.id,
                job.name,
                job.total_count,
                job.daily_quota,
                job.duration_days,
                job.start_date,
                job.end_date,
                job.status,
                job.config,
                job.created_at,
                job.updated_at,
            ],
        )?;
        Ok(())
    }

    /// 작업 ID로 조회
    pub fn get_job(&self, job_id: &str) -> SqlResult<Option<ValidationJob>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, name, total_count, daily_quota, duration_days, start_date, end_date,
                    status, config, created_at, updated_at
             FROM validation_jobs WHERE id = ?1",
        )?;

        let job = stmt.query_row(params![job_id], Self::row_to_job).optional()?;
        Ok(job)
    }

    /// 모든 작업 조회
    pub fn get_all_jobs(&self) -> SqlResult<Vec<ValidationJob>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, name, total_count, daily_quota, duration_days, start_date, end_date,
                    status, config, created_at, updated_at
             FROM validation_jobs ORDER BY created_at DESC",
        )?;

        let jobs = stmt
            .query_map([], Self::row_to_job)?
            .collect::<SqlResult<Vec<_>>>()?;

        Ok(jobs)
    }

    /// 작업 상태 업데이트
    pub fn update_job_status(&self, job_id: &str, status: &str) -> SqlResult<()> {
        let now = chrono::Utc::now().to_rfc3339();
        self.conn.execute(
            "UPDATE validation_jobs SET status = ?1, updated_at = ?2 WHERE id = ?3",
            params![status, now, job_id],
        )?;
        Ok(())
    }

    /// 작업 삭제 (UI 구현 시 사용 예정)
    #[allow(dead_code)]
    pub fn delete_job(&self, job_id: &str) -> SqlResult<()> {
        self.conn.execute(
            "DELETE FROM validation_jobs WHERE id = ?1",
            params![job_id],
        )?;
        Ok(())
    }

    /// Row를 ValidationJob으로 변환
    fn row_to_job(row: &Row) -> SqlResult<ValidationJob> {
        Ok(ValidationJob {
            id: row.get(0)?,
            name: row.get(1)?,
            total_count: row.get(2)?,
            daily_quota: row.get(3)?,
            duration_days: row.get(4)?,
            start_date: row.get(5)?,
            end_date: row.get(6)?,
            status: row.get(7)?,
            config: row.get(8)?,
            created_at: row.get(9)?,
            updated_at: row.get(10)?,
        })
    }

    // ========================================================================
    // SpeciesItem 관련 메서드
    // ========================================================================

    /// 종 항목 배치 저장 (트랜잭션 사용)
    pub fn save_species_batch(&mut self, job_id: &str, items: &[SpeciesItem]) -> SqlResult<()> {
        let tx = self.conn.transaction()?;

        for item in items {
            tx.execute(
                "INSERT INTO species_items
                 (job_id, row_id, scientific_name, korean_name, taxonomy_class,
                  status, attempts, scheduled_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    job_id,
                    item.row_id,
                    item.scientific_name,
                    item.korean_name,
                    item.taxonomy_class,
                    item.status,
                    item.attempts,
                    item.scheduled_at,
                ],
            )?;
        }

        tx.commit()?;
        Ok(())
    }

    /// 종 항목 상태 업데이트
    pub fn update_species_item(
        &self,
        job_id: &str,
        row_id: u32,
        status: &str,
        result: Option<&str>,
        error: Option<&str>,
    ) -> SqlResult<()> {
        let now = chrono::Utc::now().to_rfc3339();
        self.conn.execute(
            "UPDATE species_items
             SET status = ?1, result = ?2, error = ?3, last_attempt = ?4, attempts = attempts + 1
             WHERE job_id = ?5 AND row_id = ?6",
            params![status, result, error, now, job_id, row_id],
        )?;
        Ok(())
    }

    /// 상태별 종 항목 조회 (페이징)
    pub fn get_species_by_status(
        &self,
        job_id: &str,
        status: &str,
        limit: u32,
        offset: u32,
    ) -> SqlResult<Vec<SpeciesItem>> {
        let mut stmt = self.conn.prepare(
            "SELECT row_id, scientific_name, korean_name, taxonomy_class,
                    status, attempts, scheduled_at
             FROM species_items
             WHERE job_id = ?1 AND status = ?2
             ORDER BY row_id ASC
             LIMIT ?3 OFFSET ?4",
        )?;

        let items = stmt
            .query_map(params![job_id, status, limit, offset], |row| {
                Ok(SpeciesItem {
                    row_id: row.get(0)?,
                    scientific_name: row.get(1)?,
                    korean_name: row.get(2)?,
                    taxonomy_class: row.get(3)?,
                    status: row.get(4)?,
                    attempts: row.get(5)?,
                    scheduled_at: row.get(6)?,
                })
            })?
            .collect::<SqlResult<Vec<_>>>()?;

        Ok(items)
    }

    /// 상태별 종 개수 조회
    pub fn count_species_by_status(&self, job_id: &str, status: &str) -> SqlResult<u32> {
        let count: u32 = self.conn.query_row(
            "SELECT COUNT(*) FROM species_items WHERE job_id = ?1 AND status = ?2",
            params![job_id, status],
            |row| row.get(0),
        )?;
        Ok(count)
    }

    /// 전체 종 개수 조회
    pub fn count_total_species(&self, job_id: &str) -> SqlResult<u32> {
        let count: u32 = self.conn.query_row(
            "SELECT COUNT(*) FROM species_items WHERE job_id = ?1",
            params![job_id],
            |row| row.get(0),
        )?;
        Ok(count)
    }

    // ========================================================================
    // DailyStatistics 관련 메서드
    // ========================================================================

    /// 일별 통계 저장
    pub fn save_daily_stats(&self, stats: &DailyStatistics) -> SqlResult<()> {
        self.conn.execute(
            "INSERT OR REPLACE INTO daily_statistics
             (job_id, date, processed_count, success_count, failed_count, average_time)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                stats.job_id,
                stats.date,
                stats.processed_count,
                stats.success_count,
                stats.failed_count,
                stats.average_time,
            ],
        )?;
        Ok(())
    }

    /// 일별 통계 조회
    pub fn get_daily_stats(&self, job_id: &str) -> SqlResult<Vec<DailyStatistics>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, job_id, date, processed_count, success_count, failed_count, average_time
             FROM daily_statistics
             WHERE job_id = ?1
             ORDER BY date ASC",
        )?;

        let stats = stmt
            .query_map(params![job_id], |row| {
                Ok(DailyStatistics {
                    id: row.get(0)?,
                    job_id: row.get(1)?,
                    date: row.get(2)?,
                    processed_count: row.get(3)?,
                    success_count: row.get(4)?,
                    failed_count: row.get(5)?,
                    average_time: row.get(6)?,
                })
            })?
            .collect::<SqlResult<Vec<_>>>()?;

        Ok(stats)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn create_test_db() -> SchedulerDatabase {
        SchedulerDatabase::new(":memory:").expect("Failed to create in-memory database")
    }

    fn create_test_job() -> ValidationJob {
        ValidationJob {
            id: uuid::Uuid::new_v4().to_string(),
            name: "테스트 작업".to_string(),
            total_count: 100,
            daily_quota: 10,
            duration_days: 10,
            start_date: "2025-01-15T09:00:00Z".to_string(),
            end_date: "2025-01-25T09:00:00Z".to_string(),
            status: "pending".to_string(),
            config: "{}".to_string(),
            created_at: chrono::Utc::now().to_rfc3339(),
            updated_at: chrono::Utc::now().to_rfc3339(),
        }
    }

    #[test]
    fn test_create_database() {
        let db = create_test_db();
        assert!(db.get_all_jobs().is_ok());
    }

    #[test]
    fn test_save_and_get_job() {
        let db = create_test_db();
        let job = create_test_job();

        // 저장
        db.save_job(&job).unwrap();

        // 조회
        let loaded = db.get_job(&job.id).unwrap();
        assert!(loaded.is_some());

        let loaded_job = loaded.unwrap();
        assert_eq!(loaded_job.id, job.id);
        assert_eq!(loaded_job.name, job.name);
        assert_eq!(loaded_job.total_count, job.total_count);
    }

    #[test]
    fn test_update_job_status() {
        let db = create_test_db();
        let job = create_test_job();

        db.save_job(&job).unwrap();
        db.update_job_status(&job.id, "running").unwrap();

        let loaded = db.get_job(&job.id).unwrap().unwrap();
        assert_eq!(loaded.status, "running");
    }

    #[test]
    fn test_save_species_batch() {
        let mut db = create_test_db();
        let job = create_test_job();
        db.save_job(&job).unwrap();

        let items = vec![
            SpeciesItem {
                row_id: 1,
                scientific_name: "Carex schmidtii".to_string(),
                korean_name: Some("슈미트사초".to_string()),
                taxonomy_class: Some("Magnoliopsida".to_string()),
                status: "pending".to_string(),
                attempts: 0,
                scheduled_at: chrono::Utc::now().to_rfc3339(),
            },
            SpeciesItem {
                row_id: 2,
                scientific_name: "Zostera marina".to_string(),
                korean_name: Some("거머리말".to_string()),
                taxonomy_class: Some("Magnoliopsida".to_string()),
                status: "pending".to_string(),
                attempts: 0,
                scheduled_at: chrono::Utc::now().to_rfc3339(),
            },
        ];

        db.save_species_batch(&job.id, &items).unwrap();

        let count = db.count_total_species(&job.id).unwrap();
        assert_eq!(count, 2);
    }

    #[test]
    fn test_get_species_by_status() {
        let mut db = create_test_db();
        let job = create_test_job();
        db.save_job(&job).unwrap();

        let items = vec![
            SpeciesItem {
                row_id: 1,
                scientific_name: "Species 1".to_string(),
                korean_name: None,
                taxonomy_class: None,
                status: "pending".to_string(),
                attempts: 0,
                scheduled_at: chrono::Utc::now().to_rfc3339(),
            },
            SpeciesItem {
                row_id: 2,
                scientific_name: "Species 2".to_string(),
                korean_name: None,
                taxonomy_class: None,
                status: "success".to_string(),
                attempts: 1,
                scheduled_at: chrono::Utc::now().to_rfc3339(),
            },
        ];

        db.save_species_batch(&job.id, &items).unwrap();

        let pending = db.get_species_by_status(&job.id, "pending", 10, 0).unwrap();
        assert_eq!(pending.len(), 1);
        assert_eq!(pending[0].scientific_name, "Species 1");
    }

    #[test]
    fn test_count_species_by_status() {
        let mut db = create_test_db();
        let job = create_test_job();
        db.save_job(&job).unwrap();

        let items = vec![
            SpeciesItem {
                row_id: 1,
                scientific_name: "Species 1".to_string(),
                korean_name: None,
                taxonomy_class: None,
                status: "pending".to_string(),
                attempts: 0,
                scheduled_at: chrono::Utc::now().to_rfc3339(),
            },
            SpeciesItem {
                row_id: 2,
                scientific_name: "Species 2".to_string(),
                korean_name: None,
                taxonomy_class: None,
                status: "pending".to_string(),
                attempts: 0,
                scheduled_at: chrono::Utc::now().to_rfc3339(),
            },
        ];

        db.save_species_batch(&job.id, &items).unwrap();

        let count = db.count_species_by_status(&job.id, "pending").unwrap();
        assert_eq!(count, 2);
    }

    #[test]
    fn test_daily_statistics() {
        let db = create_test_db();
        let job = create_test_job();
        db.save_job(&job).unwrap();

        let stats = DailyStatistics {
            id: 0, // 자동 생성
            job_id: job.id.clone(),
            date: "2025-01-15".to_string(),
            processed_count: 10,
            success_count: 8,
            failed_count: 2,
            average_time: 1.5,
        };

        db.save_daily_stats(&stats).unwrap();

        let loaded_stats = db.get_daily_stats(&job.id).unwrap();
        assert_eq!(loaded_stats.len(), 1);
        assert_eq!(loaded_stats[0].processed_count, 10);
    }
}
