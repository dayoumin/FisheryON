/**
 * Docling 파싱 결과를 Supabase에 업로드하는 스크립트
 *
 * 목적: 사람이 검토/수정한 별표 데이터를 NIBR 데이터베이스에 반영
 *
 * 사용법:
 *   node scripts/legal/upload_docling_results.js --dry-run    # 테스트 (실제 업데이트 안함)
 *   node scripts/legal/upload_docling_results.js              # 실제 업데이트
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// === 설정 ===
const DRY_RUN = process.argv.includes('--dry-run');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

// 파싱 결과 파일 목록
const PARSED_FILES = [
  {
    metaFile: 'data/legal/야생생물보호법_별표1-meta.json',
    dataFile: 'data/legal/야생생물보호법_별표1-clean.json', // 사람이 검토/수정한 파일
    legalCategory: 'endangered_i'
  },
  {
    metaFile: 'data/legal/야생생물보호법_별표2-meta.json',
    dataFile: 'data/legal/야생생물보호법_별표2-clean.json',
    legalCategory: 'endangered_ii'
  },
  {
    metaFile: 'data/legal/생물다양성보전법_별표1_농림축산-meta.json',
    dataFile: 'data/legal/생물다양성보전법_별표1_농림축산-clean.json',
    legalCategory: 'export_restricted',
    department: '농림축산식품부'
  },
  {
    metaFile: 'data/legal/생물다양성보전법_별표1_환경부-meta.json',
    dataFile: 'data/legal/생물다양성보전법_별표1_환경부-clean.json',
    legalCategory: 'export_restricted',
    department: '환경부'
  },
  {
    metaFile: 'data/legal/생물다양성보전법_별표1_해양수산-meta.json',
    dataFile: 'data/legal/생물다양성보전법_별표1_해양수산-clean.json',
    legalCategory: 'export_restricted',
    department: '해양수산부'
  },
  {
    metaFile: 'data/legal/생물다양성보전법_별표1_산림청-meta.json',
    dataFile: 'data/legal/생물다양성보전법_별표1_산림청-clean.json',
    legalCategory: 'export_restricted',
    department: '산림청'
  },
  {
    metaFile: 'data/legal/해양생태계보전법_별표1-meta.json',
    dataFile: 'data/legal/해양생태계보전법_별표1-clean.json',
    legalCategory: 'marine_protected'
  }
];

/**
 * 학명 정규화 (강화 버전)
 * - HTML 태그 제거
 * - 저자명 제거
 * - 대소문자 정규화
 * - 공백 정리
 * - 특수문자 처리
 */
function normalizeScientificName(name) {
  if (!name) return '';

  // 1. HTML 태그 제거 (<i>, <em>, <b> 등)
  name = name.replace(/<[^>]+>/g, '');

  // 2. 괄호와 저자명 제거
  // 예: "Carex (L.) Lam." → "Carex"
  // 예: "Naemorhedus caudatus (Milne-Edwards, 1867)" → "Naemorhedus caudatus"
  name = name.replace(/\([^)]*\)/g, '');

  // 3. 저자명 패턴 제거 (대문자로 시작하는 성씨)
  // 예: "Panthera tigris Linnaeus" → "Panthera tigris"
  // 주의: 3단어 이상일 때만 (속명 + 종소명 + 저자)
  const parts = name.trim().split(/\s+/);
  let cleanParts = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];

    // subsp., var., f., forma 등 랭크 키워드는 유지
    if (['subsp.', 'var.', 'f.', 'forma', 'subspecies', 'variety'].includes(part.toLowerCase())) {
      cleanParts.push(part);
      continue;
    }

    // 첫 두 단어는 무조건 유지 (속명 + 종소명)
    if (i < 2) {
      cleanParts.push(part);
      continue;
    }

    // 세 번째 이후: 소문자로 시작하면 유지 (아종명), 대문자면 저자명으로 간주하여 제거
    if (part.charAt(0) === part.charAt(0).toLowerCase()) {
      cleanParts.push(part);
    } else {
      // 저자명으로 간주, 이후 모든 부분 제거
      break;
    }
  }

  // 4. 공백 정리
  name = cleanParts.join(' ').trim().replace(/\s+/g, ' ');

  // 5. 대소문자 정규화
  const finalParts = name.split(' ');
  if (finalParts.length > 0) {
    // 속명: 첫 글자 대문자, 나머지 소문자
    finalParts[0] = finalParts[0].charAt(0).toUpperCase() + finalParts[0].slice(1).toLowerCase();
  }
  if (finalParts.length > 1) {
    // 종소명: 전부 소문자
    finalParts[1] = finalParts[1].toLowerCase();
  }
  if (finalParts.length > 2) {
    // 아종명: 전부 소문자
    finalParts[2] = finalParts[2].toLowerCase();
  }

  // 6. 특수문자 정리 (하이픈, 공백 외)
  name = finalParts.join(' ').replace(/[^\w\s-]/g, '');

  return name.trim();
}

