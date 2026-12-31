import { chinese } from '@/lib/chinese';
import type {
  DaysKey,
  EquipmentKey,
  GoalKey,
  LevelKey,
  MuscleId,
} from '@/types/gym';

export type SplitFilter = 'all' | 'gym' | 'home' | 'lean';
export type MacroGoal = 'cut' | 'recomp' | 'bulk';
export type MacroUnit = 'metric' | 'imperial';
export type UnifiedModelId = 'athlete' | 'anatomy' | 'lab-f' | 'lab-m';

export const PLAN_GOAL_TO_MACRO_GOAL: Record<GoalKey, MacroGoal> = {
  m: 'bulk',
  s: 'recomp',
  h: 'cut',
};

export const FORMLAB_MUSCLE_TO_STUDIO_ID: Record<string, MuscleId> = {
  Chest: 1,
  'Front Delts': 2,
  'Side Delts': 2,
  'Rear Delts': 2,
  Traps: 3,
  Neck: 3,
  Biceps: 4,
  Triceps: 5,
  Forearms: 6,
  Core: 7,
  Obliques: 8,
  Lats: 9,
  'Lower Back': 10,
  Glutes: 11,
  Abductors: 11,
  Quads: 12,
  Hamstrings: 13,
  Adductors: 14,
  Calves: 15,
  'Upper Back': 16,
  'Hip Flexors': 17,
  Tibialis: 18,
};

export function getFormLabMuscleId(item: FormLabCatalogItem): MuscleId {
  const top = item.muscles[0]?.name ?? '';
  return FORMLAB_MUSCLE_TO_STUDIO_ID[top] ?? 1;
}

export interface FormLabCatalogItem {
  id: string;
  name: string;
  muscles: Array<{ name: string; share: number }>;
  mistakes: Array<{ id: string; label: string; region: string }>;
  frames: number;
  fps: number;
  set: string;
}

export interface TrainingSplit {
  id: string;
  title: string;
  days: string;
  place: string;
  goal: string;
  time: string;
  desc: string;
  badge: string;
  accentFrom: string;
  accentTo: string;
  schedule: string[];
  categories: SplitFilter[];
  planPreset: {
    goal: GoalKey;
    days: DaysKey;
    gear: EquipmentKey;
    lvl: LevelKey;
  };
}

export interface ProteinMeal {
  id: string;
  goal: MacroGoal;
  title: string;
  time: string;
  cost: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients: string[];
  steps: string;
}

export interface MacroInput {
  goal: MacroGoal;
  sex: 'female' | 'male';
  unit: MacroUnit;
  weight: number;
  height: number;
  age: number;
  activityMult: number;
}

export interface MacroTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  steps: string;
  projection: string;
  splitId: string;
  splitName: string;
}

export const FORMLAB_DATA_CDN =
  'https://cdn.jsdelivr.net/gh/cihataykas/talktofit-3d-exercises@main/data';

export const QUICK_FORMLAB_EXERCISES: Array<{ id: string; label: string }> = [
  { id: 'barbell-bench-press', label: 'Bench Press' },
  { id: 'barbell-squat', label: 'Back Squat' },
  { id: 'pull-ups', label: 'Pull-Ups' },
  { id: 'barbell-hip-thrust', label: 'Hip Thrust' },
  { id: 'barbell-deadlift', label: 'Deadlift' },
  { id: 'lat-pulldown', label: 'Lat Pulldown' },
  { id: 'push-up', label: 'Push-Up' },
  { id: 'hanging-leg-raise', label: 'Leg Raise' },
  { id: 'dumbbell-lateral-raise', label: 'Lateral Raise' },
];

