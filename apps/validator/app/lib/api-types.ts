// API 응답 및 캐시 관련 타입 정의

export interface ApiError {
  error: string;
  message?: string;
  details?: Record<string, unknown>;
}

export interface CacheEntry<T = unknown> {
  result: T;
  timestamp: number;
}

export interface Classification {
  kingdom?: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
  species?: string;
  [key: string]: string | undefined;
}

export interface Synonym {
  name: string;
  authority?: string;
  status?: string;
  year?: string;
}

export interface DatabaseValidationResult {
  valid: boolean;
  acceptedName?: string;
  authority?: string;
  status?: string;
  link?: string;
  classification?: Classification;
  synonyms?: Synonym[];
  id?: string;
  url?: string;
  recordNumber?: string;
  lpsnId?: string;
}

export interface ParsedHtmlResult {
  acceptedName?: string;
  authority?: string;
  status?: string;
  classification?: Classification;
  synonyms?: Synonym[];
  link?: string;
}

export interface BatchSizeRisk {
  level: 'safe' | 'warning' | 'danger';
  message: string;
  details: string;
  itemCount: number;
  batchSize: number;
  estimatedTime: number;
  riskIcon: React.ComponentType<{ className?: string }>;
}

export type ChangeEvent<T = HTMLInputElement> = React.ChangeEvent<T>;
export type CheckedChangeEvent = boolean | 'indeterminate';