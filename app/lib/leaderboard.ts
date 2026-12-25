import type { Difficulty } from './game';

export interface ScoreEntry {
  id: string;
  name: string;
  score: number;
  kills: number;
  wave: number;
  difficulty: Difficulty;
  date: number;
}

export const LEADERBOARD_SIZE = 10;
const MAX_STORED = 50;
const MAX_NAME_LENGTH = 16;
const STORAGE_KEY = 'wos.leaderboard.v1';
const NAME_KEY = 'wos.lastName';

const getStorage = (): Storage | null => {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
};

const isDifficulty = (v: unknown): v is Difficulty =>
  v === 'easy' || v === 'medium' || v === 'hard';

const isScoreEntry = (v: unknown): v is ScoreEntry => {
  if (!v || typeof v !== 'object') return false;
  const e = v as Partial<ScoreEntry>;
  return (
    typeof e.id === 'string' &&
    typeof e.name === 'string' &&
    typeof e.score === 'number' &&
    Number.isFinite(e.score) &&
    typeof e.kills === 'number' &&
    typeof e.wave === 'number' &&
    typeof e.date === 'number' &&
    isDifficulty(e.difficulty)
  );
};

const sortScores = (entries: ScoreEntry[]): ScoreEntry[] =>
  [...entries].sort((a, b) => b.score - a.score || a.date - b.date);

export const sanitizeName = (raw: string): string =>
  raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH);

export const loadScores = (): ScoreEntry[] => {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortScores(parsed.filter(isScoreEntry));
  } catch {
    return [];
  }
};

const persist = (entries: ScoreEntry[]): void => {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_STORED)));
  } catch {
    // приватный режим или переполнение — молча игнорируем
  }
};

const makeId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Попадает ли результат в топ-10. */
export const isTopScore = (score: number, entries: ScoreEntry[]): boolean => {
  if (score <= 0) return false;
  if (entries.length < LEADERBOARD_SIZE) return true;
  return score > entries[LEADERBOARD_SIZE - 1].score;
};

/** Сколько очков не хватило до топ-10 (0 — если места хватает). */
export const pointsToTop = (score: number, entries: ScoreEntry[]): number => {
  if (entries.length < LEADERBOARD_SIZE) return 0;
  const last = entries[LEADERBOARD_SIZE - 1].score;
  return Math.max(0, last - score + 1);
};

export interface AddScoreResult {
  entries: ScoreEntry[];
  entry: ScoreEntry;
  place: number;
}

export const addScore = (data: Omit<ScoreEntry, 'id' | 'date'>): AddScoreResult => {
  const entry: ScoreEntry = {
    ...data,
    name: sanitizeName(data.name) || 'Игрок',
    id: makeId(),
    date: Date.now(),
  };
  const entries = sortScores([...loadScores(), entry]).slice(0, MAX_STORED);
  persist(entries);
  const place = entries.findIndex((e) => e.id === entry.id) + 1;
  return { entries, entry, place };
};

export const loadLastName = (): string => {
  const storage = getStorage();
  if (!storage) return '';
  try {
    return sanitizeName(storage.getItem(NAME_KEY) ?? '');
  } catch {
    return '';
  }
};

export const saveLastName = (name: string): void => {
  const storage = getStorage();
  if (!storage) return;
  try {
    const clean = sanitizeName(name);
    if (clean) storage.setItem(NAME_KEY, clean);
  } catch {
    // игнорируем
  }
};