/**
 * NIBR 데이터베이스에서 종 찾기
 */
async function findSpecies(koreanName, scientificName) {
  // 학명으로 먼저 검색
  if (scientificName) {
    const normalized = normalizeScientificName(scientificName);
    const { data, error } = await supabase
      .from('nibr_species')
      .select('id, korean_name, scientific_name')
      .eq('scientific_name', normalized)
      .limit(1);

    if (data && data.length > 0) {
      return data[0];
    }
  }

  // 국명으로 검색
  if (koreanName) {
    const { data, error } = await supabase
      .from('nibr_species')
      .select('id, korean_name, scientific_name')
      .eq('korean_name', koreanName)
      .limit(1);

    if (data && data.length > 0) {
      return data[0];
    }
  }

  return null;
}

/**
 * 법적 상태 업데이트 (기존 데이터와 병합)
 */
async function updateLegalStatus(speciesId, metadata, legalCategory) {
  // 1. 기존 데이터 읽기
  const { data: existing, error: fetchError } = await supabase
    .from('nibr_species')
    .select('legal_status, legal_references, endangered_species, endangered_species_grade, export_restricted, marine_protected, wildlife_protection')
    .eq('id', speciesId)
    .single();

  if (fetchError) {
    return { success: false, error: fetchError };
  }

  // 2. 법적 참조 병합 (중복 제거)
  const newReference = `${metadata.law} ${metadata.table} (${metadata.description})`;
  const existingRefs = existing?.legal_references || [];
  const mergedRefs = [...new Set([...existingRefs, newReference])];

  // 3. legal_status 병합 (여러 법률이 적용될 수 있음)
  const existingStatus = existing?.legal_status || '';
  let mergedStatus = existingStatus;

  if (!existingStatus.includes(metadata.law)) {
    mergedStatus = existingStatus
      ? `${existingStatus}; ${metadata.law}`
      : metadata.law;
  }

  // 4. 업데이트할 내용 구성
  const updates = {
    legal_status: mergedStatus,
    legal_references: mergedRefs
  };

  // 5. 카테고리별 플래그 설정 (기존 true 값 유지)
  if (legalCategory === 'endangered_i') {
    updates.endangered_species = true;
    updates.endangered_species_grade = 'I';  // I급 명시
  } else if (legalCategory === 'endangered_ii') {
    updates.endangered_species = true;
    updates.endangered_species_grade = 'II';  // II급 명시
  } else if (legalCategory === 'export_restricted') {
    updates.export_restricted = true;
  } else if (legalCategory === 'marine_protected') {
    updates.marine_protected = true;
  } else if (legalCategory === 'wildlife_protection') {
    updates.wildlife_protection = true;
  }

  if (DRY_RUN) {
    console.log(`  [DRY-RUN] 기존 데이터:`, {
      legal_status: existingStatus,
      legal_references: existingRefs
    });
    console.log(`  [DRY-RUN] 업데이트할 내용:`, updates);
    return { success: true };
  }

  // 6. 실제 업데이트
  const { error } = await supabase
    .from('nibr_species')
    .update(updates)
    .eq('id', speciesId);

  if (error) {
    return { success: false, error };
  }

  return { success: true };
}

