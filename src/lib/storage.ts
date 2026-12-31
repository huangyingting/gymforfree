import { EXERCISE_BY_ID } from '@/data/exercises';
import type {
  DaysKey,
  EquipmentKey,
  FocusKey,
  GoalKey,
  GymState,
  LevelKey,
  MinutesKey,
  PlanConfig,
  WeightUnit,
  WorkoutLogEntry,
  WorkoutSession,
} from '@/types/gym';

const STORAGE_PREFIX = 'gff-';

export const DEFAULT_PLAN_CONFIG: PlanConfig = {
  goal: 'm',
  lvl: '0',
  days: '3',
  gear: 'd',
  min: '45',
  foc: '0',
};

export const DEFAULT_GYM_STATE: GymState = {
  plan: DEFAULT_PLAN_CONFIG,
  week: 1,
  unit: 'kg',
  log: [],
  cur: null,
};

export function loadGymState(): GymState {
  const plan = {
    ...DEFAULT_PLAN_CONFIG,
    ...readStorage<Partial<PlanConfig>>('plan', {}),
  };
  const rawWeek = Number(readStorage<number>('week', 1));
  const week = Number.isFinite(rawWeek)
    ? Math.min(12, Math.max(1, Math.round(rawWeek)))
    : 1;
  const rawUnit = readString('unit', 'kg');
  const unit: WeightUnit = rawUnit === 'lb' ? 'lb' : 'kg';
  const rawLog = readStorage<unknown>('log', []);
  const log: WorkoutLogEntry[] = Array.isArray(rawLog)
    ? rawLog.filter(
        (e): e is WorkoutLogEntry =>
          Boolean(e && typeof e === 'object' && Array.isArray((e as WorkoutLogEntry).exercises))
      )
    : [];
  const rawCur = readStorage<WorkoutSession | null>('cur', null);
  const cur =
    rawCur &&
    typeof rawCur === 'object' &&
    Array.isArray(rawCur.exercises)
      ? rawCur
      : null;
  return { plan, week, unit, log, cur };
}

export function saveGymState(state: GymState): void {
  writeStorage('plan', state.plan);
  writeStorage('week', state.week);
  writeString('unit', state.unit);
  writeStorage('log', state.log);
  writeStorage('cur', state.cur);
}

const VALID_PLAN_VALUES: Record<
  'goal' | 'lvl' | 'days' | 'gear' | 'min' | 'foc',
  readonly string[]
> = {
  goal: ['m', 's', 'h'],
  lvl: ['0', '1', '2'],
  days: ['2', '3', '4', '5'],
  gear: ['b', 'd', 'g'],
  min: ['30', '45', '60'],
  foc: ['0', 'l', 'u'],
};

export const PLAN_HASH_KEYS = [
  'goal',
  'lvl',
  'days',
  'gear',
  'min',
  'foc',
] as const;

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export const readJson = readStorage;
export const writeJson = writeStorage;

export function readString(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === 'string' || typeof parsed === 'number'
        ? String(parsed)
        : raw;
    } catch {
      return raw;
    }
  } catch {
    return fallback;
  }
}

export function writeString(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, value);
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function encodePlanToHash(config: PlanConfig): string {
  const base = PLAN_HASH_KEYS.map((k) => config[k]).join('.');
  const swaps = Object.entries(config.sw ?? {})
    .map(([orig, replacement]) => `_${orig}.${replacement}`)
    .join('');
  return `#plan=${base}${swaps}`;
}

export function buildPlanShareUrl(config: PlanConfig): string {
  const hash = encodePlanToHash(config);
  if (typeof window === 'undefined') return hash;
  return `${window.location.href.split('#')[0]}${hash}`;
}

