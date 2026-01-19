const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function compareNames() {
  // 샘플 학명으로 비교
  const testNames = [
    'Balaenoptera physalus',  // 참고래
    'Paralichthys olivaceus', // 넙치
    'Pagrus major'            // 참돔
  ];

  console.log('=== NIBR vs MBRIS 국명 비교 ===\n');

  for (const name of testNames) {
    const nibr = await supabase
      .from('nibr_species')
      .select('korean_name, scientific_name')
      .eq('scientific_name', name)
      .maybeSingle();

    const mbris = await supabase
      .from('mbris_species')
      .select('korean_name, scientific_name')
      .eq('scientific_name', name)
      .maybeSingle();

    console.log(`학명: ${name}`);
    console.log(`  NIBR:  ${nibr.data?.korean_name || '없음'}`);
    console.log(`  MBRIS: ${mbris.data?.korean_name || '없음'}`);

    if (nibr.data?.korean_name && mbris.data?.korean_name) {
      if (nibr.data.korean_name !== mbris.data.korean_name) {
        console.log(`  ⚠️ 국명 불일치!`);
      } else {
        console.log(`  ✅ 국명 일치`);
      }
    } else if (!nibr.data && mbris.data) {
      console.log(`  📌 MBRIS에만 존재`);
    } else if (nibr.data && !mbris.data) {
      console.log(`  📌 NIBR에만 존재`);
    }
    console.log('');
  }
}

compareNames().catch(console.error);
