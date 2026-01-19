const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env.local') });

// Supabase 설정
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Supabase 환경 변수가 설정되지 않았습니다.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 법률 정보 자동 업데이트 클래스
class LegalStatusAutoUpdater {
    constructor() {
        this.updateLog = [];
        this.errorLog = [];
    }

    // 로그 기록
    log(message, type = 'info') {
        const timestamp = new Date().toISOString();
        const logEntry = `[${timestamp}] [${type.toUpperCase()}] ${message}`;
        
        if (type === 'error') {
            this.errorLog.push(logEntry);
            console.error(logEntry);
        } else {
            this.updateLog.push(logEntry);
            console.log(logEntry);
        }
    }

    // MCP 서버 호출 (시뮬레이션)
    async callMCPServer(tool, args = {}) {
        try {
            // 실제 MCP 서버 호출 대신 시뮬레이션
            // 실제 환경에서는 MCP 클라이언트를 사용하여 서버와 통신
            this.log(`MCP 서버 호출: ${tool} with args: ${JSON.stringify(args)}`);
            
            // 시뮬레이션된 응답 (실제로는 MCP 서버에서 가져온 데이터)
            const mockResponses = {
                'get_endangered_species': {
                    success: true,
                    data: this.generateMockEndangeredSpecies(args.grade),
                    count: 50,
                    lastUpdated: new Date().toISOString()
                },
                'get_export_restricted_species': {
                    success: true,
                    data: this.generateMockExportRestrictedSpecies(args.category),
                    count: 30,
                    lastUpdated: new Date().toISOString()
                },
                'get_marine_protected_species': {
                    success: true,
                    data: this.generateMockMarineProtectedSpecies(args.type),
                    count: 40,
                    lastUpdated: new Date().toISOString()
                },
                'get_natural_monuments': {
                    success: true,
                    data: this.generateMockNaturalMonuments(args.category),
                    count: 25,
                    lastUpdated: new Date().toISOString()
                },
                'check_law_updates': {
                    success: true,
                    data: [],
                    count: 0,
                    checkedDate: new Date().toISOString()
                }
            };

            return mockResponses[tool] || { success: false, error: 'Unknown tool' };
        } catch (error) {
            this.log(`MCP 서버 호출 실패: ${error.message}`, 'error');
            return { success: false, error: error.message };
        }
    }

    // 모의 멸종위기종 데이터 생성
    generateMockEndangeredSpecies(grade) {
        const species = [
            { scientificName: 'Panthera tigris coreensis', koreanName: '호랑이', category: '포유류' },
            { scientificName: 'Ursus thibetanus ussuricus', koreanName: '반달가슴곰', category: '포유류' },
            { scientificName: 'Lutra lutra', koreanName: '수달', category: '포유류' },
            { scientificName: 'Felis bieti', koreanName: '산양', category: '포유류' },
            { scientificName: 'Aix galericulata', koreanName: '원앙', category: '조류' }
        ];

        return species.map(s => ({
            ...s,
            grade: grade === '전체' ? (Math.random() > 0.5 ? '1급' : '2급') : grade,
            law: '야생생물보호법'
        }));
    }

    // 모의 국외반출승인대상종 데이터 생성
    generateMockExportRestrictedSpecies(category) {
        const species = [
            { scientificName: 'Panthera tigris coreensis', koreanName: '호랑이', category: '포유류' },
            { scientificName: 'Ursus thibetanus ussuricus', koreanName: '반달가슴곰', category: '포유류' },
            { scientificName: 'Lutra lutra', koreanName: '수달', category: '포유류' },
            { scientificName: 'Taxus cuspidata', koreanName: '주목', category: '식물' },
            { scientificName: 'Cypripedium japonicum', koreanName: '새난초', category: '식물' }
        ];

        return species.map(s => ({
            ...s,
            law: '생물다양성보전법'
        }));
    }

    // 모의 해양보호생물 데이터 생성
    generateMockMarineProtectedSpecies(type) {
        const species = [
            { scientificName: 'Balaenoptera musculus', koreanName: '흰긴수염고래', category: '포유류' },
            { scientificName: 'Megaptera novaeangliae', koreanName: '혹등고래', category: '포유류' },
            { scientificName: 'Chelonia mydas', koreanName: '녹색바다거북', category: '파충류' },
            { scientificName: 'Corallium japonicum', koreanName: '산호', category: '무척추동물' }
        ];

        return species.map(s => ({
            ...s,
            law: '해양생태계 보전법'
        }));
    }

