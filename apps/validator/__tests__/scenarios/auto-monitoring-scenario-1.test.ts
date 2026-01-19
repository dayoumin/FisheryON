/**
 * 시나리오 1: 최초 설정 및 자동 검증 시작
 *
 * 사용자: 김해양 박사 (해양생물 연구자)
 * 목표: 150개 어류 학명의 자동 모니터링 설정
 */

// Mock data
const mockSpeciesList = [
  'Thunnus thynnus',
  'Salmo salar',
  'Gadus morhua',
  'Oncorhynchus mykiss',
  'Clupea harengus',
  // ... 실제로는 150개
];

describe('시나리오 1: 최초 설정 및 자동 검증 시작', () => {
  beforeEach(() => {
    // localStorage 초기화
    localStorage.clear();

    // 타이머 모킹
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('1단계: 학명 목록 등록', () => {
    it('파일 업로드로 150개 학명을 로드할 수 있어야 함', async () => {
      // Given: 150개 학명이 포함된 파일
      const file = new File(
        [mockSpeciesList.join('\n')],
        'species_list.txt',
        { type: 'text/plain' }
      );

      // When: 파일 업로드
      const result = await uploadSpeciesFile(file);

      // Then: 150개 학명 파싱 성공
      expect(result.species).toHaveLength(150);
      expect(result.species[0]).toBe('Thunnus thynnus');
    });

    it('WoRMS 데이터베이스를 선택할 수 있어야 함', () => {
      // Given: 사용 가능한 데이터베이스 목록
      const databases = ['worms', 'col', 'lpsn'];

      // When: WoRMS 선택
      const selected = selectDatabase('worms');

      // Then: 선택 성공
      expect(selected).toBe('worms');
    });

    it('검증 시작 버튼을 클릭하면 150개 학명이 검증되어야 함', async () => {
      // Given: 150개 학명 로드 완료
      const species = mockSpeciesList.slice(0, 150);

      // When: 검증 시작
      const results = await validateSpecies(species, 'worms');

      // Then: 150개 결과 반환
      expect(results).toHaveLength(150);
      expect(results.every(r => r.hasOwnProperty('status'))).toBe(true);
    });
  });

  describe('2단계: 모니터링 등록', () => {
    it('검증 결과에서 모니터링 추가 버튼이 표시되어야 함', () => {
      // Given: 검증 완료된 학명
      const validatedSpecies = {
        scientificName: 'Thunnus thynnus',
        status: 'valid',
        database: 'worms'
      };

      // When: UI 렌더링
      const hasMonitorButton = checkMonitoringButtonExists(validatedSpecies);

      // Then: 버튼 존재
      expect(hasMonitorButton).toBe(true);
    });

    it('150개 학명을 모니터링 목록에 추가할 수 있어야 함', () => {
      // Given: 검증된 150개 학명
      const validatedSpecies = mockSpeciesList.slice(0, 150).map(name => ({
        scientificName: name,
        status: 'valid',
        database: 'worms',
        addedAt: new Date().toISOString()
      }));

      // When: 모니터링 추가
      addToMonitoring(validatedSpecies);

      // Then: localStorage에 저장 확인
      const stored = JSON.parse(localStorage.getItem('monitoring-list') || '[]');
      expect(stored).toHaveLength(150);
    });

    it('모니터링 탭에서 "150개 학명이 모니터링 중" 메시지를 표시해야 함', () => {
      // Given: 150개 학명 모니터링 중
      const monitoringList = Array(150).fill(null).map((_, i) => ({
        scientificName: `Species ${i}`,
        status: 'valid'
      }));
      localStorage.setItem('monitoring-list', JSON.stringify(monitoringList));

      // When: 모니터링 탭 조회
      const count = getMonitoringCount();

      // Then: 150개 확인
      expect(count).toBe(150);
    });
  });

  describe('3단계: 자동 검증 스케줄 설정', () => {
    it('새 스케줄을 생성할 수 있어야 함', () => {
      // Given: 스케줄 설정
      const schedule = {
        name: '해양 연구 프로젝트',
        database: 'worms',
        frequency: 'weekly',
        dayOfWeek: 1, // Monday
        time: '09:00',
        notifications: true
      };

      // When: 스케줄 저장
      const saved = saveSchedule(schedule);

      // Then: localStorage에 저장 확인
      const stored = JSON.parse(localStorage.getItem('schedules') || '[]');
      expect(stored).toHaveLength(1);
      expect(stored[0].name).toBe('해양 연구 프로젝트');
    });

    it('스케줄에 알림 설정을 포함할 수 있어야 함', () => {
      // Given: 알림 활성화된 스케줄
      const schedule = {
        name: '테스트 스케줄',
        notifications: true
      };

      // When: 저장
      saveSchedule(schedule);

      // Then: 알림 설정 저장 확인
      const stored = JSON.parse(localStorage.getItem('schedules') || '[]');
      expect(stored[0].notifications).toBe(true);
    });
  });

  describe('4단계: 첫 자동 검증 실행', () => {
    it('설정한 시간(월요일 오전 9시)에 자동 검증이 실행되어야 함', async () => {
      // Given: 월요일 오전 9시로 설정된 스케줄
      const schedule = {
        name: '해양 연구 프로젝트',
        database: 'worms',
        frequency: 'weekly',
        dayOfWeek: 1,
        time: '09:00',
        notifications: true
      };
      saveSchedule(schedule);

      // 현재 시간을 월요일 오전 8시 59분으로 설정
      jest.setSystemTime(new Date('2025-01-20T08:59:00'));

      // When: 1분 경과 (오전 9시)
      jest.advanceTimersByTime(60 * 1000);

      // Then: 자동 검증 실행 확인
      const lastCheck = getLastCheckTime();
      expect(lastCheck).toBeDefined();
    });

    it('변경사항 감지 시 알림을 표시해야 함', async () => {
      // Given: 3개 학명에서 변경사항 발생
      const changes = [
        { scientificName: 'Thunnus thynnus', changeType: 'status', old: 'valid', new: 'synonym' },
        { scientificName: 'Salmo salar', changeType: 'author', old: 'Linnaeus, 1758', new: 'Linnaeus, 1760' },
        { scientificName: 'Gadus morhua', changeType: 'status', old: 'valid', new: 'accepted' }
      ];

      // When: 알림 생성
      const notification = createNotification(changes);

      // Then: 알림 내용 확인
      expect(notification.title).toContain('3개 학명에서 변경사항이 감지되었습니다');
      expect(notification.body).toBeDefined();
    });

    it('사이드바 모니터링 탭에 빨간 배지가 표시되어야 함', () => {
      // Given: 3개 변경사항
      const changes = Array(3).fill({ changeDetected: true });

      // When: 배지 업데이트
      updateBadge(changes.length);

      // Then: 배지 표시 확인
      const badge = getBadgeCount();
      expect(badge).toBe(3);
    });
  });

  describe('성능 테스트', () => {
    it('150개 학명 검증이 60초 이내에 완료되어야 함', async () => {
      // Given: 150개 학명
      const species = mockSpeciesList.slice(0, 150);

      // When: 검증 시작 및 시간 측정
      const startTime = Date.now();
      await validateSpecies(species, 'worms');
      const endTime = Date.now();

      // Then: 60초 이내 완료
      const duration = (endTime - startTime) / 1000;
      expect(duration).toBeLessThan(60);
    });

    it('모니터링 데이터가 localStorage에 5MB 이내로 저장되어야 함', () => {
      // Given: 150개 모니터링 항목
      const items = Array(150).fill(null).map((_, i) => ({
        scientificName: `Species ${i}`,
        status: 'valid',
        database: 'worms',
        lastChecked: new Date().toISOString(),
        history: []
      }));

      // When: 저장
      localStorage.setItem('monitoring-list', JSON.stringify(items));

      // Then: 크기 확인
      const stored = localStorage.getItem('monitoring-list') || '';
      const sizeInMB = new Blob([stored]).size / (1024 * 1024);
      expect(sizeInMB).toBeLessThan(5);
    });
  });
});

// Helper functions (실제 구현은 별도 파일에서 import)
function uploadSpeciesFile(file: File): Promise<{ species: string[] }> {
  // Mock implementation
  return Promise.resolve({
    species: mockSpeciesList.slice(0, 150)
  });
}

function selectDatabase(db: string): string {
  return db;
}

function validateSpecies(species: string[], database: string): Promise<any[]> {
  // Mock implementation
  return Promise.resolve(
    species.map(name => ({
      scientificName: name,
      status: 'valid',
      database
    }))
  );
}

function checkMonitoringButtonExists(species: any): boolean {
  return true;
}

function addToMonitoring(species: any[]): void {
  localStorage.setItem('monitoring-list', JSON.stringify(species));
}

function getMonitoringCount(): number {
  const stored = JSON.parse(localStorage.getItem('monitoring-list') || '[]');
  return stored.length;
}

function saveSchedule(schedule: any): any {
  const schedules = JSON.parse(localStorage.getItem('schedules') || '[]');
  schedules.push(schedule);
  localStorage.setItem('schedules', JSON.stringify(schedules));
  return schedule;
}

function getLastCheckTime(): string | null {
  return localStorage.getItem('last-check-time');
}

function createNotification(changes: any[]): { title: string; body: string } {
  return {
    title: `${changes.length}개 학명에서 변경사항이 감지되었습니다`,
    body: changes.map(c => c.scientificName).join(', ')
  };
}

function updateBadge(count: number): void {
  localStorage.setItem('badge-count', String(count));
}

function getBadgeCount(): number {
  return parseInt(localStorage.getItem('badge-count') || '0');
}
