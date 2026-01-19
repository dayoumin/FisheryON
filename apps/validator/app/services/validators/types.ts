import { ValidationResult } from "@/app/lib/types";

export interface LPSNCredentials {
  email?: string;
  password?: string;
}

export interface Validator {
  validate(
    scientificName: string,
    batchSize?: number,
    credentials?: LPSNCredentials
  ): Promise<Partial<ValidationResult>>;
  
  isSupported(): boolean;
}

export interface ValidatorConfig {
  apiUrl?: string;
  timeout?: number;
  maxRetries?: number;
  credentials?: LPSNCredentials;
}

// API 응답 타입들
export interface WoRMSRecord {
  AphiaID: number;
  scientificname: string;
  authority: string;
  status: string;
  valid_AphiaID?: number;
  valid_name?: string;
  kingdom?: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
  rank?: string;
  modified?: string;
  citation?: string;
  isMarine?: number;
  isBrackish?: number;
  isFreshwater?: number;
  isTerrestrial?: number;
  isExtinct?: number;
}

export interface COLUsage {
  id: string;
  name?: {
    scientificName: string;
    authorship?: string;
  };
  status?: string;
  accepted?: {
    id: string;
    name?: {
      scientificName: string;
      authorship?: string;
    };
    status?: string;
    scrutinizerDate?: string;
    modified?: string;
    created?: string;
  };
  acceptedName?: {
    id: string;
  };
  link?: string;
  scrutinizerDate?: string;
  modified?: string;
  created?: string;
}

export interface COLSearchResult {
  id: string;
  usage?: COLUsage;
  classification?: Array<{
    name: string;
    rank: string;
  }>;
}