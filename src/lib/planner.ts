import { EXERCISE_BY_ID, EXERCISES } from '@/data/exercises';
import { EQUIPMENT_LABELS } from '@/data/muscles';
import type {
  DaysKey,
  EquipmentKey,
  Exercise,
  GoalKey,
  MuscleId,
  PlanConfig,
  PlanDay,
  PlanExerciseItem,
  SetPrescription,
  SlotKey,
} from '@/types/gym';

export interface PlanQuestionSpec {
  key: 'goal' | 'lvl' | 'days' | 'gear' | 'min' | 'foc';
  label: string;
  options: Array<{ value: string; label: string }>;
}

export const PLAN_QUESTIONS: PlanQuestionSpec[] = [
  {
    key: 'goal',
    label: 'What do you want?',
    options: [
      { value: 'm', label: 'Muscle' },
      { value: 's', label: 'Strength' },
      { value: 'h', label: 'Feel better' },
    ],
  },
  {
    key: 'lvl',
    label: 'How long have you trained?',
    options: [
      { value: '0', label: 'New' },
      { value: '1', label: '6+ months' },
      { value: '2', label: '2+ years' },
    ],
  },
  {
    key: 'days',
    label: 'Days a week',
    options: [
      { value: '2', label: '2' },
      { value: '3', label: '3' },
      { value: '4', label: '4' },
      { value: '5', label: '5' },
    ],
  },
  {
    key: 'gear',
    label: 'What do you have?',
    options: (Object.entries(EQUIPMENT_LABELS) as Array<[EquipmentKey, string]>).map(
      ([value, label]) => ({ value, label })
    ),
  },
  {
    key: 'min',
    label: 'Time per session',
    options: [
      { value: '30', label: '30 min' },
      { value: '45', label: '45 min' },
      { value: '60', label: '60 min' },
    ],
  },
  {
    key: 'foc',
    label: 'Extra focus',
    options: [
      { value: '0', label: 'Even' },
      { value: 'l', label: 'Glutes and legs' },
      { value: 'u', label: 'Upper body' },
    ],
  },
];

export const GOAL_TITLES: Record<GoalKey, string> = {
  m: 'Build muscle',
  s: 'Get stronger',
  h: 'Feel better',
};

export const WEEK_PHASE_NOTES: Record<number, string> = {
  1: 'Learn the technique. Stop 3 reps before failure.',
  5: 'Add weight when you can. Stop 2 reps before failure.',
  9: 'Hardest block. Stop 1 or 2 reps before failure.',
  12: 'Recovery week with half the sets.',
};

export const PLAN_VOLUME_MUSCLES: MuscleId[] = [11, 12, 13, 1, 9, 16, 2, 5];

const SLOT_CANDIDATES: Record<SlotKey, Record<EquipmentKey, string[]>> = {
  squat: { b: ['squat', 'lunge'], d: ['goblet', 'bss'], g: ['backsquat', 'legpress'] },
  lunge: { b: ['lunge', 'cossack'], d: ['bss', 'step'], g: ['legpress', 'legext'] },
  hinge: { b: ['good', 'slide'], d: ['rdlg'], g: ['dead', 'curlh'] },
  glute: { b: ['bridge', 'kick'], d: ['step', 'swing'], g: ['hip', 'cablek'] },
  push: { b: ['push', 'incl'], d: ['dbb', 'floorp'], g: ['bench', 'dbb'] },
  pull: { b: ['inv', 'superl'], d: ['row', 'rfly'], g: ['brow', 'crow'] },
  vpush: { b: ['pike'], d: ['ohp'], g: ['press', 'ohp'] },
  vpull: { b: ['pull', 'inv'], d: ['row'], g: ['pulld', 'pull'] },
  delt: { b: ['pike'], d: ['lat', 'front'], g: ['face', 'lat'] },
  bi: { b: ['chin'], d: ['curl', 'ham'], g: ['bcurl', 'curl'] },
  tri: { b: ['diam', 'dip'], d: ['otri'], g: ['pdown', 'otri'] },
  core: { b: ['plank', 'bug'], d: ['plank', 'rtw'], g: ['hangk', 'plank'] },
  side: { b: ['sidep', 'climb'], d: ['sidep', 'rtw'], g: ['sidep', 'rtwg'] },
  calf: { b: ['calf'], d: ['calfdb'], g: ['calfg'] },
  add: { b: ['cossack'], d: ['sumo'], g: ['adduct'] },
};

