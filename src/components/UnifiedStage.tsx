'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getClipHighlightIds } from '@/data/exerciseCatalog';
import {
  FORMLAB_DATA_CDN, FORMLAB_MUSCLE_TO_STUDIO_ID,
  type FormLabCatalogItem, type UnifiedModelId,
} from '@/data/programs';
import { FormLabPlayer } from '@/lib/formLab/player';
import { Dropdown } from './Dropdown';
import { Icon } from './Icon';

const models = [
  { id: 'athlete', label: 'Natural', detail: 'Athletic wear' },
  { id: 'anatomy', label: 'Anatomy', detail: 'Muscle detail' },
  { id: 'lab-f', label: 'Female', detail: 'Muscle highlights' },
  { id: 'lab-m', label: 'Male', detail: 'Muscle highlights' },
] as const;

function subscribeFullscreen(sync: () => void) {
  document.addEventListener('fullscreenchange', sync);
  return () => document.removeEventListener('fullscreenchange', sync);
}

interface UnifiedStageProps {
  clip: FormLabCatalogItem | null;
  model: UnifiedModelId;
  onModelChange: (model: UnifiedModelId) => void;
  selectedMuscleIdx?: number;
  onSelectMuscleIdx?: (idx: number) => void;
  activeMistakeId?: string | null;
  onSelectMistakeId?: (id: string | null) => void;
  compact?: boolean;
}

export function UnifiedStage({
  clip, model, onModelChange, selectedMuscleIdx = 0, onSelectMuscleIdx,
  activeMistakeId, onSelectMistakeId, compact,
}: UnifiedStageProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const fullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenEnabled ? Boolean(document.fullscreenElement) : null,
    () => null,
  );
  const [fullscreenDenied, setFullscreenDenied] = useState(false);
  const playerRef = useRef<FormLabPlayer | null>(null);
  const pick = useRef(onSelectMuscleIdx);
  const [attempt, setAttempt] = useState(0);
  const key = `${clip?.id}:${model}:${attempt}`;
  const [status, setStatus] = useState({ key: '', failed: false });
  const ready = status.key === key && !status.failed;
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [frame, setFrame] = useState(0);
  const [total, setTotal] = useState(1);
  const [comparison, setComparison] = useState({ clipId: '', id: '' });
  const mistakeId = onSelectMistakeId ? activeMistakeId : comparison.clipId === clip?.id ? comparison.id : '';
  const mistake = clip?.mistakes.find((m) => m.id === mistakeId);

  useEffect(() => { pick.current = onSelectMuscleIdx; }, [onSelectMuscleIdx]);
  useEffect(() => {
    if (!canvas.current) return;
    const player = new FormLabPlayer(canvas.current, {
      dataUrl: FORMLAB_DATA_CDN,
      accent: 0xff583c,
      onFrame: (f, frames) => { setFrame(f); setTotal(frames); },
      onMusclePick: (index) => pick.current?.(index),
    });
    playerRef.current = player;
    return () => { player.dispose(); playerRef.current = null; };
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!clip || !player) return;
    let cancelled = false;
    player.load(clip.id, model, clip.muscles.map((m) => m.share), getClipHighlightIds(clip))
      .then((ok) => { if (ok && !cancelled) setStatus({ key, failed: false }); })
      .catch(() => { if (!cancelled) setStatus({ key, failed: true }); });
    return () => { cancelled = true; };
  }, [clip, model, key]);

  useEffect(() => {
    const player = playerRef.current;
    if (!clip || !player || !ready) return;
    const base = getClipHighlightIds(clip);
    const chosen = clip.muscles[selectedMuscleIdx];
    const id = FORMLAB_MUSCLE_TO_STUDIO_ID[chosen?.name] ?? base.primary;
    player.selectMuscle(selectedMuscleIdx);
    player.setGlbHighlight(id, [base.primary, ...base.secondary].filter((m) => m !== id));
  }, [clip, selectedMuscleIdx, ready]);

  useEffect(() => {
    if (ready) playerRef.current?.compareMistake(mistake ?? null);
  }, [mistake, ready]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    player.speed = slow ? 0.5 : 1;
    if (playing) player.play();
    else player.pause();
  }, [playing, slow]);

  const lastFrame = Math.max(1, total - 1);
  return (
    <div ref={stage} className={`stage-shell${compact ? ' stage-compact' : ''}`}>
      <div className="stage-top">
        <Dropdown
          label="Compare form" className={`stage-select${mistake ? ' incorrect' : ''}`}
          icon={<Icon name={mistake ? 'alert' : 'check'} size={17} />}
          value={mistake?.id ?? ''} disabled={!ready}
          options={[{ id: '', label: 'Good form' }, ...(clip?.mistakes ?? [])]}
          onChange={(id) => {
            if (onSelectMistakeId) onSelectMistakeId(id || null);
            else setComparison({ clipId: clip?.id ?? '', id });
          }}
        />
        <Dropdown label="Choose model" className="stage-select" align="end"
          icon={<Icon name="person" size={17} />} value={model}
          options={models} onChange={onModelChange} />
      </div>
      <canvas ref={canvas} className="stage-canvas" aria-label={`${clip?.name ?? 'Exercise'} in 3D`} />
      {!ready && (
        <div className="stage-status" role="status">
          {status.key === key && status.failed
            ? <button onClick={() => setAttempt(attempt + 1)}>Couldn’t load this move. Retry</button>
            : 'Loading movement…'}
        </div>
      )}
      <div className="stage-dock">
        <span className="rotate-hint"><Icon name="rotate" /> Drag to rotate</span>
        <div className="transport-bar">
          <button onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause animation' : 'Play animation'}>
            <Icon name={playing ? 'pause' : 'play'} size={17} />
          </button>
          <input type="range" min={0} max={lastFrame} value={frame}
            style={{ backgroundSize: `${100 * frame / lastFrame}% 100%` }}
            onChange={(e) => { setPlaying(false); playerRef.current?.seek(Number(e.target.value)); }}
            aria-label="Scrub repetition frame" />
          <button aria-label="Toggle slow motion" aria-pressed={slow} onClick={() => setSlow(!slow)}>
            {slow ? '0.5×' : '1×'}
          </button>
          <button aria-label="Reset camera" onClick={() => playerRef.current?.resetCamera()}>
            <Icon name="reset" size={17} />
          </button>
          {fullscreen !== null && !fullscreenDenied && (
            <button aria-label={fullscreen ? 'Exit fullscreen' : 'View fullscreen'}
              title={fullscreen ? 'Exit fullscreen' : 'View fullscreen'}
              onClick={() => {
                const toggle = fullscreen ? document.exitFullscreen() : stage.current?.requestFullscreen();
                toggle?.catch(() => setFullscreenDenied(true));
              }}>
              <Icon name={fullscreen ? 'shrink' : 'expand'} size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
