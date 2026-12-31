import { EXERCISE_BY_ID } from '@/data/exercises';
import { generateWeeklyPlan } from '@/lib/planner';
import type {
  Exercise,
  LoggedExercise,
  NextWeightSuggestion,
  PlanConfig,
  SessionExercise,
  WeightUnit,
  WorkoutLogEntry,
  WorkoutSession,
} from '@/types/gym';

export const KG_TO_LB = 2.20462;
const WEEK_MS = 604_800_000;

export function parseNumericInput(value: string | number): number {
  const parsed = parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : Math.round(kg * KG_TO_LB * 2) / 2;
}

export function toKgWeight(displayWeight: number, unit: WeightUnit): number {
  return unit === 'kg' ? displayWeight : displayWeight / KG_TO_LB;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  return String(Math.round(toDisplayWeight(kg, unit) * 2) / 2);
}

export function estimateOneRepMax(weight: number, reps: number): number {
  return weight * (1 + Math.min(reps, 15) / 30);
}

export function weightIncrementKg(exercise: Exercise): number {
  return exercise.equipment === 'g' && [11, 12, 13].includes(exercise.primaryMuscle)
    ? 5
    : 2.5;
}

export function weightStepInUnit(exercise: Exercise, unit: WeightUnit): number {
  if (exercise.equipment === 'b') return 0;
  return unit === 'kg' ? 2.5 : 5;
}

export function guidedWeightStepInUnit(exercise: Exercise, unit: WeightUnit): number {
  if (unit === 'kg') return exercise.equipment === 'g' ? 2.5 : 1;
  return exercise.equipment === 'g' ? 5 : 2.5;
}

export function findLastLoggedExercise(
  log: WorkoutLogEntry[],
  exerciseId: string
): LoggedExercise | null {
  for (let i = log.length - 1; i >= 0; i--) {
    const found = log[i].exercises.find((e) => e.id === exerciseId);
    if (found) return found;
  }
  return null;
}

export function buildWorkoutSession(
  config: PlanConfig,
  week: number,
  dayIndex: number
): WorkoutSession {
  const days = generateWeeklyPlan(config, week);
  const day = days[dayIndex] ?? days[0];
  return {
    week,
    dayIndex,
    name: day.name,
    exercises: day.items.map((item) => ({
      id: item.exercise.id,
      slot: item.slot,
      repLabel: item.repLabel,
      lo: item.lo,
      hi: item.hi,
      rest: item.rest,
      trackingType: item.exercise.trackingType,
      sets: Array.from({ length: item.sets }, () => ({ w: '', r: '', ok: false })),
    })),
  };
}

export function computeNextSuggestion(
  sessionExercise: SessionExercise,
  log: WorkoutLogEntry[],
  unit: WeightUnit,
  zh = false
): NextWeightSuggestion {
  const exercise = EXERCISE_BY_ID[sessionExercise.id];
  const last = findLastLoggedExercise(log, sessionExercise.id);
  const suffix = exercise.trackingType === 't' ? (zh ? '秒' : ' s') : '';

  if (!last || last.sets.length === 0) {
    return {
      label: zh ? '首次训练' : 'First time',
      value:
        exercise.equipment === 'b'
          ? `${sessionExercise.lo}${suffix}`
          : `${zh ? '轻重量' : 'Easy'} \u00D7 ${sessionExercise.lo}`,
      explanation:
        exercise.equipment === 'b'
          ? (zh ? `保持标准姿势，目标为${sessionExercise.repLabel.replace(' s', '秒')}${suffix ? '' : '次'}。动作变慢时就停下。`
            : `Aim for ${sessionExercise.repLabel} with good form. Stop when it slows down.`)
          : (zh ? '选择做完目标次数后，还能再做约5次的重量。' : 'Pick a weight you could lift about 5 more times than you need to.'),
    };
  }

  const maxWeight = Math.max(...last.sets.map((s) => s.w));
  const minReps = Math.min(...last.sets.map((s) => s.r));

  if (exercise.equipment === 'b') {
    if (minReps >= sessionExercise.hi) {
      const nextReps = minReps + (suffix ? 10 : 2);
      return {
        label: zh ? '提高难度' : 'Make it harder',
        value: `${nextReps}${suffix}`,
        reps: nextReps,
        explanation:
          zh ? '上次每组都达到了目标上限。可以放慢下放速度或尝试更难的变式。' : 'You passed the top of the range on every set. Slow the way down or pick a harder version.',
      };
    }
    const nextReps = minReps + (suffix ? 5 : 1);
    return {
      label: zh ? (suffix ? '延长时间' : '多做一次') : 'One more rep',
      value: `${nextReps}${suffix}`,
      reps: nextReps,
      explanation: zh ? `上次最少的一组是${minReps}${suffix || '次'}，这次争取多一点。` : `Your lowest set last time was ${minReps}${suffix || ' reps'}. Beat it by a little.`,
      hold: true,
    };
  }

  if (!maxWeight) {
    return {
      label: zh ? '记录重量' : 'Add your weight',
      value: `? \u00D7 ${sessionExercise.lo}`,
      explanation: zh ? '上次只记录了次数，这次记得填上重量。' : 'You logged reps without a weight last time. Write it down today.',
      hold: true,
    };
  }

  const inc = weightIncrementKg(exercise);
  if (minReps >= sessionExercise.hi) {
    const nextKg = maxWeight + inc;
    return {
      label: zh ? '增加重量' : 'Add weight',
      value: `${formatWeight(nextKg, unit)} ${unit} \u00D7 ${sessionExercise.lo}`,
      weightKg: nextKg,
      reps: sessionExercise.lo,
      explanation: zh ? `上次每组都达到了目标上限。加到 ${formatWeight(nextKg, unit)} ${unit}，从每组${sessionExercise.lo}次开始。` : `Go up to ${formatWeight(nextKg, unit)} ${unit} and back to ${sessionExercise.lo} reps. Every set hit the top of the ${sessionExercise.repLabel} range last time.`,
      readyToAdd: true,
    };
  }

  if (minReps < sessionExercise.lo) {
    const nextKg = Math.max(0, maxWeight - inc);
    return {
      label: zh ? '减轻重量' : 'Go a bit lighter',
      value: `${formatWeight(nextKg, unit)} ${unit} \u00D7 ${sessionExercise.lo}`,
      weightKg: nextKg,
      reps: sessionExercise.lo,
      explanation: zh ? `上次有一组只做了${minReps}次，低于目标范围。减轻重量，做好每一次动作。` : `One set dropped to ${minReps} last time, below the ${sessionExercise.repLabel} range. Drop the weight and own every rep.`,
      hold: true,
    };
  }

  return {
    label: zh ? '保持重量，多做一次' : 'Same weight, one more rep',
    value: `${formatWeight(maxWeight, unit)} ${unit} \u00D7 ${minReps + 1}`,
    weightKg: maxWeight,
    reps: minReps + 1,
    explanation: zh ? `目前在${sessionExercise.repLabel}次的目标范围内。先增加次数，再加重量。` : `You are inside the ${sessionExercise.repLabel} range. Add a rep before you add weight.`,
    hold: true,
  };
}

