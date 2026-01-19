import { createContext, useContext, useReducer, ReactNode } from 'react';
import { validatorReducer } from './validatorReducer';
import { ValidatorState, ValidatorAction, initialState } from './reducerTypes';

type ValidatorContextType = {
  state: ValidatorState;
  dispatch: React.Dispatch<ValidatorAction>;
};

const ValidatorContext = createContext<ValidatorContextType | undefined>(undefined);

export function ValidatorProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(validatorReducer, initialState);

  return (
    <ValidatorContext.Provider value={{ state, dispatch }}>
      {children}
    </ValidatorContext.Provider>
  );
}

export function useValidator() {
  const context = useContext(ValidatorContext);
  if (context === undefined) {
    throw new Error('useValidator must be used within a ValidatorProvider');
  }
  return context;
}
