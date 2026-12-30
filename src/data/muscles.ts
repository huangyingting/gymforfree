import type {
  EquipmentKey,
  MuscleGroupCategory,
  MuscleId,
  MuscleInfo,
} from '@/types/gym';

export const MUSCLES: Record<MuscleId, MuscleInfo> = {
  1: {
    id: 1,
    name: 'Chest',
    description: 'Pushes things away from you',
    viewAngle: -14,
    warmup: '10 arm circles each way, then 10 slow wall push-ups',
    stretch: 'Forearm on a door frame, turn away. 30 seconds a side',
  },
  2: {
    id: 2,
    name: 'Shoulders',
    description: 'Lifts your arms out and up',
    viewAngle: -34,
    warmup: '10 arm circles each way and 10 wall slides',
    stretch: 'Pull one arm across your chest. 30 seconds a side',
  },
  3: {
    id: 3,
    name: 'Traps',
    description: 'Runs from your neck to mid back',
    viewAngle: 168,
    warmup: '5 slow neck turns each side, 10 shoulder rolls',
    stretch: 'Ear to shoulder, hand resting on your head. 30 seconds a side',
  },
  4: {
    id: 4,
    name: 'Biceps',
    description: 'Bends your elbow',
    viewAngle: -22,
    warmup: '20 easy arm swings, 10 very light curls',
    stretch: 'Palm flat on a wall behind you, turn away. 30 seconds a side',
  },
  5: {
    id: 5,
    name: 'Triceps',
    description: 'Straightens your elbow',
    viewAngle: 150,
    warmup: '20 easy arm swings, 10 wall push-ups',
    stretch: 'Elbow up behind your head, press it back. 30 seconds a side',
  },
  6: {
    id: 6,
    name: 'Forearms',
    description: 'Your grip',
    viewAngle: -24,
    warmup: '10 wrist circles each way, 10 hard fists',
    stretch: 'Arm straight, pull your fingers back. 30 seconds a side',
  },
  7: {
    id: 7,
    name: 'Abs',
    description: 'Curls your trunk and braces it',
    viewAngle: -10,
    warmup: '8 slow cat-cows, 10 deep breaths into your belly',
    stretch: 'Lie face down, press your chest up. 30 seconds',
  },
  8: {
    id: 8,
    name: 'Obliques',
    description: 'Twists you and resists twisting',
    viewAngle: -52,
    warmup: '10 standing twists each side, 8 cat-cows',
    stretch: 'Reach one arm overhead and lean. 30 seconds a side',
  },
  9: {
    id: 9,
    name: 'Lats',
    description: 'Pulls your arms down and back',
    viewAngle: 168,
    warmup: '10 arm circles, 20 seconds of easy hanging',
    stretch: 'Hold a post, sit your hips back. 30 seconds a side',
  },
  10: {
    id: 10,
    name: 'Lower back',
    description: 'Keeps your spine steady',
    viewAngle: 176,
    warmup: '8 cat-cows, 10 bodyweight hinges',
    stretch: 'Kneel, sit on your heels, reach forward. 45 seconds',
  },
  11: {
    id: 11,
    name: 'Glutes',
    description: 'Drives your hips forward',
    viewAngle: 160,
    warmup: '10 glute bridges, 10 leg swings each side',
    stretch: 'On your back, ankle over knee, pull in. 30 seconds a side',
  },
  12: {
    id: 12,
    name: 'Quads',
    description: 'Straightens your knee',
    viewAngle: -16,
    warmup: '10 slow squats, 10 leg swings each side',
    stretch: 'Stand, pull your heel to your glutes. 30 seconds a side',
  },
  13: {
    id: 13,
    name: 'Hamstrings',
    description: 'Bends your knee and extends your hip',
    viewAngle: 168,
    warmup: '10 leg swings each side, 8 bodyweight hinges',
    stretch: 'Heel on a low step, hinge forward. 30 seconds a side',
  },
  14: {
    id: 14,
    name: 'Inner thighs',
    description: 'Brings your legs together',
    viewAngle: -6,
    warmup: '8 easy side lunges, 10 leg swings across',
    stretch: 'Sit, soles of your feet together, lean forward. 45 seconds',
  },
  15: {
    id: 15,
    name: 'Calves',
    description: 'Points your toes, lifts your heels',
    viewAngle: 160,
    warmup: '10 ankle circles each way, 10 easy calf raises',
    stretch: 'Hands on a wall, back leg straight, heel down. 30 seconds a side',
  },
  16: {
    id: 16,
    name: 'Upper back',
    description: 'Pulls your shoulder blades together',
    viewAngle: 172,
    warmup: '10 shoulder blade squeezes, 10 arm circles',
    stretch: 'Hug yourself, round your upper back. 30 seconds',
  },
  17: {
    id: 17,
    name: 'Hip flexors',
    description: 'Lifts your knee',
    viewAngle: -10,
    warmup: '20 marching steps, 10 leg swings each side',
    stretch: 'Half kneel, squeeze your glute, shift forward. 30 seconds a side',
  },
  18: {
    id: 18,
    name: 'Shins',
    description: 'Lifts your toes',
    viewAngle: -18,
    warmup: '10 ankle circles each way, 10 toe lifts',
    stretch: 'Kneel with your toes flat, sit back gently. 30 seconds',
  },
};

