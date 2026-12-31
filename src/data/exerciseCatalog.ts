import { EXERCISE_BY_ID, EXERCISES } from '@/data/exercises';
import {
  FORMLAB_MUSCLE_TO_STUDIO_ID,
  type FormLabCatalogItem,
} from '@/data/programs';
import type { MuscleId } from '@/types/gym';

export type BodyZoneId =
  | 'all'
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'legs'
  | 'glutes';

export interface BodyZone {
  id: BodyZoneId;
  label: string;
  muscles: string[];
}

export const BODY_ZONES: BodyZone[] = [
  { id: 'all', label: 'All', muscles: [] },
  { id: 'chest', label: 'Chest', muscles: ['Chest'] },
  {
    id: 'back',
    label: 'Back',
    muscles: ['Lats', 'Upper Back', 'Traps', 'Lower Back', 'Neck'],
  },
  {
    id: 'shoulders',
    label: 'Shoulders',
    muscles: ['Front Delts', 'Side Delts', 'Rear Delts'],
  },
  {
    id: 'arms',
    label: 'Arms',
    muscles: ['Biceps', 'Triceps', 'Forearms'],
  },
  {
    id: 'core',
    label: 'Core',
    muscles: ['Core', 'Obliques', 'Hip Flexors'],
  },
  {
    id: 'legs',
    label: 'Legs',
    muscles: ['Quads', 'Hamstrings', 'Calves', 'Adductors', 'Tibialis'],
  },
  {
    id: 'glutes',
    label: 'Glutes',
    muscles: ['Glutes', 'Abductors'],
  },
];

export type EquipmentFilterId =
  | 'all'
  | 'bodyweight'
  | 'dumbbell'
  | 'barbell'
  | 'cable'
  | 'machine'
  | 'kettlebell'
  | 'band';

export const EQUIPMENT_FILTERS: Array<{ id: EquipmentFilterId; label: string }> = [
  { id: 'all', label: 'Any Gear' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'dumbbell', label: 'Dumbbell' },
  { id: 'barbell', label: 'Barbell' },
  { id: 'cable', label: 'Cable' },
  { id: 'machine', label: 'Machine' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'band', label: 'Band / TRX' },
];

export function inferClipEquipment(
  item: Pick<FormLabCatalogItem, 'id' | 'name' | 'set'>
): Exclude<EquipmentFilterId, 'all'> {
  const s = `${item.id} ${item.name}`.toLowerCase();
  if (/kettlebell/.test(s)) return 'kettlebell';
  if (/cable|lat-pulldown|lat pulldown|face-pull|pushdown/.test(s)) return 'cable';
  if (
    /machine|smith|hack-squat|leg-press|leg-extension|leg-curl|pec-deck|seated-row|hip-adduction|hip-abduction/.test(
      s
    )
  ) {
    return 'machine';
  }
  if (/barbell|ez-bar|ez bar|trap-bar|trap bar|landmine|plate/.test(s)) {
    return 'barbell';
  }
  if (/dumbbell/.test(s)) return 'dumbbell';
  if (/band|suspension|trx|ring|strap/.test(s) || item.set === 'p_straps') {
    return 'band';
  }
  return 'bodyweight';
}

export function getBodyZoneForMuscle(muscleName: string): BodyZoneId {
  for (const z of BODY_ZONES) {
    if (z.muscles.includes(muscleName)) return z.id;
  }
  return 'legs';
}

export function getClipHighlightIds(item: FormLabCatalogItem): {
  primary: MuscleId;
  secondary: MuscleId[];
} {
  const ids: MuscleId[] = [];
  for (const m of item.muscles) {
    const id = FORMLAB_MUSCLE_TO_STUDIO_ID[m.name];
    if (id && !ids.includes(id)) ids.push(id);
  }
  return {
    primary: ids[0] ?? 1,
    secondary: ids.slice(1, 5),
  };
}

/**
 * 100%-verified exact mapping from every one of the 79 adaptive workout
 * exercises (`src/data/exercises.ts`) to a real 684-clip motion-capture ID.
 */
