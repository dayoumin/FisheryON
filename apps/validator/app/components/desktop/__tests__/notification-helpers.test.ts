/**
 * 알림 헬퍼 함수 테스트
 * DesktopLayout.tsx의 extractNotificationData 함수를 테스트합니다.
 */

import { ChangeDetection } from '@/app/lib/auto-monitor';

/**
 * 변경사항 배열에서 학명과 요약 정보 추출 (알림용)
 * NOTE: 이 함수는 DesktopLayout.tsx에 정의되어 있으며, 여기서는 테스트를 위해 복사합니다.
 */
function extractNotificationData(changes: ChangeDetection[]): {
  scientificNames: string[];
  changeSummary: string[];
} {
  // 학명 추출 (중복 제거)
  const uniqueNames = Array.from(new Set(changes.map(c => c.scientificName)));

  // 변경 요약 생성 (최대 3개)
  const summaries = changes.slice(0, 3).map(change => {
    const fieldLabel = {
      status: '상태',
      acceptedName: '정명',
      authority: '명명자',
      isValid: '유효성',
    }[change.field];

    const oldVal = typeof change.oldValue === 'boolean'
      ? (change.oldValue ? '유효' : '무효')
      : (change.oldValue || '없음');
    const newVal = typeof change.newValue === 'boolean'
      ? (change.newValue ? '유효' : '무효')
      : (change.newValue || '없음');

    return `• ${change.scientificName} (${change.database}): ${fieldLabel} ${oldVal} → ${newVal}`;
  });

  return {
    scientificNames: uniqueNames,
    changeSummary: summaries,
  };
}