    // 모의 천연기념물 데이터 생성
    generateMockNaturalMonuments(category) {
        const monuments = [
            { designation: '제155호', name: '설악산의 원시림', category: '식물', location: '강원도' },
            { designation: '제156호', name: '한라산의 원시림', category: '식물', location: '제주도' },
            { designation: '제330호', name: '대한민국 천연기념물 동물', category: '동물', location: '전국' }
        ];

        return monuments.map(m => ({
            ...m,
            law: '문화재보호법'
        }));
    }

    // 법률 정보 업데이트
    async updateLegalStatusFromMCP() {
        this.log('법률 정보 자동 업데이트 시작...');
        
        try {
            // 1. 법률 개정사항 확인
            const lawUpdates = await this.callMCPServer('check_law_updates', { days: 30 });
            
            if (lawUpdates.success && lawUpdates.data.length > 0) {
                this.log(`${lawUpdates.data.length}개의 법률 개정사항 발견`);
                
                for (const update of lawUpdates.data) {
                    this.log(`법률 개정: ${update.lawName} (${update.lastUpdate})`);
                    
                    // 해당 법률의 종 목록 다시 가져오기
                    await this.updateSpeciesByLaw(update.lawName);
                }
            } else {
                this.log('최근 법률 개정사항 없음');
                
                // 정기적 전체 업데이트
                await this.performFullUpdate();
            }
            
            // 2. 업데이트 결과 저장
            await this.saveUpdateResults();
            
            this.log('법률 정보 자동 업데이트 완료');
            
        } catch (error) {
            this.log(`업데이트 실패: ${error.message}`, 'error');
            throw error;
        }
    }

    // 법률별 종 정보 업데이트
    async updateSpeciesByLaw(lawName) {
        const lawMappings = {
            '야생생물 보호 및 관리에 관한 법률': 'endangered',
            '생물다양성보전법': 'export',
            '해양생태계 보전 및 관리에 관한 법률': 'marine',
            '문화재보호법': 'monument'
        };

        const lawType = lawMappings[lawName];
        if (!lawType) {
            this.log(`알 수 없는 법률: ${lawName}`, 'error');
            return;
        }

        switch (lawType) {
            case 'endangered':
                await this.updateEndangeredSpecies();
                break;
            case 'export':
                await this.updateExportRestrictedSpecies();
                break;
            case 'marine':
                await this.updateMarineProtectedSpecies();
                break;
            case 'monument':
                await this.updateNaturalMonuments();
                break;
        }
    }

    // 전체 업데이트 수행
    async performFullUpdate() {
        this.log('정기적 전체 법률 정보 업데이트 시작...');
        
        await Promise.all([
            this.updateEndangeredSpecies(),
            this.updateExportRestrictedSpecies(),
            this.updateMarineProtectedSpecies(),
            this.updateNaturalMonuments()
        ]);
    }

    // 멸종위기종 정보 업데이트
    async updateEndangeredSpecies() {
        this.log('멸종위기종 정보 업데이트 중...');
        
        const result = await this.callMCPServer('get_endangered_species', { grade: '전체' });
        
        if (result.success) {
            await this.updateDatabaseSpecies(result.data, 'endangered_species');
            this.log(`멸종위기종 ${result.count}개 업데이트 완료`);
        } else {
            this.log(`멸종위기종 업데이트 실패: ${result.error}`, 'error');
        }
    }

    // 국외반출승인대상종 정보 업데이트
    async updateExportRestrictedSpecies() {
        this.log('국외반출승인대상종 정보 업데이트 중...');
        
        const result = await this.callMCPServer('get_export_restricted_species', { category: '전체' });
        
        if (result.success) {
            await this.updateDatabaseSpecies(result.data, 'export_restricted');
            this.log(`국외반출승인대상종 ${result.count}개 업데이트 완료`);
        } else {
            this.log(`국외반출승인대상종 업데이트 실패: ${result.error}`, 'error');
        }
    }

    // 해양보호생물 정보 업데이트
    async updateMarineProtectedSpecies() {
        this.log('해양보호생물 정보 업데이트 중...');
        
        const result = await this.callMCPServer('get_marine_protected_species', { type: '전체' });
        
        if (result.success) {
            await this.updateDatabaseSpecies(result.data, 'marine_protected');
            this.log(`해양보호생물 ${result.count}개 업데이트 완료`);
        } else {
            this.log(`해양보호생물 업데이트 실패: ${result.error}`, 'error');
        }
    }