export const ALL_MUSCLE_IDS: MuscleId[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
];

export const MUSCLE_IDS: MuscleId[] = ALL_MUSCLE_IDS;

export const MAJOR_MUSCLE_IDS: MuscleId[] = [
  1, 2, 4, 5, 7, 9, 10, 11, 12, 13, 15, 16,
];

export const BACK_MUSCLE_IDS: Set<number> = new Set([3, 5, 9, 10, 11, 13, 15, 16]);

export const MUSCLE_GROUPS: MuscleGroupCategory[] = [
  { label: 'Upper body', muscles: [1, 2, 16, 9, 3, 4, 5, 6] },
  { label: 'Core', muscles: [7, 8, 10] },
  { label: 'Lower body', muscles: [11, 12, 13, 14, 17, 15, 18] },
];

export const EQUIPMENT_LABELS: Record<EquipmentKey, string> = {
  b: 'No gear',
  d: 'Dumbbells',
  g: 'Full gym',
};

export const FIRST_DAY_STEPS: Array<{ title: string; detail: string }> = [
  {
    title: 'Pack four things',
    detail: 'Flat shoes, water, a small towel, your phone with the plan open.',
  },
  {
    title: 'Pick a quiet hour',
    detail:
      'Mid-morning and mid-afternoon are usually calmer than right after work. Ask the front desk.',
  },
  {
    title: 'Walk one lap first',
    detail:
      'Find the dumbbells, the racks, the cables and the water. It saves time later.',
  },
  {
    title: 'Warm up for five minutes',
    detail: 'Walk or cycle, then do your first exercise with no weight.',
  },
  {
    title: 'Start lighter than you think',
    detail:
      'Pick a weight you could lift about five more times. You can add next week.',
  },
  {
    title: 'Share the equipment',
    detail:
      'Ask "how many sets do you have left?" or "can I work in?" Both are normal.',
  },
  {
    title: 'Put it back, wipe it down',
    detail: 'Weights on the rack, towel on the bench. That is most of gym etiquette.',
  },
  {
    title: 'Stop while it still feels good',
    detail:
      'You should leave with some energy. Sore muscles are normal for a couple of days. Sharp or joint pain is a reason to stop.',
  },
];

export const FAQ_ITEMS: Array<{ question: string; answer: string }> = [
  {
    question: 'Is it free?',
    answer:
      'Yes. There is no account, trial or payment. The figure, the plan, the log and every link in the reading list are free.',
  },
  {
    question: 'Does this replace a coach?',
    answer:
      'No. A coach watches you lift and corrects you on the spot. This site gives you a plan, short technique notes and a log. If you can, book a session or two to learn the big lifts.',
  },
  {
    question: 'Which weight should I start with?',
    answer:
      'Choose one that leaves 2 or 3 good reps in reserve on the last set. When every set reaches the top of the rep range, add the smallest step your gym has.',
  },
  {
    question: 'What if I miss a week?',
    answer:
      'Continue from where you stopped with slightly lighter weights. Do not try to fit two weeks into one.',
  },
  {
    question: 'What is the plan based on?',
    answer:
      'The ranges follow the 2026 ACSM resistance training guidelines and CDC advice: train every major muscle at least twice a week, around 10 hard sets per muscle for growth, and rest long enough to keep your reps up. Both are in the reading list.',
  },
  {
    question: 'Where is my data?',
    answer:
      'In this browser only. Nothing is sent to a server. Clearing browser data deletes it, so download a backup from the log.',
  },
  {
    question: 'Who should talk to a doctor first?',
    answer:
      'Anyone who is pregnant or recently gave birth, has a heart condition, chest pain, dizziness, a recent injury or surgery, or a long-term illness.',
  },
];
