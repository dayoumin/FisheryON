/**
 * 학명 검증 공통 로직 훅
 *
 * DesktopValidatorView에서 분리한 검증 로직
 */

import { useValidator } from '@/app/components/validator/ValidatorContext';
import * as api from '@/app/services/validationAPI';
import { FILE_INPUT_LIMIT, MANUAL_VALIDATION_DELAY } from '@/app/constants';
import { getApiEndpoint } from '@/app/lib/api-config';
import { DesktopHistory } from '@/app/lib/desktop-history';

export function useValidation(selectedDatabase: string) {
  const { state, dispatch } = useValidator();
  const { files, results } = state;

  const currentResults = results[selectedDatabase] || [];
  const currentFile = files[selectedDatabase] || null;

  /**
   * 수동 입력 검증
   */
  const validateManualInput = async (
    names: string[],
    isCancelled: boolean,
    setHasSearched: (value: boolean) => void
  ) => {
    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: [] } });
    dispatch({ type: 'RESET_PROGRESS' });
    setHasSearched(true);

    try {
      const newResults = [];

      for (let i = 0; i < names.length; i++) {
        if (isCancelled) {
          break;
        }

        dispatch({
          type: 'UPDATE_MANUAL_PROGRESS',
          payload: {
            current: i + 1,
            total: names.length,
            currentItemName: `${names[i]} (${i + 1}/${names.length})`
          }
        });

        try {
          const data = await api.validateNamesAPI([names[i]], [selectedDatabase]);
          const resultsList = data?.results || data;

          if (resultsList && Array.isArray(resultsList) && resultsList.length > 0) {
            newResults.push(...resultsList);
            dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: [...newResults] } });

            // 데스크톱 앱에서 히스토리 저장
            resultsList.forEach(result => {
              DesktopHistory.addHistoryItem({
                scientificName: result.scientificName,
                inputName: names[i],
                database: selectedDatabase,
                result: result
              });
            });
          }
        } catch (nameError) {
          console.error(`검증 중 오류 (${names[i]}):`, nameError);
        }

        if (i < names.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, MANUAL_VALIDATION_DELAY));
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '검증 중 오류가 발생했습니다.';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      dispatch({ type: 'RESET_PROGRESS' });
    }
  };

  /**
   * 파일 검증
   */
  const validateFile = async (
    isCancelled: boolean,
    setIsCancelled: (value: boolean) => void,
    setHasSearched: (value: boolean) => void
  ) => {
    if (!currentFile) {
      dispatch({ type: 'SET_ERROR', payload: '파일을 선택해주세요.' });
      return;
    }

    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: [] } });
    dispatch({ type: 'RESET_PROGRESS' });
    setIsCancelled(false);
    setHasSearched(true);

    try {
      const parseData = await api.parseFileAPI(currentFile);

      if (parseData.error || !parseData.names) {
        dispatch({ type: 'SET_ERROR', payload: parseData.error || "파일 파싱 중 오류 발생" });
        dispatch({ type: 'SET_LOADING', payload: false });
        return;
      }

      const uniqueNames = Array.from(new Set(parseData.names as string[]));

      const invalidFormatNames = uniqueNames.filter((name: string) => {
        const parts = name.split(/\s+/);
        return parts.length < 2;
      });

      if (invalidFormatNames.length > 0) {
        dispatch({ type: 'SET_ERROR', payload: `파일에 단어가 1개뿐인 학명이 ${invalidFormatNames.length}개 포함되어 있습니다.` });
        return;
      }

      if (uniqueNames.length > FILE_INPUT_LIMIT) {
        dispatch({ type: 'SET_ERROR', payload: `파일 업로드는 최대 ${FILE_INPUT_LIMIT}개까지 가능합니다.` });
        return;
      }

      const response = await fetch(getApiEndpoint('/api/validate-names-file'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names: uniqueNames, databases: [selectedDatabase] }),
      });

      if (!response.ok || !response.body) {
        throw new Error('서버 응답 오류');
      }

      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      const newResults = [];

      while (true) {
        if (isCancelled) {
          reader.cancel();
          break;
        }

        const { value, done } = await reader.read();
        if (done) break;

        const lines = value.split('\n\n').filter(line => line.startsWith('data: '));
        for (const line of lines) {
          const jsonString = line.replace('data: ', '');
          try {
            const chunk = JSON.parse(jsonString);
            if (chunk.type === 'result') {
              newResults.push(chunk.data);
              dispatch({ type: 'SET_RESULTS', payload: { database: selectedDatabase, results: [...newResults] } });
              dispatch({
                type: 'UPDATE_FILE_PROGRESS',
                payload: {
                  current: chunk.progress.current,
                  total: chunk.progress.total,
                  currentItemName: `${chunk.data.original} (${chunk.progress.current}/${chunk.progress.total})`
                }
              });

              // 데스크톱 앱에서 히스토리 저장
              DesktopHistory.addHistoryItem({
                scientificName: chunk.data.scientificName,
                inputName: chunk.data.original,
                database: selectedDatabase,
                result: chunk.data
              });
            } else if (chunk.type === 'error') {
              console.error('스트리밍 오류:', chunk.message);
              if (chunk.message.includes('Supabase')) {
                dispatch({ type: 'SET_ERROR', payload: 'LPSN 데이터베이스 연결 오류가 발생했습니다.' });
              }
            }
          } catch (e) {
            console.error('스트림 파싱 오류:', e);
          }
        }
      }

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '파일 처리 중 오류가 발생했습니다.';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      dispatch({ type: 'RESET_PROGRESS' });
    }
  };

  /**
   * 학명 형식 검증
   */
  const validateNameFormat = (names: string[]) => {
    const invalidFormatNames = names.filter(name => {
      const parts = name.split(/\s+/);
      return parts.length < 2;
    });

    if (invalidFormatNames.length > 0) {
      const preview = invalidFormatNames.slice(0, 3).join(', ');
      const more = invalidFormatNames.length > 3 ? ` 외 ${invalidFormatNames.length - 3}개` : '';
      dispatch({ type: 'SET_ERROR', payload: `학명은 최소 2개 단어로 구성되어야 합니다: ${preview}${more}` });
      return false;
    }

    return true;
  };

  /**
   * 이름 목록 준비 (중복 제거, 공백 제거)
   */
  const prepareNames = (input: string): string[] => {
    const rawNames = input
      .split(/[,\n]/)
      .map((name) => name.trim())
      .filter((name) => name.length > 0);

    return Array.from(new Set(rawNames));
  };

  return {
    currentResults,
    currentFile,
    validateManualInput,
    validateFile,
    validateNameFormat,
    prepareNames,
    dispatch
  };
}