/**
 * Lightweight client ID & timestamp helpers.
 * All data persistence now lives on the Sotaq PostgreSQL API server.
 */
export type DbHandle = Record<string, never>;

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
