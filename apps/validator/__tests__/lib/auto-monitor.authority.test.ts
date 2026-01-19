/**
 * AutoMonitor - Authority 필드 깊은 비교 테스트
 *
 * authority 객체의 name 필드만 비교하여 정확한 변경 감지를 확인합니다.
 */

import { AutoMonitor } from '@/app/lib/auto-monitor';

describe('AutoMonitor - Authority 깊은 비교', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('authority.name이 변경되면 감지해야 함', () => {
    const oldResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: { name: 'Linnaeus, 1758' },
          database: 'col',
        },
      },
    ];

    const newResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: { name: 'Smith, 1950' }, // 변경됨
          database: 'col',
        },
      },
    ];

    const changes = AutoMonitor.detectChanges(oldResults, newResults);

    expect(changes).toHaveLength(1);
    expect(changes[0].field).toBe('authority');
    expect(changes[0].oldValue).toBe('Linnaeus, 1758');
    expect(changes[0].newValue).toBe('Smith, 1950');
    expect(changes[0].severity).toBe('info');
  });

  it('authority.name이 같으면 변경으로 감지하지 않아야 함', () => {
    const oldResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: { name: 'Linnaeus, 1758' },
          database: 'col',
        },
      },
    ];

    const newResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: { name: 'Linnaeus, 1758' }, // 동일
          database: 'col',
        },
      },
    ];

    const changes = AutoMonitor.detectChanges(oldResults, newResults);

    expect(changes).toHaveLength(0);
  });

  it('authority가 null에서 값으로 변경되면 감지해야 함', () => {
    const oldResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: undefined,
          database: 'col',
        },
      },
    ];

    const newResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: { name: 'Linnaeus, 1758' },
          database: 'col',
        },
      },
    ];

    const changes = AutoMonitor.detectChanges(oldResults, newResults);

    expect(changes).toHaveLength(1);
    expect(changes[0].field).toBe('authority');
    expect(changes[0].oldValue).toBe(null);
    expect(changes[0].newValue).toBe('Linnaeus, 1758');
  });

  it('authority가 값에서 null로 변경되면 감지해야 함', () => {
    const oldResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: { name: 'Linnaeus, 1758' },
          database: 'col',
        },
      },
    ];

    const newResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: undefined,
          database: 'col',
        },
      },
    ];

    const changes = AutoMonitor.detectChanges(oldResults, newResults);

    expect(changes).toHaveLength(1);
    expect(changes[0].field).toBe('authority');
    expect(changes[0].oldValue).toBe('Linnaeus, 1758');
    expect(changes[0].newValue).toBe(null);
  });

  it('다른 필드와 authority가 동시에 변경되면 모두 감지해야 함', () => {
    const oldResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: { name: 'Linnaeus, 1758' },
          database: 'col',
        },
      },
    ];

    const newResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: false, // 변경
          status: 'synonym', // 변경
          acceptedName: 'Homo neanderthalensis', // 변경
          authority: { name: 'Smith, 1950' }, // 변경
          database: 'col',
        },
      },
    ];

    const changes = AutoMonitor.detectChanges(oldResults, newResults);

    // isValid, status, acceptedName, authority = 4개 변경
    expect(changes).toHaveLength(4);

    const authorityChange = changes.find(c => c.field === 'authority');
    expect(authorityChange).toBeDefined();
    expect(authorityChange?.oldValue).toBe('Linnaeus, 1758');
    expect(authorityChange?.newValue).toBe('Smith, 1950');
  });

  it('authority 객체 참조가 달라도 name이 같으면 변경으로 감지하지 않아야 함', () => {
    const oldResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          authority: { name: 'Linnaeus, 1758' },
          database: 'col',
        },
      },
    ];

    const newResults = [
      {
        scientificName: 'Homo sapiens',
        timestamp: Date.now(),
        database: 'col',
        result: {
          original: 'Homo sapiens',
          scientificName: 'Homo sapiens',
          isValid: true,
          status: 'accepted',
          acceptedName: 'Homo sapiens',
          // 새로운 객체 인스턴스지만 name은 동일
          authority: { name: 'Linnaeus, 1758' },
          database: 'col',
        },
      },
    ];

    const changes = AutoMonitor.detectChanges(oldResults, newResults);

    // 객체 참조는 다르지만 name이 같으므로 변경 없음
    expect(changes).toHaveLength(0);
  });
});