/**
 * 파일 처리
 */
async function processFile(fileConfig) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`처리 중: ${fileConfig.metaFile}`);
  console.log('='.repeat(60));

  // 메타데이터 로드
  if (!fs.existsSync(fileConfig.metaFile)) {
    console.log(`  ⚠️  메타 파일 없음: ${fileConfig.metaFile}`);
    return { processed: 0, updated: 0, notFound: 0 };
  }

  const metadata = JSON.parse(
    fs.readFileSync(fileConfig.metaFile, 'utf8')
  );

  console.log(`  법률: ${metadata.law}`);
  console.log(`  별표: ${metadata.table} (${metadata.description})`);

  // 데이터 파일 로드
  if (!fs.existsSync(fileConfig.dataFile)) {
    console.log(`  ⚠️  데이터 파일 없음: ${fileConfig.dataFile}`);
    console.log(`  → Docling 파싱 결과를 검토/수정 후 이 파일 생성 필요`);
    return { processed: 0, updated: 0, notFound: 0 };
  }

  const species = JSON.parse(
    fs.readFileSync(fileConfig.dataFile, 'utf8')
  );

  console.log(`  총 종 수: ${species.length}개\n`);

  let processed = 0;
  let updated = 0;
  let notFound = 0;

  for (const item of species) {
    processed++;

    const found = await findSpecies(item.koreanName, item.scientificName);

    if (found) {
      console.log(`  [${processed}/${species.length}] ✅ ${item.koreanName} (${item.scientificName})`);
      console.log(`      → NIBR ID: ${found.id}`);

      const result = await updateLegalStatus(found.id, metadata, fileConfig.legalCategory);

      if (result.success) {
        updated++;
        console.log(`      → 업데이트 완료`);
      } else {
        console.log(`      → ❌ 업데이트 실패: ${result.error?.message}`);
      }
    } else {
      notFound++;
      console.log(`  [${processed}/${species.length}] ⚠️  ${item.koreanName} (${item.scientificName})`);
      console.log(`      → NIBR 데이터베이스에서 찾을 수 없음`);
    }
  }

  return { processed, updated, notFound };
}

/**
 * 메인 함수
 */
async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('Docling 파싱 결과 업로드');
  if (DRY_RUN) {
    console.log('🔍 DRY-RUN 모드 (실제 업데이트 안함)');
  } else {
    console.log('⚠️  실제 업데이트 모드');
  }
  console.log('='.repeat(60));

  // 환경 변수 확인
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('\n❌ Supabase 환경 변수가 설정되지 않았습니다.');
    console.error('   NEXT_PUBLIC_SUPABASE_URL');
    console.error('   SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  // 전체 통계
  let totalProcessed = 0;
  let totalUpdated = 0;
  let totalNotFound = 0;

  // 각 파일 처리
  for (const fileConfig of PARSED_FILES) {
    const result = await processFile(fileConfig);
    totalProcessed += result.processed;
    totalUpdated += result.updated;
    totalNotFound += result.notFound;
  }

  // 결과 요약
  console.log('\n' + '='.repeat(60));
  console.log('업로드 결과 요약');
  console.log('='.repeat(60));
  console.log(`✅ 처리한 종: ${totalProcessed}개`);
  console.log(`✅ 업데이트된 종: ${totalUpdated}개`);
  console.log(`⚠️  매칭 실패: ${totalNotFound}개`);

  if (DRY_RUN) {
    console.log('\n💡 실제 업데이트를 하려면:');
    console.log('   node scripts/legal/upload_docling_results.js');
  } else {
    console.log('\n✅ 업데이트 완료!');
  }

  console.log('='.repeat(60) + '\n');
}

// 실행
if (require.main === module) {
  main().catch(error => {
    console.error('\n❌ 예외 발생:', error);
    process.exit(1);
  });
}

module.exports = {
  normalizeScientificName,
  findSpecies,
  updateLegalStatus
};