export const SPLIT_TEMPLATES: Record<DaysKey, Array<[string, SlotKey[]]>> = {
  '2': [
    ['Full body A', ['squat', 'push', 'pull', 'glute', 'core', 'delt', 'calf', 'bi']],
    ['Full body B', ['hinge', 'vpush', 'vpull', 'lunge', 'side', 'tri', 'add', 'calf']],
  ],
  '3': [
    ['Full body A', ['squat', 'push', 'pull', 'glute', 'core', 'calf', 'bi', 'tri']],
    ['Full body B', ['hinge', 'vpush', 'vpull', 'lunge', 'side', 'delt', 'add', 'tri']],
    ['Full body C', ['lunge', 'push', 'pull', 'glute', 'core', 'bi', 'calf', 'delt']],
  ],
  '4': [
    ['Lower A', ['squat', 'hinge', 'glute', 'calf', 'core', 'add', 'lunge']],
    ['Upper A', ['push', 'pull', 'vpush', 'vpull', 'bi', 'tri', 'delt']],
    ['Lower B', ['hinge', 'lunge', 'glute', 'add', 'side', 'calf', 'squat']],
    ['Upper B', ['vpull', 'push', 'pull', 'delt', 'tri', 'bi', 'vpush']],
  ],
  '5': [
    ['Lower A', ['squat', 'hinge', 'glute', 'calf', 'core', 'add']],
    ['Push', ['push', 'vpush', 'delt', 'tri', 'core', 'push']],
    ['Pull', ['vpull', 'pull', 'bi', 'delt', 'side', 'hinge']],
    ['Lower B', ['hinge', 'lunge', 'glute', 'add', 'side', 'calf']],
    ['Upper', ['push', 'pull', 'vpush', 'vpull', 'bi', 'tri']],
  ],
};

const HARD_BEGINNER_MOVES = new Set(['pull', 'chin', 'pike']);
const LOWER_MUSCLES = new Set([11, 12, 13]);

export function weekDayKey(week: number, dayIndex: number): string {
  return `${week}-${dayIndex}`;
}

export function getPhaseNote(week: number): string {
  const block = [12, 9, 5, 1].find((w) => week >= w) ?? 1;
  return WEEK_PHASE_NOTES[block];
}

export function computeSetPrescription(
  exercise: Exercise,
  isCompoundSlot: boolean,
  config: PlanConfig,
  week: number
): SetPrescription {
  const blockIdx = week === 12 ? 3 : Math.floor((week - 1) / 4);
  const baseSets = config.min === '30' ? 2 : 3;
  let sets = Math.max(
    2,
    baseSets +
      (blockIdx === 2 && isCompoundSlot && config.min !== '30' ? 1 : 0) -
      (config.lvl === '0' && blockIdx === 0 ? 1 : 0)
  );
  if (blockIdx === 3) {
    sets = Math.max(1, Math.round(sets / 2));
  }

  if (exercise.trackingType === 't') {
    return {
      sets,
      repLabel: ['20 s', '30 s', '40 s', '30 s'][blockIdx],
      lo: [20, 30, 40, 30][blockIdx],
      hi: [30, 40, 60, 40][blockIdx],
      rest: 60,
    };
  }

  let lo: number;
  let hi: number;
  let rest: number;

  if (config.goal === 's' && isCompoundSlot && exercise.equipment !== 'b') {
    [lo, hi] = [
      [6, 8],
      [5, 6],
      [3, 5],
      [3, 5],
    ][blockIdx];
    rest = 150;
  } else if (config.goal === 'h') {
    [lo, hi] = [10, 15];
    rest = 75;
  } else {
    [lo, hi] = isCompoundSlot
      ? [
          [8, 12],
          [8, 10],
          [6, 10],
          [8, 10],
        ][blockIdx]
      : [
          [10, 15],
          [10, 12],
          [8, 12],
          [10, 12],
        ][blockIdx];
    rest = isCompoundSlot ? 120 : 75;
  }

  if (exercise.equipment === 'b') {
    lo = Math.max(lo, 8);
    hi = Math.max(hi, 15);
    rest = Math.min(rest, 90);
  }
  if (config.min === '30') {
    rest = Math.min(rest, 90);
  }

  return {
    sets,
    repLabel: `${lo}\u2013${hi}`,
    lo,
    hi,
    rest,
  };
}

