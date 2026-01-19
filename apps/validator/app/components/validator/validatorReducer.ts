import { ValidatorState, ValidatorAction } from './reducerTypes';

export function validatorReducer(state: ValidatorState, action: ValidatorAction): ValidatorState {
  switch (action.type) {
    case 'SET_ACTIVE_TAB':
      return {
        ...state,
        activeTab: action.payload,
      };

    case 'SET_DATABASE':
      return {
        ...state,
        selectedDatabase: action.payload,
      };

    case 'SET_MANUAL_INPUT':
      return {
        ...state,
        manualInput: action.payload,
      };

    case 'SET_FILE':
      const { database: fileDatabase, file } = action.payload;
      return {
        ...state,
        files: {
          ...state.files,
          [fileDatabase]: file,
        },
      };

    case 'SET_LOADING':
      return {
        ...state,
        isLoading: action.payload,
      };

    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
      };

    case 'SET_RESULTS':
      const { database, results } = action.payload;
      return {
        ...state,
        results: {
          ...state.results,
          [database]: results,
        },
      };

    case 'UPDATE_MANUAL_PROGRESS':
      return {
        ...state,
        manualValidation: {
          directProgress: (action.payload.current / action.payload.total) * 100,
          currentItemName: action.payload.currentItemName,
          totalItems: action.payload.total,
        },
      };

    case 'UPDATE_FILE_PROGRESS':
      return {
        ...state,
        fileValidation: {
          progress: (action.payload.current / action.payload.total) * 100,
          currentProcessingName: action.payload.currentItemName,
          totalItems: action.payload.total,
        },
      };

    case 'RESET_PROGRESS':
      return {
        ...state,
        manualValidation: {
          directProgress: 0,
          currentItemName: '',
          totalItems: 0,
        },
        fileValidation: {
          progress: 0,
          currentProcessingName: '',
          totalItems: 0,
        },
      };

    default:
      return state;
  }
}
