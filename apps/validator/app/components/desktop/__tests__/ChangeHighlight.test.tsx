/**
 * ChangeHighlight 컴포넌트 테스트
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ChangeHighlight, { ChangeHighlightList } from '../ChangeHighlight';
import { StatusChange } from '@/app/types/monitoring';

describe('ChangeHighlight', () => {
  describe('getChangeSeverity 로직 테스트 (간접)', () => {
    it('valid → invalid 변경은 critical (빨간색) 표시', () => {
      const change: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'valid',
        newStatus: 'invalid',
        oldAcceptedName: 'Carex okamotoi',
        newAcceptedName: 'Carex okamotoi',
      };

      const { container } = render(<ChangeHighlight change={change} compact />);
      const element = container.querySelector('.border-red-500');
      expect(element).toBeInTheDocument();
    });

    it('valid → unaccepted 변경은 critical (빨간색) 표시', () => {
      const change: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'valid',
        newStatus: 'unaccepted',
        oldAcceptedName: 'Carex okamotoi',
        newAcceptedName: 'Carex okamotoi',
      };

      const { container } = render(<ChangeHighlight change={change} compact />);
      const element = container.querySelector('.border-red-500');
      expect(element).toBeInTheDocument();
    });

    it('accepted → synonym 변경은 critical (빨간색) 표시', () => {
      const change: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'valid',
        newStatus: 'synonym',
        oldAcceptedName: 'Carex okamotoi',
        newAcceptedName: 'Carex maximowiczii',
      };

      const { container } = render(<ChangeHighlight change={change} compact />);
      const element = container.querySelector('.border-red-500');
      expect(element).toBeInTheDocument();
    });

    it('invalid → valid 변경은 warning (노란색) 표시', () => {
      const change: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'invalid',
        newStatus: 'valid',
        oldAcceptedName: undefined,
        newAcceptedName: 'Carex okamotoi',
      };

      const { container } = render(<ChangeHighlight change={change} compact />);
      const element = container.querySelector('.border-yellow-500');
      expect(element).toBeInTheDocument();
    });

    it('acceptedName만 변경 (상태 동일)은 info (파란색) 표시', () => {
      const change: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'synonym',
        newStatus: 'synonym',
        oldAcceptedName: 'Carex maximowiczii',
        newAcceptedName: 'Carex ciliato-marginata',
      };

      const { container } = render(<ChangeHighlight change={change} compact />);
      const element = container.querySelector('.border-blue-500');
      expect(element).toBeInTheDocument();
    });
  });

  describe('compact 모드', () => {
    it('compact=true이면 간결한 표시', () => {
      const change: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'valid',
        newStatus: 'invalid',
        oldAcceptedName: 'Carex okamotoi',
        newAcceptedName: 'Carex okamotoi',
      };

      render(<ChangeHighlight change={change} compact />);

      // 상태 변경 표시
      expect(screen.getByText(/유효 → 무효/)).toBeInTheDocument();

      // 날짜 표시 (간단한 형식)
      expect(screen.getByText(/2025\. 1\. 15\./)).toBeInTheDocument();
    });

    it('acceptedName 변경도 compact 모드에서 표시', () => {
      const change: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'synonym',
        newStatus: 'synonym',
        oldAcceptedName: 'Carex maximowiczii',
        newAcceptedName: 'Carex ciliato-marginata',
      };

      render(<ChangeHighlight change={change} compact />);

      expect(screen.getByText(/Carex maximowiczii.*→.*Carex ciliato-marginata/)).toBeInTheDocument();
    });
  });

  describe('상세 모드 (compact=false)', () => {
    it('상세 정보를 모두 표시', () => {
      const change: StatusChange = {
        changedAt: '2025-01-15T14:30:00Z',
        oldStatus: 'valid',
        newStatus: 'synonym',
        oldAcceptedName: 'Carex okamotoi',
        newAcceptedName: 'Carex maximowiczii',
        oldRank: 'Species',
        newRank: 'Subspecies',
        description: '재분류됨: 아종으로 강등',
      };

      render(<ChangeHighlight change={change} compact={false} />);

      // 상태 변경
      expect(screen.getByText('상태:')).toBeInTheDocument();
      expect(screen.getByText('유효')).toBeInTheDocument();
      expect(screen.getByText('동의어')).toBeInTheDocument();

      // 승인명 변경
      expect(screen.getByText('승인명:')).toBeInTheDocument();
      expect(screen.getByText('Carex okamotoi')).toBeInTheDocument();
      expect(screen.getByText('Carex maximowiczii')).toBeInTheDocument();

      // Rank 변경
      expect(screen.getByText('분류:')).toBeInTheDocument();
      expect(screen.getByText('Species')).toBeInTheDocument();
      expect(screen.getByText('Subspecies')).toBeInTheDocument();

      // 설명
      expect(screen.getByText('재분류됨: 아종으로 강등')).toBeInTheDocument();
    });

    it('심각도 라벨 표시 (Critical, Warning, Info)', () => {
      const criticalChange: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'valid',
        newStatus: 'invalid',
      };

      const { rerender } = render(<ChangeHighlight change={criticalChange} compact={false} />);
      expect(screen.getByText('Critical')).toBeInTheDocument();

      const warningChange: StatusChange = {
        changedAt: '2025-01-15T10:00:00Z',
        oldStatus: 'pending',
        newStatus: 'valid',
      };

      rerender(<ChangeHighlight change={warningChange} compact={false} />);
      expect(screen.getByText('Warning')).toBeInTheDocument();
    });
  });

  describe('한글 라벨', () => {
    it('ValidationStatus를 한글로 변환', () => {
      const statuses: Array<[string, string]> = [
        ['valid', '유효'],
        ['invalid', '무효'],
        ['synonym', '동의어'],
        ['unaccepted', '미승인'],
        ['pending', '보류'],
      ];

      statuses.forEach(([status, label]) => {
        const change: StatusChange = {
          changedAt: '2025-01-15T10:00:00Z',
          oldStatus: 'pending',
          newStatus: status as StatusChange['newStatus'],
        };

        const { rerender } = render(<ChangeHighlight change={change} compact />);
        expect(screen.getByText(new RegExp(label))).toBeInTheDocument();
        rerender(<></>);
      });
    });
  });
});

describe('ChangeHighlightList', () => {
  const sampleChanges: StatusChange[] = [
    {
      changedAt: '2025-01-15T10:00:00Z',
      oldStatus: 'valid',
      newStatus: 'invalid',
      oldAcceptedName: 'Carex okamotoi',
      newAcceptedName: 'Carex okamotoi',
    },
    {
      changedAt: '2025-01-14T10:00:00Z',
      oldStatus: 'synonym',
      newStatus: 'synonym',
      oldAcceptedName: 'Carex maximowiczii',
      newAcceptedName: 'Carex ciliato-marginata',
    },
    {
      changedAt: '2025-01-13T10:00:00Z',
      oldStatus: 'pending',
      newStatus: 'valid',
    },
    {
      changedAt: '2025-01-12T10:00:00Z',
      oldStatus: 'invalid',
      newStatus: 'valid',
    },
  ];

  it('빈 배열이면 null 반환 (렌더링 안 함)', () => {
    const { container } = render(<ChangeHighlightList changes={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('변경 기록 개수 표시', () => {
    render(<ChangeHighlightList changes={sampleChanges} />);
    expect(screen.getByText('변경 기록 (4건)')).toBeInTheDocument();
  });

  it('maxItems 기본값 3개로 제한', () => {
    const { container } = render(<ChangeHighlightList changes={sampleChanges} />);

    // compact 모드 컴포넌트가 3개만 렌더링
    const compactItems = container.querySelectorAll('.border-l-4');
    expect(compactItems).toHaveLength(3);
  });

  it('maxItems보다 많으면 "외 N건 더보기" 표시', () => {
    render(<ChangeHighlightList changes={sampleChanges} maxItems={2} />);
    expect(screen.getByText('외 2건 더보기')).toBeInTheDocument();
  });

  it('maxItems와 같거나 적으면 "더보기" 표시 안 함', () => {
    render(<ChangeHighlightList changes={sampleChanges} maxItems={4} />);
    expect(screen.queryByText(/더보기/)).not.toBeInTheDocument();
  });

  it('모든 항목이 compact 모드로 렌더링', () => {
    render(<ChangeHighlightList changes={sampleChanges} maxItems={2} />);

    // 첫 번째 항목 확인
    expect(screen.getByText(/유효 → 무효/)).toBeInTheDocument();

    // 두 번째 항목 확인
    expect(screen.getByText(/Carex maximowiczii.*→.*Carex ciliato-marginata/)).toBeInTheDocument();
  });
});
