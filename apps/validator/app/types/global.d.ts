/**
 * 전역 TypeScript 타입 정의
 *
 * any 타입 사용을 줄이기 위한 공통 타입들
 */

// Window 객체 확장
declare global {
  interface Window {
    lastApiResponse?: Response;
    electron?: {
      ipcRenderer: {
        send: (channel: string, data?: unknown) => void;
        on: (channel: string, func: (event: unknown, ...args: unknown[]) => void) => void;
        removeListener: (channel: string, func: (...args: unknown[]) => void) => void;
      };
    };
  }

  interface WindowEventMap {
    'apiCallComplete': Event;
    'openSettings': CustomEvent<{ tab?: string }>;
    'monitoring-changes': CustomEvent<{ count: number }>;
  }
}

// 공통 이벤트 타입
export type ChangeEvent<T = HTMLInputElement> = React.ChangeEvent<T>;
export type FormEvent<T = HTMLFormElement> = React.FormEvent<T>;
export type MouseEvent<T = HTMLElement> = React.MouseEvent<T>;
export type KeyboardEvent<T = HTMLElement> = React.KeyboardEvent<T>;

// API 응답 타입
export interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  success: boolean;
}

// 에러 타입
export interface AppError {
  message: string;
  code?: string;
  details?: unknown;
}

// 상태 타입
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

// 옵션 타입
export interface SelectOption {
  label: string;
  value: string;
}

// LocalStorage 헬퍼 타입
export interface StorageHelper<T = unknown> {
  get: () => T | null;
  set: (value: T) => void;
  remove: () => void;
}

// 비동기 액션 타입
export type AsyncAction<T = void> = () => Promise<T>;

// 콜백 타입
export type VoidCallback = () => void;
export type Callback<T = unknown> = (value: T) => void;
export type AsyncCallback<T = unknown> = (value: T) => Promise<void>;

// 유틸리티 타입
export type Nullable<T> = T | null;
export type Optional<T> = T | undefined;
export type Maybe<T> = T | null | undefined;

// 딥 파셜 타입
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

// 읽기 전용 딥 타입
export type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P];
};

export {};