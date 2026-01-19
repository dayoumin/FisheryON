/**
 * MonitoringStorage - checkInterval 저장 로직 테스트
 * Issue: 사용자가 선택한 checkInterval이 무시되고 항상 'custom'으로 저장되는 버그 수정 검증
 */

import { MonitoringStorage } from '../monitoring-storage';
import { AddMonitoringRequest } from '@/app/types/monitoring';

// Tauri invoke 모킹
jest.mock('@tauri-apps/api/core', () => ({
  invoke: jest.fn(),
}));

const { invoke } = require('@tauri-apps/api/core');

describe('MonitoringStorage - checkInterval 저장', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('사용자 선택 checkInterval 보존', () => {
    it('daily 선택 시 daily로 저장', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const request: AddMonitoringRequest = {
        scientificName: 'Acanthaster planci',
        database: 'worms',
        checkInterval: 'daily',
      };

      const result = await MonitoringStorage.add(request);

      expect(result.checkInterval).toBe('daily');
      expect(result.customIntervalDays).toBeDefined(); // requiredIntervalDays로 설정됨
    });

    it('weekly 선택 시 weekly로 저장', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const request: AddMonitoringRequest = {
        scientificName: 'Carex kobomugi',
        database: 'worms',
        checkInterval: 'weekly',
      };

      const result = await MonitoringStorage.add(request);

      expect(result.checkInterval).toBe('weekly');
    });

    it('monthly 선택 시 monthly로 저장', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const request: AddMonitoringRequest = {
        scientificName: 'Pseudorasbora parva',
        database: 'worms',
        checkInterval: 'monthly',
      };

      const result = await MonitoringStorage.add(request);

      expect(result.checkInterval).toBe('monthly');
    });

    it('manual 선택 시 manual로 저장', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const request: AddMonitoringRequest = {
        scientificName: 'Lactobacillus acidophilus',
        database: 'lpsn',
        checkInterval: 'manual',
      };

      const result = await MonitoringStorage.add(request);

      expect(result.checkInterval).toBe('manual');
    });

    it('custom + customIntervalDays 지정 시 값 보존', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const request: AddMonitoringRequest = {
        scientificName: 'Escherichia coli',
        database: 'lpsn',
        checkInterval: 'custom',
        customIntervalDays: 15,
      };

      const result = await MonitoringStorage.add(request);

      expect(result.checkInterval).toBe('custom');
      expect(result.customIntervalDays).toBe(15);
    });
  });

  describe('기본값 처리', () => {
    it('checkInterval 미지정 시 weekly 기본값', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      // checkInterval을 명시적으로 생략하여 기본값 테스트
      const request = {
        scientificName: 'Default Test',
        database: 'worms' as const,
      };

      const result = await MonitoringStorage.add(request as AddMonitoringRequest);

      expect(result.checkInterval).toBe('weekly');
    });
  });

  describe('nextCheckAt 계산', () => {
    it('daily 선택 시 1일 후로 계산', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const now = new Date('2025-01-11T09:00:00.000Z');
      jest.useFakeTimers();
      jest.setSystemTime(now);

      const request: AddMonitoringRequest = {
        scientificName: 'Daily Test',
        database: 'worms',
        checkInterval: 'daily',
      };

      const result = await MonitoringStorage.add(request);

      // daily이므로 1일 후
      const expectedNextCheck = new Date('2025-01-12T09:00:00.000Z').toISOString();
      expect(result.nextCheckAt).toBe(expectedNextCheck);

      jest.useRealTimers();
    });

    it('weekly 선택 시 7일 후로 계산', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const now = new Date('2025-01-11T09:00:00.000Z');
      jest.useFakeTimers();
      jest.setSystemTime(now);

      const request: AddMonitoringRequest = {
        scientificName: 'Weekly Test',
        database: 'worms',
        checkInterval: 'weekly',
      };

      const result = await MonitoringStorage.add(request);

      // weekly이므로 7일 후
      const expectedNextCheck = new Date('2025-01-18T09:00:00.000Z').toISOString();
      expect(result.nextCheckAt).toBe(expectedNextCheck);

      jest.useRealTimers();
    });

    it('custom 선택 시 customIntervalDays만큼 후로 계산', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll()
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const now = new Date('2025-01-11T09:00:00.000Z');
      jest.useFakeTimers();
      jest.setSystemTime(now);

      const request: AddMonitoringRequest = {
        scientificName: 'Custom Test',
        database: 'worms',
        checkInterval: 'custom',
        customIntervalDays: 5,
      };

      const result = await MonitoringStorage.add(request);

      // custom 5일이므로 5일 후
      const expectedNextCheck = new Date('2025-01-16T09:00:00.000Z').toISOString();
      expect(result.nextCheckAt).toBe(expectedNextCheck);

      jest.useRealTimers();
    });
  });

  describe('점진적 제한 시스템과의 통합', () => {
    it('기존 항목 없을 때 1일 간격 권장 (무시하고 사용자 선택 우선)', async () => {
      invoke.mockResolvedValueOnce([]); // loadAll() → 빈 배열
      invoke.mockResolvedValueOnce(undefined); // add_monitoring_item()

      const request: AddMonitoringRequest = {
        scientificName: 'First Item',
        database: 'worms',
        checkInterval: 'weekly', // 사용자는 weekly 선택
      };

      const result = await MonitoringStorage.add(request);

      // 점진적 제한에서는 1일을 권장하지만, 사용자 선택(weekly)이 우선
      expect(result.checkInterval).toBe('weekly');
    });
  });
});