describe('extractNotificationData', () => {
  describe('학명 추출 (중복 제거)', () => {
    it('단일 변경사항에서 학명 1개 추출', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'isValid',
          oldValue: true,
          newValue: false,
          severity: 'critical',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      expect(result.scientificNames).toEqual(['Carex okamotoi']);
    });

    it('동일 학명의 여러 변경사항에서 중복 제거', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'isValid',
          oldValue: true,
          newValue: false,
          severity: 'critical',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'status',
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'critical',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      expect(result.scientificNames).toEqual(['Carex okamotoi']);
    });

    it('다른 학명들의 변경사항에서 모두 추출', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'isValid',
          oldValue: true,
          newValue: false,
          severity: 'critical',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Carex maximowiczii',
          database: 'worms',
          field: 'acceptedName',
          oldValue: null,
          newValue: 'Carex ciliato-marginata',
          severity: 'warning',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Escherichia coli',
          database: 'lpsn',
          field: 'authority',
          oldValue: '(Migula 1895)',
          newValue: '(Migula 1895) Castellani and Chalmers 1919',
          severity: 'info',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      expect(result.scientificNames).toEqual([
        'Carex okamotoi',
        'Carex maximowiczii',
        'Escherichia coli',
      ]);
    });

    it('동일 학명의 다른 DB 변경도 중복으로 처리 (학명만 비교)', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'isValid',
          oldValue: true,
          newValue: false,
          severity: 'critical',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Carex okamotoi',
          database: 'worms',
          field: 'status',
          oldValue: 'accepted',
          newValue: 'unaccepted',
          severity: 'critical',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      // 학명만 중복 제거 (DB는 무시)
      expect(result.scientificNames).toEqual(['Carex okamotoi']);
    });
  });

  describe('변경 요약 생성', () => {
    it('isValid 변경 (boolean) - 한글 변환', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'isValid',
          oldValue: true,
          newValue: false,
          severity: 'critical',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      expect(result.changeSummary).toEqual([
        '• Carex okamotoi (col): 유효성 유효 → 무효',
      ]);
    });

    it('status 변경 (string)', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Carex okamotoi',
          database: 'worms',
          field: 'status',
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'critical',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      expect(result.changeSummary).toEqual([
        '• Carex okamotoi (worms): 상태 accepted → synonym',
      ]);
    });

    it('acceptedName 변경 (null → string)', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'acceptedName',
          oldValue: null,
          newValue: 'Carex maximowiczii',
          severity: 'warning',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      expect(result.changeSummary).toEqual([
        '• Carex okamotoi (col): 정명 없음 → Carex maximowiczii',
      ]);
    });

    it('authority 변경', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Escherichia coli',
          database: 'lpsn',
          field: 'authority',
          oldValue: '(Migula 1895)',
          newValue: '(Migula 1895) Castellani and Chalmers 1919',
          severity: 'info',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      expect(result.changeSummary).toEqual([
        '• Escherichia coli (lpsn): 명명자 (Migula 1895) → (Migula 1895) Castellani and Chalmers 1919',
      ]);
    });

    it('최대 3개 항목만 요약에 포함', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Species 1',
          database: 'col',
          field: 'isValid',
          oldValue: true,
          newValue: false,
          severity: 'critical',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 2',
          database: 'worms',
          field: 'status',
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'critical',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 3',
          database: 'lpsn',
          field: 'authority',
          oldValue: 'Author 1',
          newValue: 'Author 2',
          severity: 'info',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 4',
          database: 'col',
          field: 'acceptedName',
          oldValue: null,
          newValue: 'Species 4 accepted',
          severity: 'warning',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Species 5',
          database: 'worms',
          field: 'isValid',
          oldValue: false,
          newValue: true,
          severity: 'info',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);
      expect(result.changeSummary).toHaveLength(3);
      expect(result.changeSummary[0]).toContain('Species 1');
      expect(result.changeSummary[1]).toContain('Species 2');
      expect(result.changeSummary[2]).toContain('Species 3');
    });

    it('빈 배열이면 빈 요약 반환', () => {
      const result = extractNotificationData([]);
      expect(result.scientificNames).toEqual([]);
      expect(result.changeSummary).toEqual([]);
    });
  });

  describe('필드 라벨 매핑', () => {
    const fields: Array<[ChangeDetection['field'], string]> = [
      ['status', '상태'],
      ['acceptedName', '정명'],
      ['authority', '명명자'],
      ['isValid', '유효성'],
    ];

    fields.forEach(([field, label]) => {
      it(`${field} → ${label}`, () => {
        const changes: ChangeDetection[] = [
          {
            scientificName: 'Test species',
            database: 'col',
            field,
            oldValue: 'old',
            newValue: 'new',
            severity: 'info',
            timestamp: Date.now(),
          },
        ];

        const result = extractNotificationData(changes);
        expect(result.changeSummary[0]).toContain(label);
      });
    });
  });

  describe('통합 시나리오', () => {
    it('실제 사용 예시: 3개 학명, 5개 변경사항', () => {
      const changes: ChangeDetection[] = [
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'isValid',
          oldValue: true,
          newValue: false,
          severity: 'critical',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Carex okamotoi',
          database: 'col',
          field: 'status',
          oldValue: 'accepted',
          newValue: 'synonym',
          severity: 'critical',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Carex maximowiczii',
          database: 'worms',
          field: 'acceptedName',
          oldValue: null,
          newValue: 'Carex ciliato-marginata',
          severity: 'warning',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Escherichia coli',
          database: 'lpsn',
          field: 'authority',
          oldValue: '(Migula 1895)',
          newValue: '(Migula 1895) Castellani and Chalmers 1919',
          severity: 'info',
          timestamp: Date.now(),
        },
        {
          scientificName: 'Escherichia coli',
          database: 'lpsn',
          field: 'isValid',
          oldValue: true,
          newValue: true,
          severity: 'info',
          timestamp: Date.now(),
        },
      ];

      const result = extractNotificationData(changes);

      // 학명: 3개 (중복 제거)
      expect(result.scientificNames).toEqual([
        'Carex okamotoi',
        'Carex maximowiczii',
        'Escherichia coli',
      ]);

      // 요약: 최대 3개
      expect(result.changeSummary).toHaveLength(3);
      expect(result.changeSummary[0]).toBe('• Carex okamotoi (col): 유효성 유효 → 무효');
      expect(result.changeSummary[1]).toBe('• Carex okamotoi (col): 상태 accepted → synonym');
      expect(result.changeSummary[2]).toBe('• Carex maximowiczii (worms): 정명 없음 → Carex ciliato-marginata');
    });
  });
});
