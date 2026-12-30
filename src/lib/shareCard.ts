import { BACK_MUSCLE_IDS, MUSCLES } from '@/data/muscles';
import type { FigureEngine } from '@/lib/figureEngine';
import { toDisplayWeight } from '@/lib/progression';
import type { MuscleId, ShareCardPayload, WeightUnit } from '@/types/gym';

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 48 48"><g fill="none" stroke-linecap="round"><path stroke="#ff375f" stroke-width="5.2" d="M38.5 13.5A18 18 0 1 0 41.6 27"/><path stroke="#ff375f" stroke-width="3.6" d="M33 18.6A11 11 0 1 0 34.6 27"/><path stroke="#fff" stroke-width="5.2" d="M25 27H41.6"/></g></svg>`;

export async function renderShareCard(options: {
  canvas: HTMLCanvasElement;
  figureCanvas: HTMLCanvasElement | null;
  engine: FigureEngine | null;
  selectedMuscle: MuscleId;
  totalWorkouts: number;
  unit: WeightUnit;
  payload?: ShareCardPayload | null;
  onResetHeroForGeneric?: () => void;
}): Promise<void> {
  const {
    canvas,
    figureCanvas,
    engine,
    selectedMuscle,
    totalWorkouts,
    unit,
    payload,
    onResetHeroForGeneric,
  } = options;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  await document.fonts.ready;

  const grad = ctx.createLinearGradient(0, 0, 0, 900);
  grad.addColorStop(0, '#000');
  grad.addColorStop(1, '#3a0b18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1600, 900);

  if (engine && figureCanvas) {
    const preferBack = payload
      ? Object.entries(payload.heatmap).reduce(
          (sum, [muscleStr, level]) =>
            sum + (BACK_MUSCLE_IDS.has(Number(muscleStr)) ? level : -level),
          0
        ) > 0
      : false;

    if (payload) {
      engine.camera.spin = false;
    } else if (onResetHeroForGeneric) {
      onResetHeroForGeneric();
    }

    const savedRt = engine.camera.rt;
    const savedRb = engine.camera.rb;
    engine.camera.rt = 20;
    engine.camera.rb = 20;
    engine.draw(performance.now());

    const angleDeg = payload
      ? preferBack
        ? 196
        : -24
      : MUSCLES[selectedMuscle].viewAngle;
    engine.camera.yaw = (angleDeg * Math.PI) / 180;
    engine.camera.ty = engine.camera.yaw;
    engine.camera.ox = 0;
    engine.camera.cy = engine.camera.tcy;
    engine.camera.cz = 0;
    engine.camera.dist = engine.camera.tdist;
    engine.camera.zoom = 1;
    engine.camera.tz = 1;
    engine.draw(performance.now());

    const scale = (900 / figureCanvas.height) * 1.06;
    const drawW = figureCanvas.width * scale;
    ctx.drawImage(figureCanvas, 1230 - drawW / 2, -30, drawW, figureCanvas.height * scale);

    engine.camera.rt = savedRt;
    engine.camera.rb = savedRb;
  }

  const setFont = (size: number, weight: number, tracking: number) => {
    ctx.font = `${weight} ${size}px A, -apple-system, system-ui, sans-serif`;
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`;
    }
  };

  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(LOGO_SVG);
  await img.decode().catch(() => {});
  try {
    ctx.drawImage(img, 86, 74, 64, 64);
  } catch {
    // Ignore image draw failure
  }

  ctx.fillStyle = '#fff';
  setFont(46, 700, -1.6);
  ctx.fillText('Gym for Free', 164, 122);

  if (payload) {
    setFont(98, 700, -4);
    ctx.fillText('Workout', 84, 350);
    ctx.fillStyle = '#ff375f';
    ctx.fillText('complete', 84, 458);
    ctx.fillStyle = '#fff';
    setFont(42, 550, -1);
    ctx.fillText(payload.record.name || 'Workout', 90, 560);

    const topMuscles = Object.entries(payload.heatmap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id]) => MUSCLES[Number(id) as MuscleId]?.name)
      .filter(Boolean)
      .join(', ');
    ctx.fillStyle = '#a5a5ac';
    setFont(36, 450, -0.6);
    ctx.fillText(topMuscles, 90, 612);

    const totalSets = payload.record.exercises.reduce(
      (sum, ex) => sum + ex.sets.length,
      0
    );
    const stats: Array<[string, string]> = [
      [String(totalSets), 'sets'],
      ...(payload.record.volume
        ? [
            [
              Math.round(toDisplayWeight(payload.record.volume, unit)).toLocaleString(
                'en-US'
              ),
              `${unit} lifted`,
            ] as [string, string],
          ]
        : []),
      [String(totalWorkouts), totalWorkouts === 1 ? 'workout' : 'workouts'],
    ];

    let x = 90;
    for (const [val, label] of stats) {
      ctx.fillStyle = '#fff';
      setFont(66, 700, -2.5);
      ctx.fillText(val, x, 740);
      const valW = ctx.measureText(val).width;
      ctx.fillStyle = '#a5a5ac';
      setFont(30, 450, -0.4);
      ctx.fillText(label, x, 784);
      x += Math.max(valW, ctx.measureText(label).width) + 56;
    }
  } else {
    setFont(98, 700, -4);
    ctx.fillText('Strength training,', 84, 400);
    ctx.fillStyle = '#ff375f';
    ctx.fillText('muscle by muscle', 84, 508);
    ctx.fillStyle = '#d1d1d6';
    setFont(40, 450, -0.8);
    ctx.fillText('3D exercises, a 12-week plan and a training log', 90, 600);
  }

  const hostLabel =
    typeof window !== 'undefined'
      ? `${window.location.host}${window.location.pathname.replace(/\/$/, '')}`
      : 'Gym for Free';
  ctx.fillStyle = '#a5a5ac';
  setFont(30, 450, -0.4);
  ctx.fillText(hostLabel, 90, 846);
}