export function getSetPlaceholder(
  sessionExercise: SessionExercise,
  setIndex: number,
  log: WorkoutLogEntry[],
  unit: WeightUnit
): { w: string; r: string } {
  const prev = setIndex > 0 ? sessionExercise.sets[setIndex - 1] : null;
  if (prev && prev.ok) {
    return { w: prev.w, r: prev.r };
  }
  const suggestion = computeNextSuggestion(sessionExercise, log, unit);
  return {
    w: suggestion.weightKg != null ? formatWeight(suggestion.weightKg, unit) : '',
    r: String(suggestion.reps ?? sessionExercise.lo),
  };
}

export function firstUnfinishedSetIndex(ex: SessionExercise): number {
  return ex.sets.findIndex((s) => !s.ok);
}

export function generateSampleLog(config: PlanConfig, week: number): WorkoutLogEntry[] {
  const day0 = generateWeeklyPlan(config, week)[0];
  if (!day0) return [];
  const sampleItems = day0.items
    .filter((item) => item.exercise.trackingType !== 't')
    .slice(0, 3);

  const now = Date.now();
  const entries: WorkoutLogEntry[] = [];
  for (let i = 9; i >= 0; i--) {
    const exercises: LoggedExercise[] = sampleItems.map((item, idx) => ({
      id: item.exercise.id,
      sets: Array.from({ length: 3 }, () => ({
        w:
          item.exercise.equipment === 'b'
            ? 0
            : ([10, 8, 12][idx] ?? 10) + Math.floor((9 - i) / 2) * 2.5,
        r: item.lo + (i % 2 ? 0 : 2),
      })),
    }));
    const volume = exercises.reduce(
      (sum, ex) => sum + ex.sets.reduce((sSum, s) => sSum + s.w * s.r, 0),
      0
    );
    entries.push({
      date: now - (i * 3.4 + 0.5) * 86_400_000,
      exercises,
      volume,
    });
  }
  return entries;
}

export function computeWeeklyLoggedVolume(
  log: WorkoutLogEntry[]
): Record<number, number> {
  const volume: Record<number, number> = {};
  const now = Date.now();
  for (const entry of log) {
    if (now - entry.date >= WEEK_MS) continue;
    for (const ex of entry.exercises) {
      const info = EXERCISE_BY_ID[ex.id];
      if (!info) continue;
      volume[info.primaryMuscle] = (volume[info.primaryMuscle] ?? 0) + ex.sets.length;
      for (const sec of info.secondaryMuscles) {
        volume[sec] = (volume[sec] ?? 0) + ex.sets.length * 0.5;
      }
    }
  }
  return volume;
}

export function computePlannedWeeklyVolume(
  config: PlanConfig,
  week: number
): Record<number, number> {
  const days = generateWeeklyPlan(config, week);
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

export function volumeToHeatmap(volume: Record<number, number>): Record<number, number> {
  const map: Record<number, number> = {};
  for (const [k, v] of Object.entries(volume)) {
    if (v > 0) {
      map[Number(k)] = Math.min(1, 0.18 + v / 12);
    }
  }
  return map;
}
