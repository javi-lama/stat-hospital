import { createContext, use } from 'react';

export const CloseSheetContext = createContext<() => void>(() => undefined);

/** Closes the Sheet around the component, with its animation. */
export const useCloseSheet = () => use(CloseSheetContext);
