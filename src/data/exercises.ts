import type {
  EquipmentKey,
  Exercise,
  ExerciseTrackingType,
  MuscleId,
} from '@/types/gym';

type ExerciseRow = [
  id: string,
  name: string,
  primaryMuscle: MuscleId,
  secondaryMuscles: MuscleId[],
  equipment: EquipmentKey,
  moveKey: string,
  trackingType: ExerciseTrackingType,
  cue: string,
  watchFor: string,
];

const EXERCISE_ROWS: ExerciseRow[] = [
  ['squat', 'Bodyweight squat', 12, [11, 14], 'b', 'squat', 'r', 'Sit down between your heels and stand up tall.', 'Heels lifting off the floor. Go only as low as they stay down.'],
  ['wallsit', 'Wall sit', 12, [11], 'b', 'wallsit', 't', 'Slide down until your thighs are level, then hold.', 'Pushing on your knees with your hands.'],
  ['lunge', 'Split squat', 12, [11], 'b', 'lunge', 'r', 'Drop the back knee straight down. The front foot does the work.', 'Standing on a tightrope. Keep your feet hip-width apart.'],
  ['goblet', 'Goblet squat', 12, [11, 14], 'd', 'goblet', 'r', 'Hold one dumbbell against your chest and sit between your knees.', 'Letting the weight drift away from your body.'],
  ['bss', 'Bulgarian split squat', 12, [11], 'd', 'bss', 'r', 'Back foot on a bench, drop straight down, push through the front heel.', 'Bench too close. Take one more step forward.'],
  ['backsquat', 'Barbell back squat', 12, [11, 10], 'g', 'backsquat', 'r', 'Bar on your upper back, big breath, sit down, stand up.', 'No safety pins. Set them just below your lowest point.'],
  ['legpress', 'Leg press', 12, [11], 'g', 'legpress', 'r', 'Lower until your knees are well bent, then press without locking hard.', 'Hips curling off the seat at the bottom.'],
  ['legext', 'Leg extension', 12, [], 'g', 'legext', 'r', 'Straighten your knees, pause one second, lower slowly.', 'Swinging the weight up.'],
  ['bridge', 'Glute bridge', 11, [13], 'b', 'bridge', 'r', 'Push through your heels until hips, knees and shoulders line up.', 'Arching your lower back to get higher.'],
  ['kick', 'Donkey kick', 11, [13], 'b', 'kickback', 'r', 'Push one heel to the ceiling, hips square to the floor.', 'Twisting your hips open.'],
  ['step', 'Dumbbell step-up', 11, [12], 'd', 'step', 'r', 'Whole foot on the box. Stand up with the top leg only.', 'Bouncing off the bottom foot.'],
  ['rdlg', 'Dumbbell Romanian deadlift', 13, [11, 10], 'd', 'hinge', 'r', 'Push your hips back, dumbbells close to your legs, back flat.', 'Turning it into a squat. Your knees barely bend.'],
  ['hip', 'Barbell hip thrust', 11, [13], 'g', 'hipthrust', 'r', 'Upper back on the bench, drive your hips up, pause at the top.', 'Bar with no pad. Wrap it first.'],
  ['cablek', 'Cable kickback', 11, [], 'g', 'cablekick', 'r', 'Lean forward a little and push one heel back.', 'Swinging your back instead of your leg.'],
  ['slide', 'Sliding leg curl', 13, [11], 'b', 'slidecurl', 'r', 'Hips up, socks on a smooth floor. Slide your heels out and back.', 'Hips dropping as your feet slide away.'],
  ['good', 'Good morning', 13, [10, 11], 'b', 'good', 'r', 'Hands behind your head, push your hips back, stand up.', 'Rounding your back at the bottom.'],
  ['curlh', 'Lying leg curl', 13, [], 'g', 'legcurl', 'r', 'Pull your heels to your glutes, lower for three seconds.', 'Lifting your hips off the pad.'],
  ['dead', 'Barbell deadlift', 13, [11, 10, 3], 'g', 'deadlift', 'r', 'Bar over mid-foot, flat back, push the floor away.', 'Yanking the bar. Take the slack out first.'],
  ['sumo', 'Dumbbell sumo squat', 14, [11, 12], 'd', 'sumo', 'r', 'Wide stance, toes out, knees follow your toes.', 'Knees falling inward.'],
  ['cossack', 'Cossack squat', 14, [12, 11], 'b', 'cossack', 'r', 'Shift over one leg and keep the other one straight.', 'Rushing it. Hold on to something at first.'],
  ['adduct', 'Adductor machine', 14, [], 'g', 'addsqz', 'r', 'Squeeze your legs together, open slowly.', 'Letting the weight stack crash.'],
  ['calf', 'Calf raise', 15, [], 'b', 'calf', 'r', 'All the way up, pause, all the way down.', 'Bouncing. Use a slow count of two each way.'],
  ['calfdb', 'Dumbbell calf raise', 15, [], 'd', 'calfdb', 'r', 'Dumbbells at your sides, rise onto your big toes.', 'Rolling onto the outside of your feet.'],
  ['calfg', 'Standing calf raise machine', 15, [], 'g', 'calf', 'r', 'Full stretch at the bottom, full squeeze at the top.', 'Half reps with too much weight.'],
  ['toe', 'Wall toe raise', 18, [], 'b', 'toeraise', 'r', 'Back on a wall, heels a foot away, lift your toes.', 'Bending your knees to cheat.'],
  ['toed', 'Heel walk with dumbbells', 18, [6], 'd', 'toedb', 't', 'Toes up, short steps on your heels.', 'Letting your toes slap down.'],
  ['toeg', 'Wall toe raise, slow', 18, [], 'g', 'toeraise', 'r', 'Three seconds up, three seconds down.', 'Going fast.'],
  ['push', 'Push-up', 1, [5, 2], 'b', 'pushup', 'r', 'Body in one line, elbows about 45 degrees from your sides.', 'Hips sagging. Squeeze your glutes.'],
  ['kneep', 'Knee push-up', 1, [5, 2], 'b', 'kneepush', 'r', 'Straight line from knees to head, chest to the floor.', 'Bending at the hips.'],
  ['incl', 'Incline push-up', 1, [5, 2], 'b', 'incline', 'r', 'Hands on a bench or table. Higher is easier.', 'Flaring your elbows straight out.'],
  ['dbb', 'Dumbbell bench press', 1, [5, 2], 'd', 'dbpress', 'r', 'Lower to chest level, press up and slightly together.', 'Dropping your elbows far below the bench.'],
  ['floorp', 'Dumbbell floor press', 1, [5], 'd', 'floorpress', 'r', 'No bench needed. Touch your upper arms to the floor, press.', 'Bouncing your elbows off the floor.'],
  ['fly', 'Dumbbell fly', 1, [2], 'd', 'fly', 'r', 'Soft elbows, open wide, hug a big tree.', 'Going heavy. This one is light.'],
  ['bench', 'Barbell bench press', 1, [5, 2], 'g', 'bench', 'r', 'Draw your shoulder blades back and down. Lower the bar to mid-chest, then press it back up.', 'Lifting without a spotter or safety arms.'],
  ['inv', 'Table row', 16, [9, 4], 'b', 'invrow', 'r', 'Lie under a sturdy bar or table and pull your chest to it.', 'A table that tips. Test it first.'],
  ['row', 'Dumbbell row', 9, [16, 4], 'd', 'row', 'r', 'Hinge forward, pull your elbows to your hips.', 'Shrugging the weight up with your neck.'],
  ['brow', 'Barbell row', 16, [9, 4, 10], 'g', 'barrow', 'r', 'Flat back, pull the bar to your belly button.', 'Standing up a bit more on every rep.'],
  ['crow', 'Seated cable row', 16, [9, 4], 'g', 'cablerow', 'r', 'Chest tall, pull to your ribs, let your shoulders reach forward.', 'Rocking back and forth.'],
  ['pull', 'Pull-up', 9, [4, 16], 'b', 'pullup', 'r', 'Start from a dead hang, pull your elbows to your ribs.', 'Half reps. Use a band or slow lowers instead.'],
  ['pulld', 'Lat pulldown', 9, [4, 16], 'g', 'pulldown', 'r', 'Pull the bar to your collarbone, not behind your neck.', 'Leaning way back.'],
  ['superl', 'Superman pull', 9, [10, 16], 'b', 'superman', 'r', 'Face down, arms long, lift, then pull your elbows back.', 'Cranking your neck up.'],
  ['pike', 'Pike push-up', 2, [5, 3], 'b', 'pike', 'r', 'Hips high, lower the top of your head between your hands.', 'Turning it into a normal push-up.'],
  ['ohp', 'Dumbbell shoulder press', 2, [5, 3], 'd', 'ohp', 'r', 'Press from your ears to straight overhead, ribs down.', 'Leaning back to finish the rep.'],
  ['lat', 'Dumbbell lateral raise', 2, [3], 'd', 'lateral', 'r', 'Lift out to the sides, stop at shoulder height.', 'Swinging. If you swing, go lighter.'],
  ['front', 'Dumbbell front raise', 2, [], 'd', 'front', 'r', 'Lift in front to eye level, lower slowly.', 'Leaning back.'],
  ['press', 'Barbell overhead press', 2, [5, 3], 'g', 'press', 'r', 'Squeeze your glutes, press, push your head through.', 'Pressing the bar around your face. Move your chin back.'],
  ['face', 'Cable face pull', 16, [2, 3], 'g', 'facepull', 'r', 'Pull to your forehead, elbows high, thumbs back.', 'Too much weight.'],
  ['rfly', 'Dumbbell reverse fly', 16, [2], 'd', 'revfly', 'r', 'Hinge forward, open your arms wide, pinch your shoulder blades.', 'Using your lower back to swing.'],
  ['shrug', 'Dumbbell shrug', 3, [6], 'd', 'shrug', 'r', 'Shoulders straight up to your ears, pause, lower.', 'Rolling your shoulders in circles.'],
  ['shrugb', 'Prone Y raise', 3, [16], 'b', 'superman', 'r', 'Face down, arms in a Y, thumbs up, lift.', 'Lifting your chest instead of your arms.'],
  ['shrugg', 'Barbell shrug', 3, [6], 'g', 'barshrug', 'r', 'Stand tall with the bar, lift your shoulders to your ears.', 'Bending your elbows.'],
  ['curl', 'Dumbbell curl', 4, [6], 'd', 'curl', 'r', 'Elbows pinned to your sides, curl, lower for two seconds.', 'Swinging your hips.'],
  ['chin', 'Chin-up', 4, [9], 'b', 'chinup', 'r', 'Palms facing you, pull your chest to the bar.', 'Kicking your legs.'],
  ['bcurl', 'Barbell curl', 4, [6], 'g', 'barcurl', 'r', 'Shoulder-width grip, curl without moving your elbows forward.', 'Leaning back at the top.'],
  ['dip', 'Bench dip', 5, [1, 2], 'b', 'dip', 'r', 'Lower until your elbows are at 90 degrees, press up.', 'Going too deep. Stop if your shoulders complain.'],
  ['diam', 'Close-grip push-up', 5, [1], 'b', 'diamond', 'r', 'Hands close, elbows brushing your ribs.', 'Letting your elbows fly out.'],
  ['otri', 'Overhead triceps extension', 5, [], 'd', 'overtri', 'r', 'One dumbbell in both hands, lower behind your head.', 'Elbows drifting wide.'],
  ['pdown', 'Cable pushdown', 5, [], 'g', 'pushdown', 'r', 'Elbows still, push down until your arms are straight.', 'Leaning your body weight on it.'],
  ['carry', 'Farmer carry', 6, [3, 7], 'd', 'march', 't', 'Heavy dumbbells, tall posture, walk.', 'Leaning to one side.'],
  ['ham', 'Hammer curl', 6, [4], 'd', 'hammer', 'r', 'Palms face each other the whole way.', 'Speeding through the lowering.'],
  ['hang', 'Dead hang', 6, [9], 'b', 'hangst', 't', 'Hang from a bar, shoulders active, breathe.', 'Jumping off. Step down.'],
  ['wristg', 'Wrist curl', 6, [], 'g', 'wrist', 'r', 'Forearms on your thighs, only your wrists move.', 'Lifting your forearms.'],
  ['plank', 'Plank', 7, [8], 'b', 'plank', 't', 'Elbows under shoulders, squeeze your glutes, breathe.', 'Hips sagging or piked up.'],
  ['crunch', 'Crunch', 7, [], 'b', 'crunch', 'r', 'Curl your ribs toward your hips, exhale at the top.', 'Pulling on your neck.'],
  ['bug', 'Dead bug', 7, [17], 'b', 'deadbug', 'r', 'Lower back glued to the floor, opposite arm and leg reach.', 'Back arching off the floor.'],
  ['situp', 'Weighted sit-up', 7, [17], 'd', 'situp', 'r', 'Hold a light dumbbell on your chest, roll up.', 'Throwing yourself up.'],
  ['hangk', 'Hanging knee raise', 7, [17], 'g', 'hanging', 'r', 'Knees to chest, tuck your hips under.', 'Swinging like a pendulum.'],
  ['sidep', 'Side plank', 8, [7], 'b', 'side', 't', 'Elbow under shoulder, lift your hips into a straight line.', 'Rolling forward.'],
  ['rtw', 'Russian twist', 8, [7], 'd', 'twist', 'r', 'Lean back, turn your ribs, not just your arms.', 'Rushing.'],
  ['rtwg', 'Plate twist', 8, [7], 'g', 'twist', 'r', 'Slow turns, one second pause each side.', 'Twisting with your lower back.'],
  ['bird', 'Bird dog', 10, [11, 7], 'b', 'birddog', 'r', 'Opposite arm and leg out, hips level, pause.', 'Lifting your leg too high.'],
  ['sup', 'Superman', 10, [11], 'b', 'superman', 'r', 'Lift chest and thighs a little, hold one second.', 'Jerking up.'],
  ['swing', 'Dumbbell swing', 10, [11, 13], 'd', 'swing', 'r', 'Snap your hips. Your arms just hold on.', 'Squatting it up with your arms.'],
  ['bext', 'Back extension', 10, [11, 13], 'g', 'backext', 'r', 'Hinge down, come up to a straight line, no higher.', 'Leaning back at the top.'],
  ['legr', 'Lying leg raise', 17, [7], 'b', 'legraise', 'r', 'Lower back down, lift your legs, lower slowly.', 'Back arching. Bend your knees if it does.'],
  ['climb', 'Mountain climber', 17, [7], 'b', 'climber', 't', 'Push-up position, drive your knees in one by one.', 'Hips bouncing high.'],
  ['marchd', 'Loaded march', 17, [6], 'd', 'march', 'r', 'Dumbbells at your sides, one knee to hip height at a time.', 'Leaning back.'],
  ['hangf', 'Hanging knee raise, slow', 17, [7], 'g', 'hanging', 'r', 'Two seconds up, three seconds down.', 'Dropping your legs.'],
  ['legout', 'Standing leg lift', 11, [8], 'b', 'legout', 'r', 'Stand tall, lift one leg out to the side.', 'Leaning over to get higher.'],
];

export const EXERCISES: Exercise[] = EXERCISE_ROWS.map(
  ([
    id,
    name,
    primaryMuscle,
    secondaryMuscles,
    equipment,
    moveKey,
    trackingType,
    cue,
    watchFor,
  ]) => ({
    id,
    name,
    primaryMuscle,
    secondaryMuscles,
    equipment,
    moveKey,
    trackingType,
    cue,
    watchFor,
  })
);

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(
  EXERCISES.map((ex) => [ex.id, ex])
);

export function getExercisesForMuscle(
  muscleId: MuscleId,
  equipment: EquipmentKey | 'all'
): Exercise[] {
  const matchesGear = (ex: Exercise) =>
    equipment === 'all' || ex.equipment === equipment;
  const primary = EXERCISES.filter(
    (ex) => ex.primaryMuscle === muscleId && matchesGear(ex)
  );
  const secondary = EXERCISES.filter(
    (ex) => matchesGear(ex) && ex.secondaryMuscles.includes(muscleId)
  );
  return [...primary, ...secondary].slice(0, Math.max(4, primary.length));
}
