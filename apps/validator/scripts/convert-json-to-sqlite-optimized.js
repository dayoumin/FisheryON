#!/usr/bin/env node

/**
 * CoL JSON 인덱스를 최적화된 SQLite 데이터베이스로 변환
 * 크기 최적화 중점: 단순한 스키마 + 최소 인덱스
 */

const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

async function convertJsonToSqliteOptimized() {
  console.log('🔄 CoL JSON → 최적화된 SQLite 변환 시작...');

  try {
    // SQL.js 초기화
    const SQL = await initSqlJs();
    const db = new SQL.Database();

    // 최적화된 단순 테이블 생성 (중복 컬럼 제거)
    console.log('📊 최적화된 스키마 생성...');
    db.run(`
      CREATE TABLE species (
        name TEXT PRIMARY KEY,
        search_key TEXT NOT NULL
      ) WITHOUT ROWID;
    `);

    // 필수 인덱스만 생성 (크기 vs 성능 트레이드오프)
    db.run('CREATE INDEX idx_search_key ON species(search_key);');

    // JSON 데이터 로드
    console.log('📁 JSON 데이터 로드 중...');
    const jsonPath = path.join(process.cwd(), 'public/data/col-typo-index.json');
    const jsonData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

    // 중복 제거를 위한 Set
    const uniqueSpecies = new Set();

    // 모든 학명 수집
    console.log('🔍 학명 수집 중...');
    for (const speciesList of Object.values(jsonData.index)) {
      for (const speciesName of speciesList) {
        uniqueSpecies.add(speciesName);
      }
    }

    console.log(`✅ 유니크 학명 수: ${uniqueSpecies.size.toLocaleString()}개`);

    // 검색 키 생성 함수
    function generateSearchKey(scientificName) {
      const parts = scientificName.trim().split(/\s+/);
      if (parts.length < 2) return null;

      const genus = parts[0];
      const species = parts[1];

      if (genus.length < 3 || species.length < 3) return null;

      return genus.substring(0, 3).toLowerCase() +
             species.substring(species.length - 3).toLowerCase();
    }

    // 배치 삽입
    console.log('💾 최적화된 삽입 중...');
    const insertStmt = db.prepare('INSERT OR IGNORE INTO species (name, search_key) VALUES (?, ?)');

    let insertedCount = 0;
    db.run('BEGIN TRANSACTION');

    for (const speciesName of uniqueSpecies) {
      const searchKey = generateSearchKey(speciesName);
      if (searchKey) {
        insertStmt.run([speciesName, searchKey]);
        insertedCount++;
      }

      if (insertedCount % 50000 === 0) {
        console.log(`  진행: ${insertedCount.toLocaleString()}개 삽입됨`);
      }
    }

    db.run('COMMIT');
    insertStmt.free();

    // VACUUM으로 크기 최적화
    console.log('🗜️ 데이터베이스 압축 중...');
    db.run('VACUUM');

    console.log(`✅ 삽입 완료: ${insertedCount.toLocaleString()}개`);

    // SQLite 파일 저장
    const outputPath = path.join(process.cwd(), 'public/data/col-species-optimized.db');
    const data = db.export();
    fs.writeFileSync(outputPath, data);

    db.close();

    // 크기 비교
    const originalSize = fs.statSync(jsonPath).size;
    const sqliteSize = fs.statSync(outputPath).size;

    console.log('\n📊 최적화된 변환 결과:');
    console.log(`  원본 JSON: ${(originalSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`  최적화 SQLite: ${(sqliteSize / 1024 / 1024).toFixed(2)} MB`);

    if (sqliteSize < originalSize) {
      console.log(`  ✅ 압축률: ${((1 - sqliteSize / originalSize) * 100).toFixed(1)}%`);
    } else {
      console.log(`  ⚠️ 크기 증가: ${((sqliteSize / originalSize - 1) * 100).toFixed(1)}%`);
    }

    console.log(`  출력 파일: ${outputPath}`);

  } catch (error) {
    console.error('❌ 변환 중 오류 발생:', error);
    process.exit(1);
  }
}

// 메인 실행
if (require.main === module) {
  convertJsonToSqliteOptimized();
}

module.exports = { convertJsonToSqliteOptimized };