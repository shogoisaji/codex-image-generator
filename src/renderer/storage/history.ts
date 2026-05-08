import type { HistoryEntry } from '../../shared/types';

const STORAGE_KEY = 'codex-image-gen-history';
const MAX_HISTORY_ENTRIES = 50;

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<HistoryEntry>;
  return (
    typeof entry.id === 'number' &&
    typeof entry.prompt === 'string' &&
    typeof entry.aspectRatio === 'string' &&
    Array.isArray(entry.images) &&
    typeof entry.createdAt === 'string'
  );
}

export function loadHistory(): HistoryEntry[] {
  try {
    const rawHistory = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return Array.isArray(rawHistory) ? rawHistory.filter(isHistoryEntry) : [];
  } catch {
    return [];
  }
}

export function saveHistory(history: HistoryEntry[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, MAX_HISTORY_ENTRIES)));
}

export function prependHistoryEntry(history: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...history].slice(0, MAX_HISTORY_ENTRIES);
}
