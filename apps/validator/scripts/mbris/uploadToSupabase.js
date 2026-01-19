const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env.local') });

// Supabase 설정 (service_role 키 사용)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('❌ Supabase 환경 변수가 설정되지 않았습니다.');
    console.error('NEXT_PUBLIC_SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY를 .env.local에 설정하세요.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

/**
 * MBRIS 데이터를 Supabase에 업로드
 */
async function uploadMbrisData() {
    console.log('=== MBRIS 데이터 Supabase 업로드 시작 ===\n');

    // JSON 파일 로드
    const jsonPath = path.join(__dirname, 'data', 'mbris_species.json');

    if (!fs.existsSync(jsonPath)) {
        console.error(`❌ JSON 파일을 찾을 수 없습니다: ${jsonPath}`);
        console.error('먼저 convertToJson.js를 실행하세요.');
        return;
    }

    console.log(`✅ JSON 파일 로드: ${jsonPath}`);

    const rawData = fs.readFileSync(jsonPath, 'utf-8');
    const data = JSON.parse(rawData);

    console.log(`\n📊 데이터 정보:`);
    console.log(`  - 총 종 수: ${data.metadata.totalSpecies}`);
    console.log(`  - 해양기록종: ${data.metadata.marineSpecies}`);
    console.log(`  - 담수기록종: ${data.metadata.freshwaterSpecies}`);
    console.log(`  - 생성 날짜: ${data.metadata.createdAt}`);

    // 테이블 존재 확인
    console.log(`\n🔍 mbris_species 테이블 확인 중...`);

    const { data: testData, error: testError } = await supabase
        .from('mbris_species')
        .select('id')
        .limit(1);

    if (testError) {
        console.error('❌ 테이블을 찾을 수 없거나 접근할 수 없습니다.');
        console.error('에러:', testError.message);
        console.log('\n다음 단계를 먼저 수행하세요:');
        console.log('1. Supabase 대시보드 접속: https://supabase.com');
        console.log('2. SQL Editor 열기');
        console.log('3. supabase/migrations/20251020000001_create_mbris_species.sql 파일 실행');
        console.log('\n또는 CLI 사용:');
        console.log('  supabase migration up');
        return;
    }

    console.log('✅ 테이블 접근 가능');

    // 기존 데이터 삭제 여부 확인
    const { count: existingCount } = await supabase
        .from('mbris_species')
        .select('*', { count: 'exact', head: true });

    if (existingCount && existingCount > 0) {
        console.log(`\n⚠️  기존 데이터 ${existingCount}건이 존재합니다.`);
        console.log('기존 데이터를 삭제하고 새 데이터를 업로드합니다...');

        const { error: deleteError } = await supabase
            .from('mbris_species')
            .delete()
            .neq('id', 0); // 모든 행 삭제

        if (deleteError) {
            console.error('❌ 기존 데이터 삭제 실패:', deleteError.message);
            return;
        }

        console.log('✅ 기존 데이터 삭제 완료');
    }

    // 배치 업로드 (한 번에 1000개씩)
    const batchSize = 1000;
    const species = data.species;
    const totalBatches = Math.ceil(species.length / batchSize);

    console.log(`\n📤 데이터 업로드 시작 (배치 크기: ${batchSize})`);
    console.log(`  - 총 배치: ${totalBatches}`);

    let uploadedCount = 0;
    let errorCount = 0;

    for (let i = 0; i < totalBatches; i++) {
        const start = i * batchSize;
        const end = Math.min(start + batchSize, species.length);
        const batch = species.slice(start, end);

        console.log(`\n[배치 ${i + 1}/${totalBatches}] ${start + 1} ~ ${end} (${batch.length}건)`);

        const { data: inserted, error } = await supabase
            .from('mbris_species')
            .insert(batch)
            .select('id');

        if (error) {
            console.error(`  ❌ 업로드 실패:`, error.message);
            errorCount += batch.length;
        } else {
            uploadedCount += inserted.length;
            console.log(`  ✅ 업로드 성공: ${inserted.length}건`);
        }

        // 진행률 표시
        const progress = ((i + 1) / totalBatches * 100).toFixed(1);
        console.log(`  진행률: ${progress}%`);
    }

    console.log(`\n✅ 업로드 완료!`);
    console.log(`  - 성공: ${uploadedCount}건`);
    console.log(`  - 실패: ${errorCount}건`);

    // 최종 확인
    const { count: finalCount } = await supabase
        .from('mbris_species')
        .select('*', { count: 'exact', head: true });

    console.log(`  - 테이블 총 데이터: ${finalCount}건`);

    // 샘플 데이터 확인
    console.log(`\n📄 샘플 데이터 확인 (처음 3건):`);
    const { data: samples } = await supabase
        .from('mbris_species')
        .select('id, korean_name, scientific_name, record_type, genus, family')
        .limit(3);

    if (samples) {
        samples.forEach((sample, index) => {
            console.log(`\n[${index + 1}] ${sample.korean_name || '(국명 없음)'}`);
            console.log(`  학명: ${sample.scientific_name}`);
            console.log(`  속: ${sample.genus || 'N/A'}, 과: ${sample.family || 'N/A'}`);
            console.log(`  기록종: ${sample.record_type}`);
        });
    }

    console.log(`\n다음 단계:`);
    console.log(`  1. mbrisValidator.ts 구현`);
    console.log(`  2. 국명 데이터 소스 선택 설정 추가`);
    console.log(`  3. UI 통합`);
}

// 스크립트 실행
if (require.main === module) {
    uploadMbrisData().catch(error => {
        console.error('❌ 업로드 중 오류 발생:', error);
        process.exit(1);
    });
}

module.exports = { uploadMbrisData };
