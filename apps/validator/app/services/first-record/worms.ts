/**
 * WoRMS API를 통한 이명(synonym) 추출
 */

import { fetchWithRetry, delay, InputValidator } from './utils';
import { WORMS_API } from '@/app/config/external-apis';

// WoRMS API 응답 타입
interface WormsApiRecord {
  AphiaID: number;
  scientificname: string;
  authority: string;
  status: string;
  valid_AphiaID?: number;
}

interface WormsSynonymApiRecord {
  AphiaID: number;
  scientificname: string;
  authority: string;
  status: string;
}

export interface WormsSynonym {
  name: string;
  author: string;
  year: number | null;
  status: string;
  aphiaId: number;
}

export interface SynonymExtractionResult {
  success: boolean;
  inputName: string;
  acceptedName: string | null;
  aphiaId: number | null;
  synonyms: WormsSynonym[];
  error?: string;
}

async function fetchWormsRecord(scientificName: string): Promise<WormsApiRecord | null> {
  const encodedName = encodeURIComponent(scientificName);
  const url = `${WORMS_API.BASE_URL}/AphiaRecordsByMatchNames?scientificnames[]=${encodedName}&marine_only=false`;

  try {
    const response = await fetchWithRetry(url, {
      headers: { 'Accept': 'application/json' }
    });

    if (response.status === 204) return null;
    if (!response.ok) throw new Error(`WoRMS API error: ${response.status}`);

    const text = await response.text();
    if (!text || text.trim() === '') return null;

    const data = JSON.parse(text);
    if (!Array.isArray(data) || !data[0] || !Array.isArray(data[0])) return null;

    const records = data[0] as WormsApiRecord[];
    const normalizedInput = scientificName.toLowerCase().trim();
    const exactMatch = records.find(r =>
      r.scientificname.toLowerCase().trim() === normalizedInput
    );

    return exactMatch || records[0] || null;
  } catch (error) {
    console.error('WoRMS record fetch error:', error);
    throw error;
  }
}

async function fetchSynonyms(aphiaId: number): Promise<WormsSynonymApiRecord[]> {
  const url = `${WORMS_API.BASE_URL}/AphiaSynonymsByAphiaID/${aphiaId}`;

  try {
    const response = await fetchWithRetry(url, {
      headers: { 'Accept': 'application/json' }
    });

    if (response.status === 204 || !response.ok) return [];

    const text = await response.text();
    if (!text || text.trim() === '') return [];

    const data = JSON.parse(text);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('WoRMS synonyms fetch error:', error);
    return [];
  }
}

async function fetchRecordById(aphiaId: number): Promise<WormsApiRecord | null> {
  const url = `${WORMS_API.BASE_URL}/AphiaRecordByAphiaID/${aphiaId}`;

  try {
    const response = await fetchWithRetry(url, {
      headers: { 'Accept': 'application/json' }
    });

    if (response.status === 204 || !response.ok) return null;

    const text = await response.text();
    if (!text || text.trim() === '') return null;

    return JSON.parse(text) as WormsApiRecord;
  } catch (error) {
    console.error('WoRMS record by ID fetch error:', error);
    return null;
  }
}

function extractYearFromAuthority(authority: string): number | null {
  if (!authority) return null;
  const match = authority.match(/(\d{4})/);
  return match ? parseInt(match[1], 10) : null;
}

export async function extractSynonyms(scientificName: string): Promise<SynonymExtractionResult> {
  const validation = InputValidator.validateScientificName(scientificName);
  const searchName = validation.sanitized;

  const result: SynonymExtractionResult = {
    success: false,
    inputName: scientificName,
    acceptedName: null,
    aphiaId: null,
    synonyms: []
  };

  if (!validation.isValid) {
    result.error = validation.warnings.join(', ') || '유효하지 않은 학명입니다';
    return result;
  }

  try {
    const record = await fetchWormsRecord(searchName);

    if (!record) {
      result.error = 'WoRMS에서 해당 학명을 찾을 수 없습니다';
      return result;
    }

    let validRecord = record;
    let validAphiaId = record.AphiaID;

    if (record.status !== 'accepted' && record.valid_AphiaID) {
      validAphiaId = record.valid_AphiaID;
      const fetchedValid = await fetchRecordById(record.valid_AphiaID);
      if (fetchedValid) {
        validRecord = fetchedValid;
      }
      await delay(200);
    }

    result.aphiaId = validAphiaId;
    result.acceptedName = validRecord.scientificname;

    await delay(200);
    const synonymsData = await fetchSynonyms(validAphiaId);

    result.synonyms = synonymsData.map(syn => ({
      name: syn.scientificname,
      author: syn.authority,
      year: extractYearFromAuthority(syn.authority),
      status: syn.status,
      aphiaId: syn.AphiaID
    }));

    // 유효 학명도 이명 목록에 추가
    const acceptedSynonym: WormsSynonym = {
      name: validRecord.scientificname,
      author: validRecord.authority,
      year: extractYearFromAuthority(validRecord.authority),
      status: 'accepted',
      aphiaId: validRecord.AphiaID
    };

    if (!result.synonyms.find(s => s.aphiaId === acceptedSynonym.aphiaId)) {
      result.synonyms.unshift(acceptedSynonym);
    }

    result.success = true;
    return result;
  } catch (error) {
    result.error = error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다';
    return result;
  }
}
