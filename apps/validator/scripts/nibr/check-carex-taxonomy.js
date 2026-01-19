const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://ofspmylvvhbsgmeyrupv.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9mc3BteWx2dmhic2dtZXlydXB2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjU3ODIyMzksImV4cCI6MjA0MTM1ODIzOX0.MwFPaR-kEP8gMj-XPJDXPEHyg_RfJZaFa59Ik1x9SQ4';

const supabase = createClient(supabaseUrl, supabaseKey);

async function analyzeCarex() {
  console.log('Fetching Carex species from NIBR database...');

  const { data, error } = await supabase
    .from('nibr_species')
    .select('scientific_name, kingdom, phylum, class_name, order_name, family')
    .ilike('scientific_name', 'Carex %')
    .limit(1000);

  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log('\nTotal Carex species:', data.length);

  // 분류군별 통계
  const byKingdom = {};
  const byClass = {};
  const byFamily = {};

  data.forEach(row => {
    const kingdom = row.kingdom || 'Unknown';
    const className = row.class_name || 'Unknown';
    const family = row.family || 'Unknown';

    byKingdom[kingdom] = (byKingdom[kingdom] || 0) + 1;
    byClass[className] = (byClass[className] || 0) + 1;
    byFamily[family] = (byFamily[family] || 0) + 1;
  });

  console.log('\n=== Kingdom 분류 ===');
  Object.entries(byKingdom).forEach(([k, v]) => {
    console.log(`  ${k}: ${v}종`);
  });

  console.log('\n=== Class 분류 ===');
  Object.entries(byClass).forEach(([k, v]) => {
    console.log(`  ${k}: ${v}종`);
  });

  console.log('\n=== Family 분류 ===');
  Object.entries(byFamily).forEach(([k, v]) => {
    console.log(`  ${k}: ${v}종`);
  });

  // 샘플 데이터
  console.log('\n=== 샘플 (첫 3개) ===');
  data.slice(0, 3).forEach(row => {
    console.log(`${row.scientific_name}`);
    console.log(`  Kingdom: ${row.kingdom}, Phylum: ${row.phylum}, Class: ${row.class_name}`);
    console.log(`  Order: ${row.order_name}, Family: ${row.family}`);
  });

  console.log('\n=== 파일 크기 예상 ===');
  console.log(`현재 korean-names.json: ~3MB`);
  console.log(`Kingdom만 추가: +${Math.round(42718 * 10 / 1024)}KB (~${Math.round(3 + 42718 * 10 / 1024 / 1024)}MB)`);
  console.log(`Kingdom + Class: +${Math.round(42718 * 25 / 1024)}KB (~${Math.round(3 + 42718 * 25 / 1024 / 1024)}MB)`);
  console.log(`Kingdom + Class + Family: +${Math.round(42718 * 40 / 1024)}KB (~${Math.round(3 + 42718 * 40 / 1024 / 1024)}MB)`);
}

analyzeCarex();
