import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { LegalDataCollector, LegalSpecies } from '../../app/services/legalDataCollector';

// 환경 변수 로드
config({ path: '.env.local' });

// Supabase 클라이언트 초기화
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! // 서비스 역할 키 사용 (더 높은 권한)
);

export class LegalStatusUpdater {
  private legalDataCollector: LegalDataCollector;

  constructor() {
    this.legalDataCollector = new LegalDataCollector();
  }

  // 모든 법적 상태 정보 업데이트
  async updateAllLegalStatus(): Promise<void> {
    console.log('법적 상태 정보 전체 업데이트 시작...');
    
    try {
      let totalUpdated = 0;
      
      // 1. 멸종위기야생생물 정보 업데이트
      console.log('1. 멸종위기야생생물 정보 업데이트 시작...');
      const endangeredSpecies = await this.legalDataCollector.collectEndangeredSpecies();
      const endangeredUpdated = await this.updateDatabaseSpecies(endangeredSpecies);
      totalUpdated += endangeredUpdated;
      console.log(`멸종위기야생생물 정보 업데이트 완료: ${endangeredUpdated}개 종`);
      
      // 2. 국외반출승인대상종 정보 업데이트
      console.log('2. 국외반출승인대상종 정보 업데이트 시작...');
      const exportRestrictedSpecies = await this.legalDataCollector.collectExportRestrictedSpecies();
      const exportUpdated = await this.updateDatabaseSpecies(exportRestrictedSpecies);
      totalUpdated += exportUpdated;
      console.log(`국외반출승인대상종 정보 업데이트 완료: ${exportUpdated}개 종`);
      
      // 3. 해양보호대상생물 정보 업데이트
      console.log('3. 해양보호대상생물 정보 업데이트 시작...');
      const marineProtectedSpecies = await this.legalDataCollector.collectMarineProtectedSpecies();
      const marineUpdated = await this.updateDatabaseSpecies(marineProtectedSpecies);
      totalUpdated += marineUpdated;
      console.log(`해양보호대상생물 정보 업데이트 완료: ${marineUpdated}개 종`);
      
      console.log(`법적 상태 정보 전체 업데이트 완료: 총 ${totalUpdated}개 종 업데이트`);
      
      // 4. 업데이트 결과 요약 보고
      await this.generateUpdateReport({
        endangered: endangeredUpdated,
        exportRestricted: exportUpdated,
        marineProtected: marineUpdated,
        total: totalUpdated
      });
      
    } catch (error) {
      console.error('법적 상태 정보 전체 업데이트 실패:', error);
      throw error;
    }
  }

  // 특정 법적 상태 정보 업데이트
  async updateSpecificLegalStatus(lawType: string): Promise<number> {
    console.log(`${lawType} 법적 상태 정보 업데이트 시작...`);
    
    try {
      let speciesList: LegalSpecies[] = [];
      
      switch (lawType) {
        case 'endangered':
          speciesList = await this.legalDataCollector.collectEndangeredSpecies();
          break;
        case 'exportRestricted':
          speciesList = await this.legalDataCollector.collectExportRestrictedSpecies();
          break;
        case 'marineProtected':
          speciesList = await this.legalDataCollector.collectMarineProtectedSpecies();
          break;
        default:
          throw new Error(`지원하지 않는 법률 유형: ${lawType}`);
      }
      
      const updatedCount = await this.updateDatabaseSpecies(speciesList);
      console.log(`${lawType} 법적 상태 정보 업데이트 완료: ${updatedCount}개 종`);
      
      return updatedCount;
    } catch (error) {
      console.error(`${lawType} 법적 상태 정보 업데이트 실패:`, error);
      throw error;
    }
  }