/** Maps our 79 Hero Studio exercise IDs to their matching 684-clip Form Lab ID. */
export const STUDIO_TO_FORMLAB_MAP: Record<string, string> = {
  pu: 'push-up',
  kpu: 'knee-push-up',
  ipu: 'incline-push-up',
  dbp: 'dumbbell-bench-press',
  dfp: 'dumbbell-floor-press',
  dfly: 'dumbbell-fly',
  bbp: 'barbell-bench-press',
  ibp: 'incline-barbell-bench-press',
  cfly: 'cable-crossover',
  sq: 'bodyweight-squat',
  ws: 'wall-sit',
  ssq: 'split-squat',
  gsq: 'goblet-squat',
  bss: 'bulgarian-split-squat',
  bsq: 'barbell-squat',
  lp: 'leg-press',
  lex: 'leg-extension',
  glbr: 'glute-bridge',
  slgb: 'single-leg-glute-bridge',
  ht: 'barbell-hip-thrust',
  rdl: 'romanian-deadlift',
  drdl: 'dumbbell-romanian-deadlift',
  dl: 'barbell-deadlift',
  lc: 'lying-leg-curl',
  plu: 'pull-ups',
  cu: 'chin-ups',
  lpd: 'lat-pulldown',
  dbr: 'dumbbell-row',
  bbr: 'barbell-row',
  cr: 'seated-cable-row',
  ohp: 'overhead-press',
  dohp: 'dumbbell-shoulder-press',
  lr: 'dumbbell-lateral-raise',
  fp: 'face-pull',
  bc: 'dumbbell-bicep-curl',
  hc: 'hammer-curl',
  bbc: 'barbell-curl',
  dip: 'tricep-dips',
  tpd: 'tricep-pushdown',
  skc: 'skull-crusher',
  plk: 'plank',
  splk: 'side-plank',
  hlr: 'hanging-leg-raise',
  crn: 'crunch',
  cfr: 'standing-calf-raise',
};