function itemDurationSeconds(item: SetPrescription): number {
  return item.sets * (45 + item.rest) - item.rest + 40;
}

function findSlotForExercise(
  exerciseId: string,
  gear: EquipmentKey,
  fallback: SlotKey
): SlotKey {
  const keys = Object.keys(SLOT_CANDIDATES) as SlotKey[];
  return keys.find((slot) => SLOT_CANDIDATES[slot][gear].includes(exerciseId)) ?? fallback;
}

function buildInitialDay(
  dayIndex: number,
  config: PlanConfig,
  week: number
): PlanDay {
  const [dayName, rawSlots] = SPLIT_TEMPLATES[config.days][dayIndex];
  const used = new Set<string>();
  const items: PlanExerciseItem[] = [];
  const budgetSeconds = (Number(config.min) - 6) * 60;
  const blockIdx = Math.min(2, Math.floor((week - 1) / 4));
  let elapsed = 0;

  let orderedSlots = [...rawSlots];
  if (config.foc === 'l') {
    orderedSlots.sort(
      (a, b) =>
        (/squat|hinge|glute|lunge|add/.test(b) ? 1 : 0) -
        (/squat|hinge|glute|lunge|add/.test(a) ? 1 : 0)
    );
  }
  if (config.foc === 'u') {
    orderedSlots.sort(
      (a, b) =>
        (/squat|hinge|glute|lunge|add|calf/.test(a) ? 1 : 0) -
        (/squat|hinge|glute|lunge|add|calf/.test(b) ? 1 : 0)
    );
  }
  if (config.foc !== '0' && /Full|Upper|Lower/.test(dayName)) {
    const focusSlots: SlotKey[] =
      config.foc === 'l'
        ? ['squat', 'hinge', 'glute', 'lunge']
        : ['push', 'pull', 'vpush', 'vpull'];
    const other = orderedSlots.filter((s) => !focusSlots.includes(s));
    const focused = orderedSlots.filter((s) => focusSlots.includes(s));
    orderedSlots = [
      ...focused.slice(0, 2),
      ...other.filter((s) => /squat|hinge|push|pull/.test(s)).slice(0, 1),
      ...focused.slice(2),
      ...other.filter((s) => !/squat|hinge|push|pull/.test(s)),
      ...other.filter((s) => /squat|hinge|push|pull/.test(s)).slice(1),
    ];
  }

  for (const slot of orderedSlots) {
    let candidates = SLOT_CANDIDATES[slot][config.gear].concat(
      config.gear === 'g' ? SLOT_CANDIDATES[slot].d : [],
      config.gear !== 'b' ? SLOT_CANDIDATES[slot].b : []
    );
    if (config.lvl === '0' && slot === 'push' && config.gear === 'b') {
      candidates = ['kneep', 'incl', 'push'];
    }
    if (config.lvl === '0') {
      const filtered = candidates.filter((id) => !HARD_BEGINNER_MOVES.has(id));
      if (filtered.length > 0) candidates = filtered;
    }

    let pickedId = candidates[(blockIdx + (dayIndex > 1 ? 1 : 0)) % Math.min(candidates.length, 2)];
    if (used.has(pickedId)) {
      const alt = candidates.find((id) => !used.has(id));
      if (!alt) continue;
      pickedId = alt;
    }
    if (!pickedId) continue;

    const originalId = pickedId;
    const swapped = config.sw?.[pickedId];
    if (swapped && EXERCISE_BY_ID[swapped] && !used.has(swapped)) {
      pickedId = swapped;
    }

    const exercise = EXERCISE_BY_ID[pickedId];
    if (!exercise) continue;

    const isCompound = items.length < 3;
    const prescription = computeSetPrescription(exercise, isCompound, config, week);
    const dur = itemDurationSeconds(prescription);

    if (items.length >= 3 && elapsed + dur > budgetSeconds * 1.04) {
      continue;
    }

    used.add(pickedId);
    used.add(originalId);
    items.push({
      exercise,
      originalId,
      slot,
      ...prescription,
    });
    elapsed += dur;
  }

  return {
    name: dayName,
    items,
    minutes: Math.round(elapsed / 60) + 6,
  };
}

