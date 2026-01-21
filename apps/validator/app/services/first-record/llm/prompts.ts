/**
 * LLM 프롬프트 생성 유틸리티
 * 서버(OpenRouter)와 로컬(Ollama)에서 공통 사용
 */

export interface AbstractAnalysisRequest {
  title: string;
  abstract: string | null;
  year: number | null;
  scientificName: string;
  synonyms: string[];
}

/**
 * 초록 분석 프롬프트 생성
 */
export function buildAbstractAnalysisPrompt(request: AbstractAnalysisRequest): string {
  const { title, abstract, year, scientificName, synonyms } = request;

  return `다음 논문의 제목과 초록을 분석하여 **한국 최초기록 후보**인지 판단하세요.

## 대상 학명
- 유효명: ${scientificName}
- 이명: ${synonyms.length > 0 ? synonyms.join(', ') : '없음'}

## 논문 정보
- 제목: ${title}
- 연도: ${year ?? '불명'}
- 초록: ${abstract ?? '초록 없음'}

## 판단 기준
1. **한국 지명 언급**: Korea, Corea, 한국, 조선, Busan, Jeju, Dokdo, 부산, 제주, 독도 등
2. **최초기록 표현**: first record, new to Korea, 최초, 미기록, new species, newly recorded 등
3. **실제 채집 정보**: 채집지, 날짜, 표본 언급

## 응답 (JSON만)
\`\`\`json
{
  "isCandidate": true | false | null,
  "confidence": 0.0-1.0,
  "hasKoreaKeyword": true | false,
  "hasFirstRecordKeyword": true | false,
  "detectedLocality": "지명 또는 null",
  "relevantQuotes": ["관련 문장"],
  "reasoning": "판단 근거"
}
\`\`\``;
}

/**
 * LLM 응답 파싱
 */
export interface ParsedAnalysis {
  isCandidate: boolean | null;
  confidence: number;
  hasKoreaKeyword: boolean;
  hasFirstRecordKeyword: boolean;
  detectedLocality: string | null;
  relevantQuotes: string[];
  reasoning: string;
}

export function parseAnalysisResponse(response: string): ParsedAnalysis {
  // JSON 블록 추출
  let jsonStr = response;

  // ```json ... ``` 패턴
  const jsonBlockMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
  if (jsonBlockMatch) {
    jsonStr = jsonBlockMatch[1];
  } else {
    // ``` ... ``` 패턴
    const codeBlockMatch = response.match(/```\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch) {
      jsonStr = codeBlockMatch[1];
    } else {
      // { ... } 형태
      const jsonObjectMatch = response.match(/\{[\s\S]*\}/);
      if (jsonObjectMatch) {
        jsonStr = jsonObjectMatch[0];
      }
    }
  }

  try {
    const parsed = JSON.parse(jsonStr.trim());

    return {
      isCandidate: parseBoolean(parsed.isCandidate),
      confidence: parseNumber(parsed.confidence, 0, 1) ?? 0.5,
      hasKoreaKeyword: parsed.hasKoreaKeyword === true,
      hasFirstRecordKeyword: parsed.hasFirstRecordKeyword === true,
      detectedLocality: parsed.detectedLocality || null,
      relevantQuotes: Array.isArray(parsed.relevantQuotes)
        ? parsed.relevantQuotes.filter((q: unknown) => typeof q === 'string')
        : [],
      reasoning: parsed.reasoning || '판단 근거 없음',
    };
  } catch (parseError) {
    console.warn('[LLM] Failed to parse JSON response:', parseError);

    return {
      isCandidate: null,
      confidence: 0.3,
      hasKoreaKeyword: false,
      hasFirstRecordKeyword: false,
      detectedLocality: null,
      relevantQuotes: [],
      reasoning: `파싱 실패. 원본 응답: ${response.slice(0, 300)}...`,
    };
  }
}

/**
 * boolean 파싱
 */
function parseBoolean(value: unknown): boolean | null {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return null;
}

/**
 * 숫자 파싱
 */
function parseNumber(value: unknown, min: number, max: number): number | null {
  const num = Number(value);
  if (isNaN(num)) return null;
  return Math.max(min, Math.min(max, num));
}