  // 데이터베이스 종 정보 업데이트
  private async updateDatabaseSpecies(speciesList: LegalSpecies[]): Promise<number> {
    let updatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    
    console.log(`데이터베이스 업데이트 시작: ${speciesList.length}개 종`);
    
    // 진행률 표시를 위한 설정
    const totalSpecies = speciesList.length;
    const progressInterval = Math.max(1, Math.floor(totalSpecies / 10)); // 10% 간격으로 진행률 표시
    
    for (let i = 0; i < speciesList.length; i++) {
      const species = speciesList[i];
      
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
            legal_references: [species.source],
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
    
    console.log(`데이터베이스 업데이트 완료: 업데이트 ${updatedCount}개, 건너뜀 ${skippedCount}개, 오류 ${errorCount}개`);
    
    return updatedCount;
  }

  // 업데이트 결과 요약 보고 생성
  private async generateUpdateReport(results: {
    endangered: number;
    exportRestricted: number;
    marineProtected: number;
    total: number;
  }): Promise<void> {
    try {
      const reportData = {
        timestamp: new Date().toISOString(),
        results,
        summary: {
          totalUpdated: results.total,
          lawsUpdated: [
            results.endangered > 0 ? '멸종위기야생생물보호법' : null,
            results.exportRestricted > 0 ? '생물다양성보전법' : null,
            results.marineProtected > 0 ? '해양생태계 보전법' : null
          ].filter(Boolean)
        }
      };

      // 보고서를 테이블에 저장
      const { error: reportError } = await supabase
        .from('legal_update_reports')
        .insert(reportData);

      if (reportError) {
        console.error('업데이트 보고서 저장 실패:', reportError.message);
      } else {
        console.log('업데이트 보고서 저장 성공');
      }

      // 콘솔에 요약 보고서 출력
      console.log('\n===== 법적 상태 정보 업데이트 보고서 =====');
      console.log(`업데이트 시간: ${reportData.timestamp}`);
      console.log(`총 업데이트 종 수: ${reportData.summary.totalUpdated}`);
      console.log(`업데이트된 법률: ${reportData.summary.lawsUpdated.join(', ')}`);
      console.log('- 멸종위기야생생물: ' + results.endangered + '개 종');
      console.log('- 국외반출승인대상종: ' + results.exportRestricted + '개 종');
      console.log('- 해양보호대상생물: ' + results.marineProtected + '개 종');
      console.log('===============================================\n');
      
    } catch (error) {
      console.error('업데이트 보고서 생성 실패:', error);
    }
  }

  // 데이터 일치성 검증
  async validateDataConsistency(): Promise<void> {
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
      }

      const { data: exportRestrictedSpecies, error: exportError } = await supabase
        .from('nibr_species')
        .select('id, scientific_name, korean_name, export_restricted')
        .eq('export_restricted', true);
      
      if (exportError) {
        console.error('국외반출승인대상종 데이터 조회 실패:', exportError.message);
      } else {
        console.log(`국외반출승인대상종 데이터: ${exportRestrictedSpecies?.length || 0}개 종`);
      }

      const { data: marineProtectedSpecies, error: marineError } = await supabase
        .from('nibr_species')
        .select('id, scientific_name, korean_name, marine_protected')
        .eq('marine_protected', true);
      
      if (marineError) {
        console.error('해양보호대상생물 데이터 조회 실패:', marineError.message);
      } else {
        console.log(`해양보호대상생물 데이터: ${marineProtectedSpecies?.length || 0}개 종`);
      }

      // 2. 법적 상태 충돌 확인 (예: 멸종위기종이면서 외래종인 경우)
      const { data: conflictingSpecies, error: conflictError } = await supabase
        .from('nibr_species')
        .select('id, scientific_name, korean_name, endangered_species, invasive')
        .eq('endangered_species', true)
        .eq('invasive', true);
      
      if (conflictError) {
        console.error('충돌 데이터 조회 실패:', conflictError.message);
      } else if (conflictingSpecies && conflictingSpecies.length > 0) {
        console.log(`법적 상태 충돌 종: ${conflictingSpecies.length}개 종`);
        conflictingSpecies.forEach(species => {
          console.log(`- ${species.scientific_name} (${species.korean_name}): 멸종위기종이면서 외래종`);
        });
      } else {
        console.log('법적 상태 충돌 종 없음');
      }

      console.log('데이터 일치성 검증 완료');
    } catch (error) {
      console.error('데이터 일치성 검증 실패:', error);
      throw error;
    }
  }
}

// 스크립트 직접 실행 시
if (require.main === module) {
  const updater = new LegalStatusUpdater();
  
  // 명령줄 인수 처리
  const args = process.argv.slice(2);
  const lawType = args[0]; // 'endangered', 'exportRestricted', 'marineProtected' 또는 'all'
  
  if (!lawType || (lawType !== 'all' && !['endangered', 'exportRestricted', 'marineProtected'].includes(lawType))) {
    console.log('사용법: npm run update-legal-status [all|endangered|exportRestricted|marineProtected]');
    process.exit(1);
  }
  
  if (lawType === 'all') {
    // 전체 업데이트
    updater.updateAllLegalStatus()
      .then(() => {
        console.log('전체 법적 상태 정보 업데이트 완료');
        return updater.validateDataConsistency();
      })
      .then(() => {
        console.log('데이터 일치성 검증 완료');
        process.exit(0);
      })
      .catch((error) => {
        console.error('업데이트 실패:', error);
        process.exit(1);
      });
  } else {
    // 특정 법률 업데이트
    updater.updateSpecificLegalStatus(lawType)
      .then((updatedCount) => {
        console.log(`${lawType} 법적 상태 정보 업데이트 완료: ${updatedCount}개 종`);
        return updater.validateDataConsistency();
      })
      .then(() => {
        console.log('데이터 일치성 검증 완료');
        process.exit(0);
      })
      .catch((error) => {
        console.error('업데이트 실패:', error);
        process.exit(1);
      });
  }
}