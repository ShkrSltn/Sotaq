import { createContext, type ReactNode, useCallback, useContext, useMemo } from 'react';

import type { DbHandle } from '@/db/client';

type DatabaseContextValue = {
  db: DbHandle;
  status: 'loading' | 'ready' | 'error' | 'yielded';
  schemaVersion: number;
  error: string | null;
  retry: () => void;
};

const EMPTY_HANDLE: DbHandle = {};
const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const retry = useCallback(() => {}, []);

  const value = useMemo<DatabaseContextValue>(
    () => ({
      db: EMPTY_HANDLE,
      status: 'ready',
      schemaVersion: 1,
      error: null,
      retry,
    }),
    [retry],
  );

  return <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>;
}

export function useDatabaseState(): DatabaseContextValue {
  const ctx = useContext(DatabaseContext);
  if (!ctx) {
    throw new Error('useDatabaseState must be used inside DatabaseProvider');
  }
  return ctx;
}

export function useDatabase(): DbHandle {
  return useDatabaseState().db;
}