export function parsePlanFromHash(hash: string): PlanConfig | null {
  const match = hash.match(/^#plan=([\w.]+)/);
  if (!match) return null;
  const [basePart, ...swapParts] = match[1].split('_');
  const fields = basePart.split('.');
  if (fields.length !== PLAN_HASH_KEYS.length) return null;

  for (let i = 0; i < PLAN_HASH_KEYS.length; i++) {
    const key = PLAN_HASH_KEYS[i];
    if (!VALID_PLAN_VALUES[key].includes(fields[i])) return null;
  }

  const sw: Record<string, string> = {};
  for (const part of swapParts) {
    const [orig, replacement] = part.split('.');
    if (orig && replacement && EXERCISE_BY_ID[orig] && EXERCISE_BY_ID[replacement]) {
      sw[orig] = replacement;
    }
  }

  return {
    goal: fields[0] as GoalKey,
    lvl: fields[1] as LevelKey,
    days: fields[2] as DaysKey,
    gear: fields[3] as EquipmentKey,
    min: fields[4] as MinutesKey,
    foc: fields[5] as FocusKey,
    sw,
  };
}

export const decodePlanFromHash = parsePlanFromHash;

export function planSignature(config: PlanConfig): string {
  return JSON.stringify([
    PLAN_HASH_KEYS.map((k) => config[k]),
    config.sw ?? {},
  ]);
}

export interface BackupPayload {
  config: PlanConfig;
  week: number;
  unit: WeightUnit;
  log: WorkoutLogEntry[];
  completedDays: Record<string, boolean>;
}

export function buildBackupJson(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(rawText: string): BackupPayload | null {
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || !Array.isArray(parsed.log)) {
      return null;
    }

    const log: WorkoutLogEntry[] = parsed.log
      .filter((entry): entry is Record<string, unknown> => {
        if (!entry || typeof entry !== 'object') return false;
        const obj = entry as Record<string, unknown>;
        return Array.isArray(obj.exercises) || Array.isArray(obj.ex);
      })
      .map((entry) => {
        const rawExercises = (
          Array.isArray(entry.exercises) ? entry.exercises : entry.ex
        ) as Array<Record<string, unknown>>;

        const exercises = rawExercises.map((ex) => {
          const rawSets = (
            Array.isArray(ex.sets) ? ex.sets : ex.st
          ) as Array<Record<string, unknown>>;
          return {
            id: String(ex.id ?? ''),
            sets: (rawSets ?? []).map((s) => ({
              w: Number(s.w) || 0,
              r: Number(s.r) || 0,
            })),
          };
        });

        return {
          date: Number(entry.date ?? entry.d) || Date.now(),
          week:
            entry.week != null
              ? Number(entry.week)
              : entry.w != null
                ? Number(entry.w)
                : undefined,
          dayIndex:
            entry.dayIndex != null
              ? Number(entry.dayIndex)
              : entry.i != null
                ? Number(entry.i)
                : undefined,
          name:
            typeof entry.name === 'string'
              ? entry.name
              : typeof entry.n === 'string'
                ? entry.n
                : undefined,
          exercises,
          volume: Number(entry.volume ?? entry.v) || 0,
        };
      });

    const rawDone =
      (parsed.completedDays && typeof parsed.completedDays === 'object'
        ? parsed.completedDays
        : parsed.done && typeof parsed.done === 'object'
          ? parsed.done
          : {}) as Record<string, unknown>;

    const completedDays: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(rawDone)) {
      if (v) completedDays[k] = true;
    }

    const planPatch =
      parsed.config && typeof parsed.config === 'object'
        ? (parsed.config as Partial<PlanConfig>)
        : parsed.P && typeof parsed.P === 'object'
          ? (parsed.P as Partial<PlanConfig>)
          : {};
    const week = Math.min(
      12,
      Math.max(1, Number(parsed.week ?? parsed.wk) || 1)
    );
    const unit: WeightUnit = parsed.unit === 'lb' ? 'lb' : 'kg';

    return {
      config: { ...DEFAULT_PLAN_CONFIG, ...planPatch },
      week,
      unit,
      log,
      completedDays,
    };
  } catch {
    return null;
  }
}