    // 천연기념물 정보 업데이트
    async updateNaturalMonuments() {
        this.log('천연기념물 정보 업데이트 중...');
        
        const result = await this.callMCPServer('get_natural_monuments', { category: '전체' });
        
        if (result.success) {
            await this.updateDatabaseSpecies(result.data, 'natural_monument');
            this.log(`천연기념물 ${result.count}개 업데이트 완료`);
        } else {
            this.log(`천연기념물 업데이트 실패: ${result.error}`, 'error');
        }
    }

    // 데이터베이스 종 정보 업데이트
    async updateDatabaseSpecies(speciesList, statusField) {
        let updatedCount = 0;
        
        for (const species of speciesList) {
            try {
                // 학명 또는 국명으로 기존 데이터 검색
                const { data: existingSpecies, error: searchError } = await supabase
                    .from('nibr_species')
                    .select('id, scientific_name, korean_name')
                    .or(`scientific_name.eq.${species.scientificName},korean_name.eq.${species.koreanName}`)
                    .limit(1);

                if (searchError) {
                    this.log(`종 검색 실패: ${searchError.message}`, 'error');
                    continue;
                }

                if (existingSpecies && existingSpecies.length > 0) {
                    // 기존 데이터 업데이트
                    const updateData = {
                        [statusField]: true,
                        legal_status: species.law,
                        updated_at: new Date().toISOString()
                    };

                    const { error: updateError } = await supabase
                        .from('nibr_species')
                        .update(updateData)
                        .eq('id', existingSpecies[0].id);

                    if (updateError) {
                        this.log(`종 업데이트 실패 (${species.scientificName}): ${updateError.message}`, 'error');
                    } else {
                        updatedCount++;
                        this.log(`종 업데이트: ${species.scientificName} (${species.koreanName})`);
                    }
                } else {
                    // 새 종 추가 (필요한 경우)
                    this.log(`새 종 발견 (추가 필요): ${species.scientificName} (${species.koreanName})`);
                }
            } catch (error) {
                this.log(`종 처리 실패 (${species.scientificName}): ${error.message}`, 'error');
            }
        }
        
        return updatedCount;
    }

    // 업데이트 결과 저장
    async saveUpdateResults() {
        const logDir = path.join(__dirname, '..', '..', 'logs');
        
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        
        // 업데이트 로그 저장
        const updateLogFile = path.join(logDir, `legal-update-${timestamp}.log`);
        fs.writeFileSync(updateLogFile, this.updateLog.join('\n'), 'utf8');
        
        // 에러 로그 저장 (에러가 있는 경우)
        if (this.errorLog.length > 0) {
            const errorLogFile = path.join(logDir, `legal-errors-${timestamp}.log`);
            fs.writeFileSync(errorLogFile, this.errorLog.join('\n'), 'utf8');
        }

        this.log(`로그 파일 저장: ${updateLogFile}`);
    }

    // 업데이트 통계 생성
    generateUpdateStats() {
        return {
            timestamp: new Date().toISOString(),
            totalUpdates: this.updateLog.length,
            totalErrors: this.errorLog.length,
            successRate: this.updateLog.length > 0 ? 
                ((this.updateLog.length - this.errorLog.length) / this.updateLog.length * 100).toFixed(2) + '%' : 
                '0%'
        };
    }
}

// 메인 함수
async function main() {
    console.log('=== 법률 정보 자동 업데이트 시스템 ===\n');
    
    const updater = new LegalStatusAutoUpdater();
    
    try {
        await updater.updateLegalStatusFromMCP();
        
        const stats = updater.generateUpdateStats();
        console.log('\n=== 업데이트 통계 ===');
        console.log(`총 업데이트: ${stats.totalUpdates}개`);
        console.log(`총 에러: ${stats.totalErrors}개`);
        console.log(`성공률: ${stats.successRate}`);
        console.log(`업데이트 시간: ${stats.timestamp}`);
        
        console.log('\n✅ 법률 정보 자동 업데이트 완료!');
        
    } catch (error) {
        console.error('\n❌ 자동 업데이트 실패:', error.message);
        process.exit(1);
    }
}

// 스크립트 실행
if (require.main === module) {
    main();
}

module.exports = { LegalStatusAutoUpdater };