export function resolveFormLabId(studioId: string, studioName: string): string {
  if (STUDIO_TO_FORMLAB_MAP[studioId]) return STUDIO_TO_FORMLAB_MAP[studioId];
  return studioName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function findMatchingFormLabItem(
  studioId: string,
  studioName: string,
  catalog: FormLabCatalogItem[]
): FormLabCatalogItem | null {
  if (!catalog.length) return null;
  const direct = resolveFormLabId(studioId, studioName);
  const exact = catalog.find((c) => c.id === direct);
  if (exact) return exact;
  const norm = studioName.toLowerCase();
  return (
    catalog.find(
      (c) =>
        c.name.toLowerCase() === norm ||
        c.name.toLowerCase().includes(norm) ||
        norm.includes(c.name.toLowerCase())
    ) ?? null
  );
}

export const TRAINING_SPLITS: TrainingSplit[] = [
  {
    id: 'ppl-6',
    title: 'Push / Pull / Legs Classic',
    days: '6 Days / Week',
    place: 'Full Gym',
    goal: 'Max Hypertrophy',
    time: '55 min',
    badge: '2× Frequency',
    accentFrom: '#ff4b6e',
    accentTo: '#f59e0b',
    desc: 'High-volume progression hitting every muscle group twice weekly with balanced push, pull, and lower-body recovery.',
    categories: ['all', 'gym'],
    planPreset: { goal: 'm', days: '5', gear: 'g', lvl: '2' },
    schedule: [
      'Mon (Push A): Incline DB Press 4×8 · Barbell Bench Press 3×8 · Cable Fly 3×12 · Cable Lateral Raise 4×15 · Overhead Tricep Ext 4×12',
      'Tue (Pull A): Wide Lat Pulldown 4×10 · Chest-Supported Row 4×10 · Face Pull 3×15 · Incline DB Curl 3×12 · Hammer Curl 3×12',
      'Wed (Legs A): Hack Squat 4×8 · Barbell RDL 4×8 · Seated Leg Curl 3×12 · Leg Extension 3×15 · Standing Calf Raise 4×12',
      'Thu (Push B): Seated Shoulder Press 4×8 · Weighted Dips 3×10 · Cable Fly 3×15 · Lateral Raise 4×15 · Cable Pushdown 3×12',
      'Fri (Pull B): Wide Pull-Ups 4×8 · Single-Arm Cable Row 3×12 · Reverse Pec Deck 4×15 · Preacher Curl 3×10 · Hanging Leg Raise 4×12',
      'Sat (Legs B): Barbell Back Squat 4×6 · Barbell Hip Thrust 4×10 · Bulgarian Split Squat 3×10 · Lying Leg Curl 3×12 · Calf Press 4×15',
    ],
  },
  {
    id: 'ul-4',
    title: 'Upper / Lower Athlete',
    days: '4 Days / Week',
    place: 'Full Gym',
    goal: 'Strength + Muscle',
    time: '50 min',
    badge: 'Best ROI',
    accentFrom: '#6366f1',
    accentTo: '#ff4b6e',
    desc: 'The highest-return blueprint for busy schedules: 4 focused sessions hitting every major pattern twice a week.',
    categories: ['all', 'gym'],
    planPreset: { goal: 's', days: '4', gear: 'g', lvl: '1' },
    schedule: [
      'Mon (Upper A): Incline DB Press 4×8 · Wide Lat Pulldown 4×10 · Seated Shoulder Press 3×10 · Cable Row 3×12 · Incline Curl 3×12 · Overhead Tricep 3×12',
      'Tue (Lower A): Hack Squat 4×8 · Barbell RDL 4×8 · Leg Extension 3×15 · Seated Leg Curl 3×12 · Standing Calf Raise 4×12 · Cable Crunch 3×15',
      'Thu (Upper B): Flat Bench Press 4×6 · Wide Pull-Ups 4×8 · Cable Lateral Raise 4×15 · Chest-Supported Row 3×10 · Preacher Curl 3×10 · Pushdown 3×12',
      'Fri (Lower B): Back Squat 4×6 · Barbell Hip Thrust 4×10 · Bulgarian Split Squat 3×10 · Lying Leg Curl 3×12 · Calf Press 4×15 · Hanging Leg Raise 3×12',
    ],
  },
  {
    id: 'recomp-4',
    title: 'Fat Loss + Body Recomp',
    days: '4 Days + 10K Steps',
    place: 'Full Gym',
    goal: 'Lean Definition',
    time: '45 min',
    badge: 'Metabolic',
    accentFrom: '#34d399',
    accentTo: '#0ea5e9',
    desc: 'Preserves heavy compound strength while pairing a smart caloric deficit with high-protein recovery and Zone-2 walking.',
    categories: ['all', 'gym', 'lean'],
    planPreset: { goal: 'm', days: '4', gear: 'g', lvl: '1' },
    schedule: [
      'Mon (Upper Heavy): Incline DB Press 3×8 · Lat Pulldown 3×10 · Cable Lateral Raise 4×15 · Chest-Supported Row 3×10 · 15m Incline Walk',
      'Tue (Lower Heavy): Hack Squat 3×8 · RDL 3×8 · Seated Leg Curl 3×12 · Standing Calf Raise 3×15 · Cable Crunch 3×15',
      'Thu (Upper Metabolic): Dips 3×10 · Single-Arm Cable Row 3×12 · Reverse Pec Deck 3×15 · Superset Curl + Pushdown 3×12 · 15m Incline Walk',
      'Fri (Lower + Core): Bulgarian Split Squat 3×10 · Hip Thrust 3×10 · Leg Extension 3×15 · Hanging Leg Raise 4×12 · 20m Zone-2 Walk',
    ],
  },
  {
    id: 'home-0',
    title: 'Zero-Equipment Home Shred',
    days: '4 Days / Week',
    place: 'Home · No Gear',
    goal: 'Lean & Athletic',
    time: '30 min',
    badge: '$0 Setup',
    accentFrom: '#10b981',
    accentTo: '#f59e0b',
    desc: 'Zero gym membership and zero weights. Progressive calisthenics circuits you can run in any room.',
    categories: ['all', 'home', 'lean'],
    planPreset: { goal: 'h', days: '4', gear: 'b', lvl: '0' },
    schedule: [
      'Mon (Push + Core): Deficit Push-Ups 4×15 · Pike Push-Ups 4×10 · Diamond Push-Ups 3×12 · Chair Dips 4×15 · Hollow Dead Bug 4×12/side',
      'Tue (Legs + Glutes): Heel-Elevated Squats 4×20 · Reverse Deficit Lunges 3×12/leg · Sliding Towel Leg Curl 4×12 · Single-Leg Glute Bridge 4×12 · Stair Calf Raise 4×15',
      'Thu (Back + Arms): Inverted Table Row 4×12 · Floor Superman Pulls 4×15 · Towel Curls 4×12 · Bodyweight Extensions 3×12 · Reverse Crunch + Plank 3×15',
      'Fri (Full Body Circuit): Archer Push-Ups 3×8 · Walking Lunges 3×12/leg · Inverted Rows 3×12 · Pike Push-Ups 3×10 · Pogo Hops 4×45s',
    ],
  },
  {
    id: 'vtaper-5',
    title: 'V-Taper Sculpt Split',
    days: '5 Days / Week',
    place: 'Full Gym',
    goal: 'Shoulders & Lats',
    time: '55 min',
    badge: 'Aesthetic',
    accentFrom: '#ec4899',
    accentTo: '#8b5cf6',
    desc: 'Emphasizes lateral delts, upper chest, sweeping lats, and crisp core control for balanced athletic proportions.',
    categories: ['all', 'gym'],
    planPreset: { goal: 'm', days: '5', gear: 'g', lvl: '2' },
    schedule: [
      'Mon (Upper Chest + Side Delts): Incline DB Press 4×8 · Cable Fly 3×15 · Cable Lateral Raise 5×15 · Seated Shoulder Press 3×10',
      'Tue (Lat Width + Rear Delts): Wide Lat Pulldown 4×10 · Wide Pull-Ups 4×8 · Single-Arm Lat Row 3×12 · Reverse Pec Deck 4×15',
      'Wed (Legs + Abs): Hack Squat 4×8 · RDL 4×8 · Leg Extension 3×15 · Hanging Leg Raise 4×12 · Cable Crunch 4×15',
      'Fri (Arms + Side Delts): Incline Curl 4×10 · Overhead Tricep Ext 4×10 · Hammer Curl 3×12 · Pushdown 3×12 · Cable Lateral Raise 4×15',
      'Sat (Back Thickness + Core): T-Bar Row 4×10 · Face Pulls 4×15 · Ab Wheel Rollout 4×10 · 20m Incline Cardio',
    ],
  },
  {
    id: 'fb-3',
    title: '3-Day Minimalist Full Body',
    days: '3 Days / Week',
    place: 'Full Gym',
    goal: 'Beginners & Busy',
    time: '45 min',
    badge: 'High Efficiency',
    accentFrom: '#f59e0b',
    accentTo: '#ff4b6e',
    desc: 'Mon / Wed / Fri compound focus. Zero junk volume, steady weekly strength progression, ideal for beginners.',
    categories: ['all', 'gym'],
    planPreset: { goal: 'h', days: '3', gear: 'g', lvl: '0' },
    schedule: [
      'Mon: Hack Squat 3×8 · Incline DB Press 3×10 · Lat Pulldown 3×10 · Cable Lateral Raise 3×15 · Hanging Leg Raise 3×12',
      'Wed: Barbell RDL 3×8 · Seated Shoulder Press 3×10 · Chest-Supported Row 3×10 · Incline Curl 3×12 · Overhead Tricep Ext 3×12',
      'Fri: Bulgarian Split Squat 3×10 · Flat Bench Press 3×8 · Wide Pull-Ups 3×8 · Seated Leg Curl 3×12 · Standing Calf Raise 4×12',
    ],
  },
  {
    id: 'db-only-4',
    title: 'Dumbbells-Only Studio Split',
    days: '4 Days / Week',
    place: 'Dumbbells',
    goal: 'Full Physique',
    time: '40 min',
    badge: 'Home Gear',
    accentFrom: '#38bdf8',
    accentTo: '#6366f1',
    desc: 'All you need is one pair of adjustable dumbbells and a bench or floor space to build a complete physique.',
    categories: ['all', 'home'],
    planPreset: { goal: 'm', days: '4', gear: 'd', lvl: '1' },
    schedule: [
      'Mon (Upper A): Incline DB Press 4×10 · Single-Arm DB Row 4×10 · DB Shoulder Press 3×10 · DB Lateral Raise 4×15 · Incline DB Curl 3×12',
      'Tue (Lower A): DB Goblet Squat 4×12 · DB RDL 4×10 · DB Bulgarian Split Squat 3×10 · Single-Leg DB Calf Raise 4×15 · Weighted Dead Bug 3×12',
      'Thu (Upper B): Flat DB Press 4×12 · Chest-Supported DB Row 4×12 · Hammer Curl 3×12 · Seated Overhead DB Tricep 3×12',
      'Fri (Lower B): DB Hip Thrust 4×12 · DB B-Stance RDL 3×10 · Elevated Lunge 3×12 · Suitcase Carry 3×40m',
    ],
  },
  {
    id: 'glute-4',
    title: 'Glutes, Legs & Tone Sculpt',
    days: '4 Days / Week',
    place: 'Full Gym',
    goal: 'Lower-Body Focus',
    time: '50 min',
    badge: 'Glute Bias',
    accentFrom: '#fb7185',
    accentTo: '#f43f5e',
    desc: 'Three targeted glute and leg sessions paired with one crisp upper-body posture and shoulder-sculpt day.',
    categories: ['all', 'gym'],
    planPreset: { goal: 'm', days: '4', gear: 'g', lvl: '1' },
    schedule: [
      'Mon (Glutes + Quads): Barbell Hip Thrust 4×10 · Bulgarian Split Squat 3×10 · Hack Squat 3×10 · Seated Hip Abduction 3×15',
      'Tue (Upper + Core): Lat Pulldown 3×12 · Incline DB Press 3×12 · Cable Lateral Raise 3×15 · Cable Crunch 3×15',
      'Thu (Glutes + Hamstrings): Barbell RDL 4×10 · 45° Glute Hyperextension 3×15 · Seated Leg Curl 3×12 · Seated Hip Abduction 3×15',
      'Sat (Full Lower Pump): Hip Thrust 4×12 · Reverse Deficit Lunges 3×12 · Leg Extension 3×15 · Standing Calf Raise 4×15',
    ],
  },
  {
    id: 'arnold-6',
    title: 'Chest/Back + Arms/Shoulders',
    days: '6 Days / Week',
    place: 'Full Gym',
    goal: 'Torso & Arm Pump',
    time: '60 min',
    badge: 'Antagonist',
    accentFrom: '#f97316',
    accentTo: '#ef4444',
    desc: 'Classic paired antagonist supersets deliver high training density, crisp arm growth, and big torso volume.',
    categories: ['all', 'gym'],
    planPreset: { goal: 'm', days: '5', gear: 'g', lvl: '2' },
    schedule: [
      'Mon/Thu (Chest & Back): Incline Press 4×8 + Lat Pulldown 4×10 · Flat Bench 3×8 + T-Bar Row 3×10 · Cable Fly 3×15 + Face Pull 3×15',
      'Tue/Fri (Shoulders & Arms): Seated Press 4×8 · Cable Lateral Raise 4×15 · Incline Curl 4×10 + Overhead Tricep 4×10 · Hammer Curl 3×12 + Pushdown 3×12',
      'Wed/Sat (Legs & Abs): Squat 4×8 · RDL 4×8 · Leg Extension 3×15 · Seated Leg Curl 3×12 · Calf Raise 4×15 · Hanging Leg Raise 4×12',
    ],
  },
  {
    id: 'hybrid-5',
    title: 'Hybrid Athlete (Lift + 5K)',
    days: '5 Days / Week',
    place: 'Gym + Outdoors',
    goal: 'Strength & Engine',
    time: '50 min',
    badge: 'Conditioning',
    accentFrom: '#14b8a6',
    accentTo: '#6366f1',
    desc: 'Build lean strength while cutting down your 5K run time without over-fatiguing your legs between sessions.',
    categories: ['all', 'gym', 'lean'],
    planPreset: { goal: 'h', days: '5', gear: 'g', lvl: '1' },
    schedule: [
      'Mon: Upper Strength — Bench 4×6 · Pull-Ups 4×8 · Shoulder Press 3×10 · Row 3×10',
      'Tue: 30-min Easy Zone-2 Run + Core (Hollow Dead Bug 3×12 · RKC Plank 3×40s)',
      'Wed: Lower Strength — Back Squat 4×6 · RDL 3×8 · Bulgarian Split Squat 3×10 · Calf Raise 4×15',
      'Fri: Upper Hypertrophy + 20-min Tempo Run',
      'Sat: Progressive 5K Run + Hip & Thoracic Mobility',
    ],
  },
  {
    id: 'posture-3',
    title: 'Desk-Worker Posture Reset',
    days: '3 Days / Week',
    place: 'Home or Gym',
    goal: 'Spine & Upper Back',
    time: '30 min',
    badge: 'Mobility+',
    accentFrom: '#a855f7',
    accentTo: '#38bdf8',
    desc: 'Targets upper back, rear delts, glutes, and deep core to undo long hours at a laptop.',
    categories: ['all', 'home'],
    planPreset: { goal: 'h', days: '3', gear: 'd', lvl: '0' },
    schedule: [
      'Mon / Wed / Fri: Rope Face Pulls 4×15 · Chest-Supported Row 4×12 · Reverse Pec Deck 3×15 · Glute Bridge 4×15 · Hollow Dead Bug 4×12 · Thoracic Openers 5 min',
    ],
  },
  {
    id: '30day-reset',
    title: '30-Day Habit Starter',
    days: '3 Days / Week',
    place: 'Home or Gym',
    goal: 'Zero-Friction Habit',
    time: '25 min',
    badge: 'Beginner',
    accentFrom: '#facc15',
    accentTo: '#34d399',
    desc: 'Short, repeatable 25-minute workouts designed to build lasting momentum before scaling intensity.',
    categories: ['all', 'home', 'lean'],
    planPreset: { goal: 'h', days: '3', gear: 'b', lvl: '0' },
    schedule: [
      'Week 1–2 (Mon/Wed/Fri): 3 sets Squat · 3 sets Push-Up/Press · 3 sets Row/Pulldown · 2 sets Plank + 7,500 daily steps',
      'Week 3–4 (Mon/Wed/Fri): Add 1 set + 2 reps or light weight bump per move + 9,000 daily steps',
    ],
  },
];

export const PROTEIN_MEALS: ProteinMeal[] = [
  {
    id: 'm1',
    goal: 'cut',
    title: '10-Min Spicy Beef & Jasmine Bowl',
    time: '10 min',
    cost: '$3.80',
    kcal: 540,
    protein: 48,
    carbs: 56,
    fat: 13,
    ingredients: [
      '180g 93% lean ground beef',
      '180g cooked jasmine rice',
      '1 tbsp sriracha + soy glaze',
      '1/2 sliced cucumber + scallions',
    ],
    steps:
      'Brown lean beef over high heat (5 min), toss with soy + sriracha glaze (1 min), pile over warm jasmine rice with crisp cold cucumber.',
  },
  {
    id: 'm2',
    goal: 'recomp',
    title: 'Crispy Honey-Garlic Chicken & Rice',
    time: '12 min',
    cost: '$3.40',
    kcal: 610,
    protein: 54,
    carbs: 68,
    fat: 12,
    ingredients: [
      '200g diced chicken breast',
      '200g cooked white rice',
      '1 tbsp honey + 1 tbsp soy + garlic powder',
      'Steamed broccoli florets',
    ],
    steps:
      'Sear diced chicken in a hot skillet (6 min), glaze with honey-garlic-soy until glossy (2 min), serve over warm rice and broccoli.',
  },
  {
    id: 'm3',
    goal: 'cut',
    title: 'Greek Yogurt Protein Berry Bowl',
    time: '3 min',
    cost: '$2.60',
    kcal: 380,
    protein: 46,
    carbs: 36,
    fat: 4,
    ingredients: [
      '250g 0% Greek yogurt',
      '1 scoop whey protein (vanilla or chocolate)',
      '80g mixed berries',
      '20g crunchy low-sugar granola',
    ],
    steps:
      'Whisk whey into Greek yogurt until thick mousse consistency, top with chilled berries and granola for 46g protein in 3 minutes.',
  },
  {
    id: 'm4',
    goal: 'bulk',
    title: 'Steak, Eggs & Sourdough Plate',
    time: '10 min',
    cost: '$5.90',
    kcal: 760,
    protein: 60,
    carbs: 54,
    fat: 31,
    ingredients: [
      '180g sirloin steak strips',
      '3 whole pasture eggs',
      '2 thick slices toasted sourdough',
      'Flaky sea salt + light butter',
    ],
    steps:
      'Sear steak strips 2 min per side in cast iron, fry 3 eggs in the same pan while sourdough toasts. Zero processed fillers.',
  },
  {
    id: 'm5',
    goal: 'cut',
    title: 'Tuna & Avocado Crunch Wrap',
    time: '5 min',
    cost: '$2.90',
    kcal: 450,
    protein: 44,
    carbs: 34,
    fat: 14,
    ingredients: [
      '1 large can tuna in water (drained)',
      '1 high-protein tortilla',
      '1/3 mashed avocado + fresh lemon',
      'Diced red onion + hot sauce',
    ],
    steps:
      'Mash tuna with avocado, lemon, salt, and hot sauce. Roll tight in tortilla and toast 60s per side in a dry pan.',
  },
  {
    id: 'm6',
    goal: 'recomp',
    title: 'Teriyaki Salmon & Rice Bowl',
    time: '9 min',
    cost: '$5.40',
    kcal: 640,
    protein: 45,
    carbs: 62,
    fat: 22,
    ingredients: [
      '180g salmon fillet',
      '1 pouch 90-sec jasmine rice',
      '1 tbsp low-sugar teriyaki',
      'Edamame + toasted sesame seeds',
    ],
    steps:
      'Air-fry salmon at 200°C for 8 min until crisp outside and flaky inside. Warm rice 90s, assemble bowl with edamame and glaze.',
  },
  {
    id: 'm7',
    goal: 'bulk',
    title: 'Creamy Cottage Cheese Chicken Pasta',
    time: '12 min',
    cost: '$3.70',
    kcal: 740,
    protein: 64,
    carbs: 84,
    fat: 14,
    ingredients: [
      '100g dry chickpea or durum pasta',
      '180g cooked shredded chicken',
      '150g low-fat cottage cheese + marinara',
      'Garlic + oregano + parmesan',
    ],
    steps:
      'Boil pasta (9 min). Blend cottage cheese and marinara into a silky high-protein pink sauce, then toss with pasta and chicken.',
  },
  {
    id: 'm8',
    goal: 'cut',
    title: 'Egg-White & Turkey Bacon Burrito',
    time: '7 min',
    cost: '$2.80',
    kcal: 420,
    protein: 47,
    carbs: 33,
    fat: 10,
    ingredients: [
      '2 whole eggs + 200g liquid egg whites',
      '3 strips turkey bacon',
      '1 high-protein tortilla',
      '30g light cheddar + fresh salsa',
    ],
    steps:
      'Crisp turkey bacon, softly scramble eggs and whites, melt cheddar inside warm tortilla and finish with bright salsa.',
  },
  {
    id: 'm9',
    goal: 'bulk',
    title: 'Overnight Peanut Butter Pro-Oats',
    time: '4 min',
    cost: '$2.20',
    kcal: 690,
    protein: 48,
    carbs: 78,
    fat: 20,
    ingredients: [
      '80g rolled oats',
      '1.5 scoops chocolate whey',
      '250ml milk',
      '1 tbsp peanut butter + 1/2 banana',
    ],
    steps:
      'Mix oats, whey, and milk in a jar overnight (or microwave 2 min). Finish with peanut butter and sliced banana.',
  },
  {
    id: 'm10',
    goal: 'recomp',
    title: 'Mediterranean Chicken Shawarma Bowl',
    time: '10 min',
    cost: '$4.10',
    kcal: 580,
    protein: 52,
    carbs: 54,
    fat: 16,
    ingredients: [
      '200g spiced chicken breast or thigh',
      '160g cooked basmati rice',
      '3 tbsp Greek yogurt tzatziki',
      'Cherry tomatoes + cucumber + feta',
    ],
    steps:
      'Pan-sear cumin and paprika chicken 7 min, serve over fluffy basmati rice with cold tzatziki and crisp Mediterranean salad.',
  },
  {
    id: 'm11',
    goal: 'cut',
    title: 'Crispy Air-Fryer Shrimp Tacos (3)',
    time: '8 min',
    cost: '$4.30',
    kcal: 430,
    protein: 42,
    carbs: 44,
    fat: 9,
    ingredients: [
      '200g raw shrimp + chili-lime seasoning',
      '3 small corn tortillas',
      'Shredded cabbage slaw',
      '2 tbsp Greek yogurt lime crema',
    ],
    steps:
      'Air-fry seasoned shrimp 6 min at 200°C. Warm corn tortillas, stack crunchy cabbage slaw, hot shrimp, and lime crema.',
  },
  {
    id: 'm12',
    goal: 'recomp',
    title: '5-Min Double-Protein Smoothie',
    time: '2 min',
    cost: '$2.50',
    kcal: 510,
    protein: 50,
    carbs: 54,
    fat: 10,
    ingredients: [
      '1.5 scoops whey isolate',
      '300ml high-protein milk',
      '1 frozen banana + handful spinach',
      '1 tbsp almond butter + ice',
    ],
    steps:
      'Blend 30 seconds until silky smooth. Fast zero-excuse 50g protein shake whenever you are short on cooking time.',
  },
];

export const DEFAULT_MACRO_INPUT: MacroInput = {
  goal: 'recomp',
  sex: 'female',
  unit: 'metric',
  weight: 62,
  height: 168,
  age: 26,
  activityMult: 1.55,
};

export function computeMacroTargets(input: MacroInput): MacroTargets {
  const kg =
    input.unit === 'metric' ? input.weight : input.weight / 2.20462;
  const cm =
    input.unit === 'metric' ? input.height : input.height * 2.54;
  const safeKg = Math.max(35, Math.min(200, kg || 65));
  const safeCm = Math.max(120, Math.min(230, cm || 170));
  const safeAge = Math.max(15, Math.min(85, input.age || 26));
  const sexOffset = input.sex === 'male' ? 5 : -161;
  const tdee =
    (10 * safeKg + 6.25 * safeCm - 5 * safeAge + sexOffset) *
    (input.activityMult || 1.55);

  let kcal = Math.round(tdee);
  let steps = '9,000';
  let splitId = 'ul-4';
  let splitName = 'Upper / Lower Athlete';
  let projection =
    'Recompose steadily — drop fat while building lean muscle & weekly strength';

  if (input.goal === 'cut') {
    kcal = Math.max(1350, Math.round(tdee - 450));
    steps = '10,500';
    splitId = 'recomp-4';
    splitName = 'Fat Loss + Body Recomp';
    projection =
      'Est. -4.5 to -5.5 kg body fat over 12 weeks while preserving lean muscle';
  } else if (input.goal === 'bulk') {
    kcal = Math.round(tdee + 300);
    steps = '7,500';
    splitId = 'ppl-6';
    splitName = 'Push / Pull / Legs Classic';
    projection =
      'Est. +2.5 to +3.5 kg lean mass gain over 12 weeks with progressive overload';
  }

  const protein = Math.round(
    Math.min(250, Math.max(95, safeKg * (input.goal === 'cut' ? 2.2 : 2.05)))
  );
  const fat = Math.round((kcal * 0.26) / 9);
  const carbs = Math.max(60, Math.round((kcal - protein * 4 - fat * 9) / 4));

  return {
    kcal,
    protein,
    carbs,
    fat,
    steps,
    projection,
    splitId,
    splitName,
  };
}

export function buildBlueprintText(
  macros: MacroTargets,
  goal: MacroGoal,
  split?: TrainingSplit,
  zh = false
): string {
  const chosen =
    split ??
    TRAINING_SPLITS.find((s) => s.id === macros.splitId) ??
    TRAINING_SPLITS[0];
  if (zh) return [
    'GymForFree · 3D 训练与营养计划',
    '================================',
    `目标：${chinese(goal)} | 每天 ${macros.kcal} 千卡 | 蛋白质 ${macros.protein} 克 | 碳水 ${macros.carbs} 克 | 脂肪 ${macros.fat} 克`,
    `每日步数目标：${macros.steps}`,
    `12周展望：${chinese(macros.projection)}`,
    '',
    `每周训练：${chinese(chosen.title)}（${chinese(chosen.days)} · ${chinese(chosen.place)} · ${chinese(chosen.time)}）`,
    ...chosen.schedule.map(chinese),
  ].join('\n');
  return [
    'GYM FOR FREE · COMPLETE 3D TRAINING & MACRO BLUEPRINT',
    '=====================================================',
    `Goal: ${goal.toUpperCase()} | ${macros.kcal} kcal/day | ${macros.protein}g Protein | ${macros.carbs}g Carbs | ${macros.fat}g Fat`,
    `Daily Steps Target: ${macros.steps}`,
    `12-Week Outlook: ${macros.projection}`,
    '',
    `WEEKLY SPLIT: ${chosen.title} (${chosen.days} · ${chosen.place} · ${chosen.time})`,
    ...chosen.schedule,
  ].join('\n');
}

export function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
