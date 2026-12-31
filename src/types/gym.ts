export type MuscleId =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18;

export type EquipmentKey = 'b' | 'd' | 'g';
export type EquipmentFilter = EquipmentKey | 'all';
export type GoalKey = 'm' | 's' | 'h';
export type LevelKey = '0' | '1' | '2';
export type DaysKey = '2' | '3' | '4' | '5';
export type MinutesKey = '30' | '45' | '60';
export type FocusKey = '0' | 'l' | 'u';
export type WeightUnit = 'kg' | 'lb';
export type ExerciseTrackingType = 'r' | 't';
export type HeroPanelMode = 'm' | 'w';
export type HeroMode = HeroPanelMode;

export type SlotKey =
  | 'squat'
  | 'lunge'
  | 'hinge'
  | 'glute'
  | 'push'
  | 'pull'
  | 'vpush'
  | 'vpull'
  | 'delt'
  | 'bi'
  | 'tri'
  | 'core'
  | 'side'
  | 'calf'
  | 'add';

export interface MuscleInfo {
  id: MuscleId;
  name: string;
  description: string;
  viewAngle: number;
  warmup: string;
  stretch: string;
}

export interface MuscleGroupCategory {
  label: string;
  muscles: MuscleId[];
}

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleId;
  secondaryMuscles: MuscleId[];
  equipment: EquipmentKey;
  moveKey: string;
  trackingType: ExerciseTrackingType;
  cue: string;
  watchFor: string;
}

export type Vec3Tuple = [number, number, number];
export type Vec2Tuple = [number, number];

export interface PoseSpec {
  h: Vec2Tuple;
  hx?: number;
  p: number;
  hp?: number;
  tw?: number;
  nk?: number;
  shr?: number;
  f: Vec3Tuple;
  fR?: Vec3Tuple;
  k?: Vec3Tuple;
  kR?: Vec3Tuple;
  ft?: number;
  ftR?: number;
  to?: number;
  toe?: number;
  a: Vec3Tuple;
  aR?: Vec3Tuple;
  ep?: Vec3Tuple;
  epR?: Vec3Tuple;
  rel?: boolean;
  wr?: number | boolean;
}

export interface MoveSpec {
  A: PoseSpec;
  B: PoseSpec;
  alt?: PoseSpec;
  d: number;
  prop?: string[];
  cam?: [number, number, number, number];
  palm?: Vec3Tuple;
  cup?: number;
  grip?: number;
  g?: [number, number, number, number, number, number];
}

export interface PlanConfig {
  goal: GoalKey;
  lvl: LevelKey;
  days: DaysKey;
  gear: EquipmentKey;
  min: MinutesKey;
  foc: FocusKey;
  sw?: Record<string, string>;
}

export interface SetPrescription {
  sets: number;
  repLabel: string;
  lo: number;
  hi: number;
  rest: number;
}

export interface PlanExerciseItem extends SetPrescription {
  exercise: Exercise;
  originalId: string;
  slot: SlotKey;
}

export interface PlanDay {
  name: string;
  items: PlanExerciseItem[];
  minutes: number;
}

export interface SessionSet {
  w: string;
  r: string;
  ok: boolean;
}

export interface SessionExercise {
  id: string;
  originalId?: string;
  slot: SlotKey;
  repLabel: string;
  lo: number;
  hi: number;
  rest: number;
  trackingType: ExerciseTrackingType;
  sets: SessionSet[];
}

export interface WorkoutSession {
  week: number;
  dayIndex: number;
  name: string;
  exercises: SessionExercise[];
}

export interface LoggedSet {
  w: number;
  r: number;
}

export interface LoggedExercise {
  id: string;
  sets: LoggedSet[];
}

export interface WorkoutLogEntry {
  date: number;
  week?: number;
  dayIndex?: number;
  name?: string;
  exercises: LoggedExercise[];
  volume: number;
}

export interface GymState {
  plan: PlanConfig;
  week: number;
  unit: WeightUnit;
  log: WorkoutLogEntry[];
  cur: WorkoutSession | null;
}

export interface NextWeightSuggestion {
  label: string;
  value: string;
  weightKg?: number;
  reps?: number;
  explanation: string;
  hold?: boolean;
  readyToAdd?: boolean;
}

export type SpineStyle = 's' | 'sb' | 'gb';

export interface SpineTheme {
  bg: string;
  fg: string;
  fontStyle: SpineStyle;
  pillBadge: boolean;
}

export interface ReadingResource {
  title: string;
  publisher: string;
  category: string;
  url: string;
  description: string;
}

export interface ShareCardPayload {
  record: WorkoutLogEntry;
  heatmap: Record<number, number>;
}

export interface FigureMoveProgress {
  u: number;
  k: number;
  n: number;
  dir: 'up' | 'down' | '';
  isStatic: boolean;
}

export type FigureProgress = FigureMoveProgress;
export type PoseKeyframe = PoseSpec;
