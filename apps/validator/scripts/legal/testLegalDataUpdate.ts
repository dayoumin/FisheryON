import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';

// 환경 변수 로드
config({ path: '.env.local' });

// Supabase 클라이언트 초기화
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// 시뮬레이션 법적 생물 데이터
const simulationLegalData = [
  // 멸종위기야생생물 (시뮬레이션 데이터)
  {
    scientificName: 'Panthera tigris altaica',
    koreanName: '호랑이',
    statusField: 'endangered_species',
    law: '야생생물보호법',
    grade: '1급',
    category: '동물'
  },
  {
    scientificName: 'Ursus arctos',
    koreanName: '곰',
    statusField: 'endangered_species',
    law: '야생생물보호법',
    grade: '1급',
    category: '동물'
  },
  {
    scientificName: 'Lutra lutra',
    koreanName: '수달',
    statusField: 'endangered_species',
    law: '야생생물보호법',
    grade: '2급',
    category: '동물'
  },
  {
    scientificName: 'Ailurus fulgens',
    koreanName: '레서판다',
    statusField: 'endangered_species',
    law: '야생생물보호법',
    grade: '2급',
    category: '동물'
  },
  
  // 국외반출승인대상생물자원 (시뮬레이션 데이터)
  {
    scientificName: 'Panax ginseng',
    koreanName: '인삼',
    statusField: 'export_restricted',
    law: '생물다양성보전법',
    category: '식물'
  },
  {
    scientificName: 'Ginseng radix',
    koreanName: '인삼근',
    statusField: 'export_restricted',
    law: '생물다양성보전법',
    category: '식물'
  },
  
  // 해양보호대상생물 (시뮬레이션 데이터)
  {
    scientificName: 'Caretta caretta',
    koreanName: '북방바다거북',
    statusField: 'marine_protected',
    law: '해양생태계 보전법',
    category: '동물'
  },
  {
    scientificName: 'Dermochelys coriacea',
    koreanName: '장수거북',
    statusField: 'marine_protected',
    law: '해양생태계 보전법',
    category: '동물'
  },
  
  // 천연기념물 (시뮬레이션 데이터)
  {
    scientificName: 'Megalurus pryeri',
    koreanName: '끈끈이쑥새',
    statusField: 'natural_monument',
    law: '문화재보호법',
    category: '동물'
  },
  {
    scientificName: 'Ailuropoda melanoleuca',
    koreanName: '자이언트판다',
    statusField: 'natural_monument',
    law: '문화재보호법',
    category: '동물'
  }
];

// 데이터베이스 종 정보 업데이트
async function updateDatabaseSpeciesWithSimulationData(): Promise<number> {
  let updatedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;
  
  console.log(`시뮬레이션 데이터로 데이터베이스 업데이트 시작: ${simulationLegalData.length}개 종`);
  
  // 진행률 표시를 위한 설정
  const totalSpecies = simulationLegalData.length;
  const progressInterval = Math.max(1, Math.floor(totalSpecies / 10)); // 10% 간격으로 진행률 표시
  
  for (let i = 0; i < simulationLegalData.length; i++) {
    const species = simulationLegalData[i];
    
    try {
      // 진행률 표시
      if (i % progressInterval === 0 || i === totalSpecies - 1) {
        const progress = Math.round((i / totalSpecies) * 100);
        console.log(`진행률: ${progress}% (${i + 1}/${totalSpecies}) - 업데이트: ${updatedCount}, 건너뜀: ${skippedCount}, 오류: ${errorCount}`);
      }
      
      // 학명 또는 국명으로 기존 데이터 검색
      const { data: existingSpecies, error: searchError } = await supabase
        .from('nibr_species')
        .select('id, scientific_name, korean_name')
        .or(`scientific_name.eq.${species.scientificName},korean_name.eq.${species.koreanName}`)
        .limit(1);

      if (searchError) {
        console.error(`종 검색 실패 (${species.scientificName}): ${searchError.message}`);
        errorCount++;
        continue;
      }

      if (existingSpecies && existingSpecies.length > 0) {
        // 기존 데이터 업데이트
        const updateData: Record<string, unknown> = {
          [species.statusField]: true,
          legal_status: species.law,
          legal_references: [`시뮬레이션 데이터 - ${species.law}`],
          updated_at: new Date().toISOString()
        };

        // 추가 정보가 있는 경우 업데이트
        if (species.grade) {
          updateData.endangered_grade = species.grade;
        }
        
        if (species.category) {
          updateData.category = species.category;
        }

        const { error: updateError } = await supabase
          .from('nibr_species')
          .update(updateData)
          .eq('id', existingSpecies[0].id);

        if (updateError) {
          console.error(`종 업데이트 실패 (${species.scientificName}): ${updateError.message}`);
          errorCount++;
        } else {
          updatedCount++;
          console.log(`종 업데이트 성공: ${species.scientificName} (${species.koreanName}) - ${species.law} (${species.statusField})`);
        }
      } else {
        // 일치하는 종이 없는 경우
        console.log(`일치하는 종 없음: ${species.scientificName} (${species.koreanName})`);
        skippedCount++;
      }
    } catch (error) {
      console.error(`종 처리 실패 (${species.scientificName}):`, error);
      errorCount++;
    }
  }
  
  console.log(`시뮬레이션 데이터로 데이터베이스 업데이트 완료: 업데이트 ${updatedCount}개, 건너뜀 ${skippedCount}개, 오류 ${errorCount}개`);
  
  return updatedCount;
}