export function calculateMuscleVolume(days: PlanDay[]): Record<number, number> {
  const volume: Record<number, number> = {};
  for (const day of days) {
    for (const item of day.items) {
      volume[item.exercise.primaryMuscle] =
        (volume[item.exercise.primaryMuscle] ?? 0) + item.sets;
      for (const sec of item.exercise.secondaryMuscles) {
        volume[sec] = (volume[sec] ?? 0) + item.sets * 0.5;
      }
    }
  }
  return volume;
}

const planCache = new Map<string, PlanDay[]>();

export function generateWeeklyPlan(config: PlanConfig, week: number): PlanDay[] {
  const cacheKey = `${JSON.stringify(config)}|${week}`;
  const cached = planCache.get(cacheKey);
  if (cached) return cached;

  const workingWeek = week === 12 ? 9 : week;
  const numDays = Number(config.days);
  const timeScale = config.min === '30' ? 0.7 : config.min === '60' ? 1.1 : 1;
  const targetBase = ({ 2: 6, 3: 8, 4: 10, 5: 11 }[numDays] ?? 8) * timeScale;
  const days = SPLIT_TEMPLATES[config.days].map((_, idx) =>
    buildInitialDay(idx, config, workingWeek)
  );
  const maxDaySeconds = (Number(config.min) - 6) * 62.4;
  const allowedGear = { b: 'b', d: 'bd', g: 'gdb' }[config.gear];
  const maxSetsPerItem = config.lvl === '0' ? 4 : 5;

  const targets: Record<number, [number, number]> = {};
  for (const m of PLAN_VOLUME_MUSCLES) {
    const focusDelta =
      config.foc === '0'
        ? 0
        : (config.foc === 'l') === LOWER_MUSCLES.has(m)
          ? 2.5
          : -1.5;
    targets[m] = [
      targetBase + focusDelta - (m === 13 || m === 5 ? 1 : 0),
      targetBase + focusDelta + 3.5,
    ];
  }
  for (const m of [4, 7, 15]) {
    targets[m] = [2 + numDays * 0.5, targetBase + 4];
  }

  const loss = (): number => {
    const vol = calculateMuscleVolume(days);
    let score = 0;
    for (const key of Object.keys(targets)) {
      const m = Number(key);
      const cur = vol[m] ?? 0;
      const [lo, hi] = targets[m];
      if (cur < lo) score += (lo - cur) ** 2 * 1.6;
      else if (cur > hi) score += (cur - hi) ** 2;
    }
    return score;
  };

  const dayDuration = (d: PlanDay): number =>
    d.items.reduce((sum, item) => sum + itemDurationSeconds(item), 0);

  for (let step = 0; step < 60; step++) {
    const curLoss = loss();
    let best: { gain: number; apply: () => void } | null = null;

    const tryMutation = (
      apply: () => void,
      revert: () => void,
      penalty: number,
      day: PlanDay
    ) => {
      apply();
      const gain = dayDuration(day) <= maxDaySeconds ? curLoss - loss() - penalty : -1;
      revert();
      if (gain > 0.05 && (!best || gain > best.gain)) {
        best = { gain, apply };
      }
    };

    for (const day of days) {
      for (const item of day.items) {
        if (item.sets < maxSetsPerItem) {
          tryMutation(() => item.sets++, () => item.sets--, 0, day);
        }
        if (item.sets > 2) {
          tryMutation(() => item.sets--, () => item.sets++, 0.3, day);
        }
        if (item.sets < maxSetsPerItem) {
          for (const other of day.items) {
            if (other !== item && other.sets > 2) {
              tryMutation(
                () => {
                  item.sets++;
                  other.sets--;
                },
                () => {
                  item.sets--;
                  other.sets++;
                },
                0.2,
                day
              );
            }
          }
        }
      }

      day.items.forEach((item, idx) => {
        if (idx < 2) return;
        for (const candidate of EXERCISES) {
          if (
            targets[candidate.primaryMuscle] === undefined ||
            candidate.trackingType === 't' ||
            !allowedGear.includes(candidate.equipment) ||
            (config.gear !== 'b' &&
              candidate.equipment === 'b' &&
              ![13, 7].includes(candidate.primaryMuscle)) ||
            day.items.some((existing) => existing.exercise === candidate) ||
            (config.lvl === '0' && HARD_BEGINNER_MOVES.has(candidate.id))
          ) {
            continue;
          }
          const replacement: PlanExerciseItem = {
            exercise: candidate,
            originalId: candidate.id,
            slot: findSlotForExercise(candidate.id, config.gear, item.slot),
            ...computeSetPrescription(candidate, false, config, workingWeek),
          };
          replacement.sets = Math.max(2, Math.min(item.sets, maxSetsPerItem));
          tryMutation(
            () => {
              day.items[idx] = replacement;
            },
            () => {
              day.items[idx] = item;
            },
            1.5,
            day
          );
        }
      });
    }

    if (!best) break;
    (best as { gain: number; apply: () => void }).apply();
  }

  for (const day of days) {
    let improved = true;
    while (improved) {
      improved = false;
      const sorted = day.items.slice().sort((a, b) => a.sets - b.sets);
      for (const item of sorted) {
        const vol = calculateMuscleVolume(days);
        const cap = config.lvl === '0' ? 3 : 4;
        const target = targets[item.exercise.primaryMuscle];
        if (
          item.sets < cap &&
          dayDuration(day) + 45 + item.rest <= maxDaySeconds &&
          target &&
          (vol[item.exercise.primaryMuscle] ?? 0) + 1 <= target[1]
        ) {
          item.sets++;
          improved = true;
          break;
        }
      }
    }
  }

  for (const day of days) {
    day.items.forEach((item, idx) => {
      if (week === 12) {
        const halfSets = Math.max(1, Math.round(item.sets / 2));
        Object.assign(
          item,
          computeSetPrescription(item.exercise, idx < 3, config, week),
          { sets: halfSets }
        );
      }
      const swapId = config.sw?.[item.originalId];
      if (
        swapId &&
        EXERCISE_BY_ID[swapId] &&
        !day.items.some((other) => other.exercise.id === swapId)
      ) {
        const keepSets = item.sets;
        item.exercise = EXERCISE_BY_ID[swapId];
        Object.assign(
          item,
          computeSetPrescription(item.exercise, idx < 3, config, week),
          { sets: keepSets }
        );
      }
    });
    day.minutes = Math.round(dayDuration(day) / 60) + 6;
  }

  if (planCache.size > 40) planCache.clear();
  planCache.set(cacheKey, days);
  return days;
}

export function getNextSwapExercise(
  currentId: string,
  slot: SlotKey,
  gear: EquipmentKey,
  originalId?: string
): string | null {
  const current = EXERCISE_BY_ID[currentId];
  if (!current) return null;
  const allowedGear = { b: 'b', d: 'bd', g: 'gdb' }[gear];
  const slotPool = SLOT_CANDIDATES[slot]
    ? [
        ...SLOT_CANDIDATES[slot][gear],
        ...(gear === 'g' ? SLOT_CANDIDATES[slot].d : []),
        ...(gear !== 'b' ? SLOT_CANDIDATES[slot].b : []),
      ]
    : [];
  const musclePool = EXERCISES.filter(
    (ex) => ex.primaryMuscle === current.primaryMuscle && allowedGear.includes(ex.equipment)
  ).map((ex) => ex.id);

  const unique = [...new Set([originalId || currentId, ...slotPool, ...musclePool])];
  if (unique.length < 2) return null;
  return unique[(unique.indexOf(currentId) + 1) % unique.length];
}
