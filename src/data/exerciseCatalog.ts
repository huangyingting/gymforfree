import { EXERCISES } from '@/data/exercises';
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
  if (item.id === 'towel-slide-leg-curl' || item.id.startsWith('bodyweight-')) return 'bodyweight';
  if (item.id === 'floor-press') return 'dumbbell';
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

// Some plan exercises share a clip or have only a related demonstration.
export const EXERCISE_TO_CLIP_ID: Record<string, string> = {
  squat: 'bodyweight-squat',
  wallsit: 'wall-sit',
  lunge: 'dumbbell-goblet-split-squat',
  goblet: 'dumbbell-goblet-squat',
  bss: 'dumbbell-bulgarian-split-squat',
  backsquat: 'barbell-squat',
  legpress: 'machine-leg-press',
  legext: 'machine-leg-extension',
  bridge: 'glute-bridge',
  kick: 'quadruped-bent-knee-hip-extension',
  step: 'dumbbell-step-up-low',
  rdlg: 'deficit-dumbbell-romanian-deadlift',
  hip: 'barbell-hip-thrust',
  cablek: 'cable-kickback',
  slide: 'towel-slide-leg-curl',
  good: 'hip-hinge-drill',
  curlh: 'lying-leg-curl',
  dead: 'barbell-deadlift',
  sumo: 'dumbbell-sumo-squat',
  cossack: 'cossack-squat',
  adduct: 'machine-hip-adduction',
  calf: 'single-leg-standing-calf-raise',
  calfdb: 'dumbbell-single-leg-calf-raise',
  calfg: 'standing-calf-raise-machine',
  toe: 'tibialis-raise',
  toed: 'heel-and-toe-walks',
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
  superl: 'supermans',
  pike: 'pike-push-up',
  ohp: 'standing-dumbbell-overhead-press',
  lat: 'dumbbell-lateral-raise',
  front: 'dumbbell-front-raise',
  press: 'barbell-overhead-press',
  face: 'cable-bar-face-pull',
  rfly: 'dumbbell-rear-delt-fly',
  shrug: 'dumbbell-shrug',
  shrugb: 'prone-y-t-raises',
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
  sup: 'supermans',
  swing: 'kettlebell-swing',
  bext: 'back-extension',
  legr: 'lying-straight-leg-raise',
  climb: 'mountain-climber',
  marchd: 'dumbbell-farmer-carry',
  hangf: 'hanging-knee-raises',
  legout: 'standing-cable-hip-abduction',
};

export const DEMO_VARIATIONS: Partial<Record<string, string>> = {
  lunge: 'Holding a dumbbell instead of bodyweight',
  rdlg: 'Deficit variation',
  good: 'Hip hinge drill',
  calf: 'Single leg',
  calfdb: 'Single leg',
  toed: 'Heel and toe walks without weights',
  toeg: 'Standard tempo',
  inv: 'Bar instead of a table',
  superl: 'Superman without the elbow pull',
  shrugb: 'Includes both Y and T raises',
  diam: 'Diamond hand position',
  situp: 'Unweighted sit-up',
  rtwg: 'Dumbbell instead of a plate',
  swing: 'Kettlebell instead of a dumbbell',
  marchd: 'Farmer carry shows the hold, not the high-knee march',
  hangf: 'Standard tempo',
  legout: 'Cable resistance instead of bodyweight',
};

const CLIP_EXERCISES = new Map<string, typeof EXERCISES>();
for (const exercise of EXERCISES) {
  const clipId = EXERCISE_TO_CLIP_ID[exercise.id];
  const exercises = CLIP_EXERCISES.get(clipId) ?? [];
  exercises.push(exercise);
  CLIP_EXERCISES.set(clipId, exercises);
}

export function getPlanExercisesForClip(clipId: string) {
  return CLIP_EXERCISES.get(clipId) ?? [];
}

export function getClipIdForExercise(exerciseId: string): string {
  return EXERCISE_TO_CLIP_ID[exerciseId] ?? 'barbell-bench-press';
}

export function getCoachingForClip(
  clipId: string
): { cue: string; watchFor: string; exerciseId: string } | null {
  const ex = getPlanExercisesForClip(clipId).find((item) => !DEMO_VARIATIONS[item.id]);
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
