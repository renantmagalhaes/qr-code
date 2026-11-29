import type { PayloadKind, RiskLevel } from './qrSecurity';

export interface HistoryEntry {
  id: string;
  mode: 'scan' | 'generate';
  raw: string;
  summary: string;
  kind: PayloadKind;
  risk: RiskLevel;
  timestamp: number;
}

const STORAGE_KEY = 'shieldqr.history.v1';
const MAX_ITEMS = 50;

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addHistoryEntry(
  entry: Omit<HistoryEntry, 'id' | 'timestamp'>,
): HistoryEntry[] {
  const existing = loadHistory();
  // Deduplicate identical consecutive entry
  const filtered = existing.filter(
    (item) => !(item.mode === entry.mode && item.raw === entry.raw),
  );
  const next: HistoryEntry[] = [
    {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
    },
    ...filtered,
  ].slice(0, MAX_ITEMS);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function removeHistoryEntry(id: string): HistoryEntry[] {
  const next = loadHistory().filter((item) => item.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function clearHistory(): HistoryEntry[] {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return [];
}
