import { emptyState, normalizeState, type RtoState } from "../core/rto.js";

const STORAGE_KEY = "rtoPlannerState";

export async function readState(): Promise<RtoState> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const raw = result[STORAGE_KEY];
  return raw ? normalizeState(raw) : emptyState();
}

export async function writeState(state: RtoState): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: normalizeState(state) });
}

export function isStateChange(changes: Record<string, chrome.storage.StorageChange>): boolean {
  return STORAGE_KEY in changes;
}
