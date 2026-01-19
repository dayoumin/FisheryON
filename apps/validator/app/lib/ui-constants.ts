// UI 관련 상수
export const MOBILE_BREAKPOINT = 768;

// 레이아웃 높이 상수
export const LAYOUT_HEIGHTS = {
  emptyState: 'min-h-[200px]', // 초기 상태 (검색/검증 전)
  mainContainer: 'min-h-[600px]', // 메인 컨테이너
} as const;

// 툴팁 메시지
export const TOOLTIP_MESSAGES = {
  species_status: {
    title: '생물종의 보호 상태를 나타냅니다',
    endemic: '고유종: 우리나라에만 서식하는 종',
    protected: '보호종: 법적으로 보호받는 종',
    invasive: '외래종: 외국에서 유입된 종'
  },
  lastModified: {
    noData: '변경일 정보가 제공되지 않습니다.',
    checkLink: '링크를 클릭하여 상세 정보를 확인하세요.',
    dbUpdate: '데이터베이스에서 마지막으로 업데이트된 날짜입니다.',
    detailInfo: '상세 정보는 링크를 클릭하여 확인하세요.'
  },
  nonMarine: {
    title: '비해양생물',
    message: 'WoRMS 웹사이트에서 이 생물을 보려면 상단 우측의 필터를 해제해야 합니다.'
  }
};

// 데이터베이스 정보
export const DATABASE_INFO = [
  {
    id: 'worms',
    name: 'WoRMS',
    shortName: 'WoRMS',
    description: '해양생물',
    icon: '🌊',
    subIcon: '🐠'
  },
  {
    id: 'lpsn',
    name: 'LPSN',
    shortName: 'LPSN',
    description: '원핵생물',
    icon: '🦠',
    subIcon: '🧫'
  },
  {
    id: 'col',
    name: 'CoL',
    shortName: 'CoL',
    description: '통합생물',
    icon: '🌍',
    subIcon: '🌿'
  }
];

// ARIA 레이블
export const ARIA_LABELS = {
  clearInput: '입력 내용 지우기',
  validate: '검증하기',
  search: '검색하기',
  copyToClipboard: '클립보드에 복사',
  selectAll: '모두 선택',
  toggleSelection: '선택 토글',
  retryValidation: '재검증',
  viewInDatabase: '데이터베이스에서 보기'
};

// 색상 토큰 시스템
export const COLORS = {
  // 버튼 색상
  button: {
    primary: {
      base: 'bg-blue-500',
      hover: 'hover:bg-blue-600',
      full: 'bg-blue-500 hover:bg-blue-600'
    },
    disabled: {
      base: 'bg-gray-300',
      cursor: 'cursor-not-allowed'
    },
    text: 'text-white'
  },

  // 드롭다운 색상
  dropdown: {
    container: {
      bg: 'bg-white dark:bg-gray-800',
      border: 'border-gray-300 dark:border-gray-600'
    },
    item: {
      hover: 'hover:bg-gray-100 dark:hover:bg-gray-700',
      selected: 'bg-gray-100 dark:bg-gray-700',
      text: 'text-gray-900 dark:text-gray-100',
      textSecondary: 'text-gray-500 dark:text-gray-400'
    },
    keyboardHint: {
      bg: 'bg-gray-50 dark:bg-gray-900',
      text: 'text-gray-500 dark:text-gray-400',
      border: 'border-t dark:border-gray-700'
    }
  }
};