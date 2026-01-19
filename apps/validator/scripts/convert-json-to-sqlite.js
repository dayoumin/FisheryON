#!/usr/bin/env node

/**
 * CoL JSON 인덱스를 SQLite 데이터베이스로 변환하는 스크립트
 * 45MB JSON → 15-20MB SQLite 변환
 */

const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

async function convertJsonToSqlite() {
  console.log('🔄 CoL JSON → SQLite 변환 시작...');

  try {
    // SQL.js 초기화
    const SQL = await initSqlJs();
    const db = new SQL.Database();

    // 테이블 생성
    console.log('📊 데이터베이스 스키마 생성...');
    db.run(`
      CREATE TABLE species (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        genus TEXT NOT NULL,
        species_name TEXT NOT NULL,
        search_key TEXT NOT NULL
      );
    `);

    // 인덱스 생성 (검색 성능 최적화)
    db.run('CREATE INDEX idx_name ON species(name COLLATE NOCASE);');
    db.run('CREATE INDEX idx_search_key ON species(search_key);');
    db.run('CREATE INDEX idx_genus ON species(genus COLLATE NOCASE);');
    db.run('CREATE INDEX idx_species_name ON species(species_name COLLATE NOCASE);');

    // JSON 데이터 로드
    console.log('📁 JSON 데이터 로드 중...');
    const jsonPath = path.join(process.cwd(), 'public/data/col-typo-index.json');
    const jsonData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

    console.log(`📊 메타데이터: ${jsonData.metadata.totalSpecies.toLocaleString()}개 학명, ${jsonData.metadata.totalKeys.toLocaleString()}개 키`);

    // 중복 제거를 위한 Set
    const uniqueSpecies = new Set();

    // 모든 학명 수집
    console.log('🔍 학명 수집 중...');
    for (const [searchKey, speciesList] of Object.entries(jsonData.index)) {
      for (const speciesName of speciesList) {
        uniqueSpecies.add(speciesName);
      }
    }

    console.log(`✅ 유니크 학명 수: ${uniqueSpecies.size.toLocaleString()}개`);

    // 데이터 삽입 준비
    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO species (name, genus, species_name, search_key)
      VALUES (?, ?, ?, ?)
    `);

    // 검색 키 생성 함수 (기존 로직과 동일)
    function generateSearchKey(scientificName) {
      const parts = scientificName.trim().split(/\s+/);
      if (parts.length < 2) return null;

      const genus = parts[0];
      const species = parts[1];

      if (genus.length < 3 || species.length < 3) return null;

      return genus.substring(0, 3).toLowerCase() +
             species.substring(species.length - 3).toLowerCase();
    }

    // 배치 삽입 시작
    console.log('💾 데이터베이스에 삽입 중...');
    let insertedCount = 0;
    let skippedCount = 0;

    db.run('BEGIN TRANSACTION');

    for (const speciesName of uniqueSpecies) {
      const parts = speciesName.trim().split(/\s+/);

      if (parts.length >= 2) {
        const genus = parts[0];
        const species = parts[1];
        const searchKey = generateSearchKey(speciesName);

        if (searchKey) {
          try {
            insertStmt.run([speciesName, genus, species, searchKey]);
            insertedCount++;
          } catch (error) {
            // 중복 또는 기타 오류 시 스킵
            skippedCount++;
          }
        } else {
          skippedCount++;
        }
      } else {
        skippedCount++;
      }

      // 진행 상황 표시
      if ((insertedCount + skippedCount) % 50000 === 0) {
        console.log(`  진행: ${(insertedCount + skippedCount).toLocaleString()}개 처리됨`);
      }
    }

    db.run('COMMIT');
    insertStmt.free();

    console.log(`✅ 삽입 완료: ${insertedCount.toLocaleString()}개 삽입, ${skippedCount.toLocaleString()}개 스킵`);

    // 통계 정보
    const stats = db.exec('SELECT COUNT(*) as total FROM species')[0];
    console.log(`📊 최종 DB 레코드 수: ${stats.values[0][0].toLocaleString()}개`);

    // SQLite 파일 저장
    const outputPath = path.join(process.cwd(), 'public/data/col-species.db');
    const data = db.export();
    fs.writeFileSync(outputPath, data);

    db.close();

    // 파일 크기 비교
    const originalSize = fs.statSync(jsonPath).size;
    const sqliteSize = fs.statSync(outputPath).size;

    console.log('\n📊 변환 결과:');
    console.log(`  원본 JSON: ${(originalSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`  SQLite DB: ${(sqliteSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`  압축률: ${((1 - sqliteSize / originalSize) * 100).toFixed(1)}%`);
    console.log(`  출력 파일: ${outputPath}`);

    console.log('\n🎯 다음 단계: useTypoDetection Hook을 SQL.js로 전환');

  } catch (error) {
    console.error('❌ 변환 중 오류 발생:', error);
    process.exit(1);
  }
}

// 메인 실행
if (require.main === module) {
  convertJsonToSqlite();
}

module.exports = { convertJsonToSqlite };