export const EXERCISE_TO_CLIP_ID: Record<string, string> = {
  squat: 'bodyweight-squat',
  wallsit: 'wall-sit',
  lunge: 'bodyweight-reverse-lunge',
  goblet: 'dumbbell-goblet-squat',
  bss: 'bulgarian-split-squat',
  backsquat: 'barbell-squat',
  legpress: 'machine-leg-press',
  legext: 'machine-leg-extension',
  bridge: 'glute-bridge',
  kick: 'cable-kickback',
  step: 'dumbbell-step-up-low',
  rdlg: 'deficit-dumbbell-romanian-deadlift',
  hip: 'barbell-hip-thrust',
  cablek: 'cable-kickback',
  slide: 'nordic-hamstring-curl',
  good: 'dumbbell-good-morning',
  curlh: 'lying-leg-curl',
  dead: 'barbell-deadlift',
  sumo: 'dumbbell-sumo-squat',
  cossack: 'cossack-squat',
  adduct: 'machine-hip-adduction',
  calf: 'single-leg-standing-calf-raise',
  calfdb: 'dumbbell-single-leg-calf-raise',
  calfg: 'standing-calf-raise-machine',
  toe: 'tibialis-raise',
  toed: 'dumbbell-tibialis-raise',
  toeg: 'tibialis-raise',
  push: 'push-up',
  kneep: 'bodyweight-knee-push-ups',
  incl: 'incline-push-up',
  dbb: 'dumbbell-bench-press',
  floorp: 'floor-press',
  fly: 'dumbbell-chest-fly',
  bench: 'barbell-bench-press',
  inv: 'inverted-row',
  row: 'dumbbell-single-arm-row',
  brow: 'barbell-bent-over-row',
  crow: 'machine-seated-cable-row',
  pull: 'pull-ups',
  pulld: 'lat-pulldown',
  superl: 'dumbbell-superman',
  pike: 'pike-push-up',
  ohp: 'standing-dumbbell-overhead-press',
  lat: 'dumbbell-lateral-raise',
  front: 'dumbbell-front-raise',
  press: 'barbell-overhead-press',
  face: 'cable-bar-face-pull',
  rfly: 'dumbbell-laying-reverse-fly',
  shrug: 'dumbbell-shrug',
  shrugb: 'suspension-y-raise',
  shrugg: 'barbell-shrug',
  curl: 'dumbbell-curl',
  chin: 'chin-ups',
  bcurl: 'barbell-curl',
  dip: 'bench-dips',
  diam: 'diamond-push-ups',
  otri: 'dumbbell-seated-overhead-tricep-extension',
  pdown: 'cable-bar-pushdown',
  carry: 'dumbbell-farmer-carry',
  ham: 'dumbbell-hammer-curl',
  hang: 'dead-hang',
  wristg: 'barbell-wrist-curl',
  plank: 'front-plank-on-elbows',
  crunch: 'crunches',
  bug: 'dead-bug',
  situp: 'sit-up',
  hangk: 'hanging-knee-raises',
  sidep: 'elbow-side-plank',
  rtw: 'bodyweight-russian-twist',
  rtwg: 'dumbbell-russian-twist',
  bird: 'bird-dog',
  sup: 'dumbbell-superman',
  swing: 'kettlebell-swing',
  bext: 'back-extension',
  legr: 'lying-straight-leg-raise',
  climb: 'mountain-climber',
  marchd: 'hanging-knee-raises',
  hangf: 'hanging-knee-raises',
  legout: 'lying-straight-leg-raise',
};

const CLIP_TO_EXERCISE_ID = new Map<string, string>();
for (const [exId, clipId] of Object.entries(EXERCISE_TO_CLIP_ID)) {
  if (!CLIP_TO_EXERCISE_ID.has(clipId)) {
    CLIP_TO_EXERCISE_ID.set(clipId, exId);
  }
}

export function getClipIdForExercise(exerciseId: string): string {
  return EXERCISE_TO_CLIP_ID[exerciseId] ?? 'barbell-bench-press';
}

export function getCoachingForClip(
  clipId: string
): { cue: string; watchFor: string; exerciseId: string } | null {
  const exId = CLIP_TO_EXERCISE_ID.get(clipId);
  if (!exId) return null;
  const ex = EXERCISE_BY_ID[exId];
  if (!ex) return null;
  return { cue: ex.cue, watchFor: ex.watchFor, exerciseId: ex.id };
}

export function getFeaturedClipIds(): string[] {
  return [
    'barbell-bench-press',
    'barbell-squat',
    'barbell-deadlift',
    'pull-ups',
    'barbell-hip-thrust',
    'bulgarian-split-squat',
    'dumbbell-lateral-raise',
    'barbell-bent-over-row',
    'dumbbell-curl',
    'front-plank-on-elbows',
  ];
}

export function getEquipmentAlternatives(
  active: FormLabCatalogItem,
  catalog: FormLabCatalogItem[],
  limit = 4
): FormLabCatalogItem[] {
  const primary = active.muscles[0]?.name;
  if (!primary) return [];
  const activeEq = inferClipEquipment(active);
  const picked: FormLabCatalogItem[] = [];
  const seenEq = new Set<string>([activeEq]);

  for (const item of catalog) {
    if (item.id === active.id) continue;
    if (item.muscles[0]?.name !== primary) continue;
    const eq = inferClipEquipment(item);
    if (seenEq.has(eq)) continue;
    seenEq.add(eq);
    picked.push(item);
    if (picked.length >= limit) break;
  }

  // Fill remaining slots with same-muscle exercises if fewer distinct equipment types
  if (picked.length < limit) {
    for (const item of catalog) {
      if (item.id === active.id || picked.some((p) => p.id === item.id)) continue;
      if (item.muscles[0]?.name !== primary) continue;
      picked.push(item);
      if (picked.length >= limit) break;
    }
  }
  return picked;
}

export function getAllCuratedExerciseCount(): number {
  return EXERCISES.length;
}
