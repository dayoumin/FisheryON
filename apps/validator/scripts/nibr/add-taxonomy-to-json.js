/**
 * NIBR DB에서 taxonomy (Kingdom + Class) 정보를 추출하여
 * korean-names.json에 추가하는 스크립트
 *
 * 실행: node scripts/nibr/add-taxonomy-to-json.js
 */

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '../../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Error: Supabase credentials not found in .env file');
  console.error('Required: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function addTaxonomyToJson() {
  console.log('📖 Loading korean-names.json...');

  const jsonPath = path.join(__dirname, '../../public/data/korean-names.json');
  const koreanNamesData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

  const scientificNames = Object.keys(koreanNamesData.scientificToKorean);
  console.log(`✅ Found ${scientificNames.length} scientific names`);

  console.log('\n🔍 Fetching taxonomy data from NIBR database...');

  // 배치 크기 줄임 (네트워크 안정성 개선)
  const BATCH_SIZE = 100;
  const taxonomy = {};
  let processed = 0;
  let successCount = 0;

  for (let i = 0; i < scientificNames.length; i += BATCH_SIZE) {
    const batch = scientificNames.slice(i, i + BATCH_SIZE);

    // 재시도 로직 (최대 3번)
    let retries = 3;
    let data = null;
    let error = null;

    while (retries > 0) {
      const result = await supabase
        .from('nibr_species')
        .select('scientific_name, class')
        .in('scientific_name', batch);

      if (!result.error) {
        data = result.data;
        break;
      }

      error = result.error;
      retries--;
      if (retries > 0) {
        // 재시도 전 대기
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    if (error || !data) {
      console.error(`\n❌ Error fetching batch ${i}-${i + BATCH_SIZE} (skipped):`, error?.message || 'Unknown');
      processed += batch.length;
      continue;
    }

    // taxonomy 객체에 추가 (class만)
    data.forEach(row => {
      if (row.scientific_name && row.class) {
        taxonomy[row.scientific_name] = {
          class: row.class
        };
        successCount++;
      }
    });

    processed += batch.length;
    const progress = ((processed / scientificNames.length) * 100).toFixed(1);
    process.stdout.write(`\r⏳ Progress: ${processed}/${scientificNames.length} (${progress}%) | Found: ${successCount}`);
  }

  console.log('\n✅ Taxonomy data fetched');
  console.log(`📊 Total entries: ${Object.keys(taxonomy).length}`);

  // 통계
  const classCount = Object.values(taxonomy).filter(t => t.class).length;

  console.log('\n📈 Statistics:');
  console.log(`  - With Class data: ${classCount}`);
  console.log(`  - Without Class data: ${scientificNames.length - classCount}`);

  // korean-names.json에 추가
  console.log('\n💾 Adding taxonomy to korean-names.json...');

  koreanNamesData.taxonomy = taxonomy;
  koreanNamesData.metadata.taxonomyAdded = new Date().toISOString();
  koreanNamesData.metadata.taxonomyFields = ['class'];

  // 파일 저장
  const outputJson = JSON.stringify(koreanNamesData, null, 2);
  fs.writeFileSync(jsonPath, outputJson, 'utf8');

  // 파일 크기
  const stats_file = fs.statSync(jsonPath);
  const sizeMB = (stats_file.size / (1024 * 1024)).toFixed(2);

  console.log(`✅ File saved: ${jsonPath}`);
  console.log(`📦 File size: ${sizeMB} MB`);

  // 샘플 출력
  console.log('\n📋 Sample taxonomy data:');
  const sampleNames = Object.keys(taxonomy).slice(0, 5);
  sampleNames.forEach(name => {
    const tax = taxonomy[name];
    if (tax) {
      console.log(`  ${name}: ${tax.class || 'N/A'}`);
    }
  });

  console.log('\n✨ Done!');
}

addTaxonomyToJson().catch(err => {
  console.error('\n❌ Error:', err);
  process.exit(1);
});
