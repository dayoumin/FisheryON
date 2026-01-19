const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Supabase 클라이언트 초기화
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Supabase 환경 변수가 설정되지 않았습니다.');
  console.error('SUPABASE_URL과 SUPABASE_ANON_KEY를 설정해주세요.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 배치 크기 설정
const BATCH_SIZE = 1000;

// 테이블 생성 SQL (처음 한 번만 실행)
const CREATE_TABLE_SQL = `
-- LPSN 데이터 테이블
CREATE TABLE IF NOT EXISTS lpsn_names (
  id SERIAL PRIMARY KEY,
  scientific_name TEXT UNIQUE NOT NULL,
  accepted_name TEXT,
  authority TEXT,
  type_strain TEXT,
  status TEXT,
  rank TEXT,
  year TEXT,
  reference TEXT,
  risk_group INTEGER,
  risk_notes TEXT,
  last_modified TIMESTAMP,
  domain TEXT,
  phylum TEXT,
  class TEXT,
  "order" TEXT,  -- order는 PostgreSQL 예약어
  family TEXT,
  genus TEXT,
  lpsn_url TEXT,
  record_no TEXT,
  record_link TEXT,
  synonyms JSONB DEFAULT '[]',
  processed_at TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_lpsn_scientific_name ON lpsn_names(scientific_name);
CREATE INDEX IF NOT EXISTS idx_lpsn_accepted_name ON lpsn_names(accepted_name);
CREATE INDEX IF NOT EXISTS idx_lpsn_risk_group ON lpsn_names(risk_group);
CREATE INDEX IF NOT EXISTS idx_lpsn_genus ON lpsn_names(genus);

-- 메타데이터 테이블
CREATE TABLE IF NOT EXISTS lpsn_metadata (
  id SERIAL PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  value TEXT,
  total_records INTEGER,
  processed_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT NOW()
);
`;

// 테이블 초기화
async function initializeTables() {
  try {
    console.log('테이블 초기화 중...');
    
    // SQL 실행
    const { error } = await supabase.rpc('exec_sql', { 
      sql: CREATE_TABLE_SQL 
    });
    
    if (error) {
      // RPC가 없는 경우 직접 테이블 존재 확인
      const { data, error: checkError } = await supabase
        .from('lpsn_names')
        .select('id')
        .limit(1);
      
      if (checkError && checkError.code === '42P01') {
        console.error('테이블이 존재하지 않습니다. Supabase 대시보드에서 직접 생성해주세요.');
        console.log('\n다음 SQL을 실행하세요:');
        console.log(CREATE_TABLE_SQL);
        return false;
      }
    }
    
    console.log('✓ 테이블 준비 완료');
    return true;
    
  } catch (error) {
    console.error('테이블 초기화 실패:', error);
    return false;
  }
}

// 데이터 업로드
async function uploadData(data) {
  const totalRecords = data.length;
  console.log(`\n총 ${totalRecords}개 레코드 업로드 시작`);
  
  let uploaded = 0;
  let errors = 0;
  
  // 배치 처리
  for (let i = 0; i < totalRecords; i += BATCH_SIZE) {
    const batch = data.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(totalRecords / BATCH_SIZE);
    
    console.log(`배치 ${batchNum}/${totalBatches} 처리 중...`);
    
    try {
      // upsert 사용 (중복 시 업데이트)
      const { data: result, error } = await supabase
        .from('lpsn_names')
        .upsert(batch, {
          onConflict: 'scientific_name',
          ignoreDuplicates: false
        });
      
      if (error) {
        console.error(`배치 ${batchNum} 오류:`, error);
        errors += batch.length;
      } else {
        uploaded += batch.length;
        console.log(`✓ 배치 ${batchNum} 완료`);
      }
      
    } catch (error) {
      console.error(`배치 ${batchNum} 실패:`, error);
      errors += batch.length;
    }
    
    // 진행률 표시
    const progress = Math.round((i + batch.length) / totalRecords * 100);
    console.log(`진행률: ${progress}%`);
  }
  
  return { uploaded, errors };
}

// 메타데이터 업로드
async function uploadMetadata(metadata, stats) {
  try {
    const metadataRecord = {
      key: 'data_version',
      value: metadata.data_version,
      total_records: stats.total_records,
      processed_at: metadata.processed_at,
      updated_at: new Date().toISOString()
    };
    
    // upsert로 기존 레코드 업데이트
    const { error } = await supabase
      .from('lpsn_metadata')
      .upsert([metadataRecord], {
        onConflict: 'key'
      });
    
    if (error) {
      console.error('메타데이터 업로드 실패:', error);
    } else {
      console.log(`✓ 메타데이터 업로드 완료 (데이터 기준일: ${metadata.data_version})`);
    }
    
  } catch (error) {
    console.error('메타데이터 처리 실패:', error);
  }
}

// 메인 함수
async function main() {
  const dataPath = path.join(__dirname, 'processed', 'lpsn_data.json');
  const statsPath = path.join(__dirname, 'processed', 'stats.json');
  const metadataPath = path.join(__dirname, 'processed', 'metadata.json');
  
  if (!fs.existsSync(dataPath)) {
    console.error('처리된 데이터 파일이 없습니다.');
    console.error('먼저 process-data.js를 실행하세요.');
    return;
  }
  
  // 테이블 초기화
  const tablesReady = await initializeTables();
  if (!tablesReady) {
    console.error('테이블 초기화 실패로 작업을 종료합니다.');
    process.exit(1);
  }
  
  // 데이터 로드
  console.log('데이터 로드 중...');
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const stats = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
  const metadata = fs.existsSync(metadataPath) 
    ? JSON.parse(fs.readFileSync(metadataPath, 'utf8'))
    : { data_version: new Date().toISOString().split('T')[0], processed_at: new Date().toISOString() };
  
  // 기존 데이터 삭제 옵션 (전체 교체)
  console.log('기존 데이터 처리 중...');
  const { error: deleteError } = await supabase
    .from('lpsn_names')
    .delete()
    .eq('id', -1); // 전량 삭제 비활성화: 일치 없음
  
  if (deleteError) {
    console.error('기존 데이터 삭제 실패:', deleteError);
  }
  
  // 데이터 업로드
  const { uploaded, errors } = await uploadData(data);
  
  // 결과 출력
  console.log('\n=== 업로드 완료 ===');
  console.log(`성공: ${uploaded}개`);
  console.log(`실패: ${errors}개`);
  
  // 메타데이터 업로드
  await uploadMetadata(metadata, stats);
  
  // GitHub Actions 출력 (GITHUB_OUTPUT 사용)
  const ghaOut = process.env.GITHUB_OUTPUT;
  try {
    if (ghaOut) {
      fs.appendFileSync(ghaOut, `upload_success=${errors === 0}\n`);
      fs.appendFileSync(ghaOut, `records_uploaded=${uploaded}\n`);
    } else {
      console.log(`upload_success=${errors === 0}`);
      console.log(`records_uploaded=${uploaded}`);
    }
  } catch (e) {
    console.warn('Failed to write GITHUB_OUTPUT:', e.message);
    console.log(`upload_success=${errors === 0}`);
    console.log(`records_uploaded=${uploaded}`);
  }
}

if (require.main === module) {
  main();
}

module.exports = { uploadData, initializeTables };