// 데이터 일치성 검증
async function validateDataConsistency(): Promise<void> {
  console.log('데이터 일치성 검증 시작...');
  
  try {
    // 1. 법적 상태가 true인 종 수 확인
    const { data: endangeredSpecies, error: endangeredError } = await supabase
      .from('nibr_species')
      .select('id, scientific_name, korean_name, endangered_species')
      .eq('endangered_species', true);
    
    if (endangeredError) {
      console.error('멸종위기종 데이터 조회 실패:', endangeredError.message);
    } else {
      console.log(`멸종위기종 데이터: ${endangeredSpecies?.length || 0}개 종`);
      if (endangeredSpecies && endangeredSpecies.length > 0) {
        endangeredSpecies.forEach(species => {
          console.log(`- ${species.scientific_name} (${species.korean_name})`);
        });
      }
    }

    const { data: exportRestrictedSpecies, error: exportError } = await supabase
      .from('nibr_species')
      .select('id, scientific_name, korean_name, export_restricted')
      .eq('export_restricted', true);
    
    if (exportError) {
      console.error('국외반출승인대상종 데이터 조회 실패:', exportError.message);
    } else {
      console.log(`국외반출승인대상종 데이터: ${exportRestrictedSpecies?.length || 0}개 종`);
      if (exportRestrictedSpecies && exportRestrictedSpecies.length > 0) {
        exportRestrictedSpecies.forEach(species => {
          console.log(`- ${species.scientific_name} (${species.korean_name})`);
        });
      }
    }

    const { data: marineProtectedSpecies, error: marineError } = await supabase
      .from('nibr_species')
      .select('id, scientific_name, korean_name, marine_protected')
      .eq('marine_protected', true);
    
    if (marineError) {
      console.error('해양보호대상생물 데이터 조회 실패:', marineError.message);
    } else {
      console.log(`해양보호대상생물 데이터: ${marineProtectedSpecies?.length || 0}개 종`);
      if (marineProtectedSpecies && marineProtectedSpecies.length > 0) {
        marineProtectedSpecies.forEach(species => {
          console.log(`- ${species.scientific_name} (${species.korean_name})`);
        });
      }
    }

    const { data: naturalMonumentSpecies, error: monumentError } = await supabase
      .from('nibr_species')
      .select('id, scientific_name, korean_name, natural_monument')
      .eq('natural_monument', true);
    
    if (monumentError) {
      console.error('천연기념물 데이터 조회 실패:', monumentError.message);
    } else {
      console.log(`천연기념물 데이터: ${naturalMonumentSpecies?.length || 0}개 종`);
      if (naturalMonumentSpecies && naturalMonumentSpecies.length > 0) {
        naturalMonumentSpecies.forEach(species => {
          console.log(`- ${species.scientific_name} (${species.korean_name})`);
        });
      }
    }

    console.log('데이터 일치성 검증 완료');
  } catch (error) {
    console.error('데이터 일치성 검증 실패:', error);
    throw error;
  }
}

// 메인 함수
async function main() {
  console.log('법적 상태 정보 시뮬레이션 업데이트 시작...');
  
  try {
    // 시뮬레이션 데이터로 업데이트
    const updatedCount = await updateDatabaseSpeciesWithSimulationData();
    
    console.log(`시뮬레이션 데이터 업데이트 완료: ${updatedCount}개 종`);
    
    // 데이터 일치성 검증
    await validateDataConsistency();
    
    console.log('법적 상태 정보 시뮬레이션 업데이트 완료');
  } catch (error) {
    console.error('시뮬레이션 업데이트 실패:', error);
    process.exit(1);
  }
}

// 스크립트 직접 실행 시
if (require.main === module) {
  main();
}

export { updateDatabaseSpeciesWithSimulationData, validateDataConsistency };
