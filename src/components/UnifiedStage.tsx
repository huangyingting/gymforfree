'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getClipHighlightIds } from '@/data/exerciseCatalog';
import {
  FORMLAB_DATA_CDN,
  FORMLAB_MUSCLE_TO_STUDIO_ID,
  type FormLabCatalogItem,
  type UnifiedModelId,
} from '@/data/programs';
import { FormLabPlayer, type FormMistake } from '@/lib/formLab/player';

export const MODEL_OPTIONS: Array<{
  id: UnifiedModelId;
  label: string;
  short: string;
}> = [
  { id: 'athlete', label: 'Natural', short: 'Natural' },
  { id: 'anatomy', label: 'Anatomy', short: 'Anatomy' },
  { id: 'lab-f', label: 'Female', short: 'Female' },
  { id: 'lab-m', label: 'Male', short: 'Male' },
];

export interface UnifiedStageProps {
  clip: FormLabCatalogItem | null;
  model: UnifiedModelId;
  onModelChange: (model: UnifiedModelId) => void;
  selectedMuscleIdx?: number;
  onSelectMuscleIdx?: (idx: number) => void;
  activeMistakeId?: string | null;
  onSelectMistakeId?: (id: string | null) => void;
  compact?: boolean;
  headerRightExtra?: React.ReactNode;
}

export function UnifiedStage({
  clip,
  model,
  onModelChange,
  selectedMuscleIdx = 0,
  onSelectMuscleIdx,
  activeMistakeId: controlledMistakeId,
  onSelectMistakeId,
  compact = false,
  headerRightExtra,
}: UnifiedStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef<FormLabPlayer | null>(null);
  const onSelectMuscleRef = useRef(onSelectMuscleIdx);
  const [loadedKey, setLoadedKey] = useState<string>('');
  const [errorState, setErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState(false);
  const [frame, setFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(60);
  const [internalMistake, setInternalMistake] = useState<{
    clipId: string;
    id: string | null;
  }>({ clipId: '', id: null });
  const [showingWrong, setShowingWrong] = useState(true);

  const expectedKey = clip ? `${clip.id}:${model}` : '';
  const error = errorState?.key === expectedKey ? errorState.message : null;
  const loading = Boolean(expectedKey) && loadedKey !== expectedKey && !error;

  const mistakeId =
    controlledMistakeId !== undefined
      ? controlledMistakeId
      : internalMistake.clipId === (clip?.id ?? '')
        ? internalMistake.id
        : null;
  const setMistakeId = (next: string | null) => {
    if (onSelectMistakeId) onSelectMistakeId(next);
    else setInternalMistake({ clipId: clip?.id ?? '', id: next });
  };

  useEffect(() => {
    onSelectMuscleRef.current = onSelectMuscleIdx;
  }, [onSelectMuscleIdx]);

  // Mount WebGL FormLabPlayer once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const player = new FormLabPlayer(canvas, {
      dataUrl: FORMLAB_DATA_CDN,
      accent: 0xff4b6e,
      background: null,
      onFrame: (f, total) => {
        setFrame(f);
        setTotalFrames(total || 60);
      },
      onMusclePick: (idx) => {
        onSelectMuscleRef.current?.(idx);
      },
    });
    playerRef.current = player;
    return () => {
      player.dispose();
      playerRef.current = null;
    };
  }, []);

  const highlightIds = useMemo(() => {
    if (!clip) return { primary: 1, secondary: [] as number[] };
    const chosen = clip.muscles[selectedMuscleIdx];
    const base = getClipHighlightIds(clip);
    if (!chosen) return base;
    const chosenId = FORMLAB_MUSCLE_TO_STUDIO_ID[chosen.name] ?? base.primary;
    const rest = [base.primary, ...base.secondary].filter(
      (id, i, arr) => id !== chosenId && arr.indexOf(id) === i
    );
    return { primary: chosenId, secondary: rest.slice(0, 4) };
  }, [clip, selectedMuscleIdx]);

  const highlightRef = useRef(highlightIds);
  useEffect(() => {
    highlightRef.current = highlightIds;
  }, [highlightIds]);

  const modelRef = useRef(model);
  useEffect(() => {
    modelRef.current = model;
  }, [model]);

  // Load clip whenever clip ID changes
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !clip) return;
    let cancelled = false;
    const targetModel = modelRef.current;
    const targetKey = `${clip.id}:${targetModel}`;

    const shares = clip.muscles.map((m) => m.share);
    player
      .load(clip.id, targetModel, shares, highlightRef.current)
      .then((ok) => {
        if (!cancelled && ok) setLoadedKey(targetKey);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorState({
            key: targetKey,
            message:
              err instanceof Error
                ? err.message
                : 'Unable to load 3D motion clip',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clip]);

  const prevModelRef = useRef(model);
  // Hot-swap 3D model without resetting clip or frame!
  useEffect(() => {
    if (prevModelRef.current === model) return;
    prevModelRef.current = model;
    const player = playerRef.current;
    if (!player || !clip) return;
    let cancelled = false;
    const targetKey = `${clip.id}:${model}`;
    player
      .setModel(model)
      .then(() => {
        if (!cancelled) setLoadedKey(targetKey);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorState({
            key: targetKey,
            message:
              err instanceof Error
                ? err.message
                : 'Unable to switch 3D model',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [model, clip]);

  // Sync muscle highlight on both Lab meshes and GLB avatars
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !clip) return;
    player.selectMuscle(selectedMuscleIdx);
    player.setGlbHighlight(highlightIds.primary, highlightIds.secondary);
  }, [selectedMuscleIdx, highlightIds, clip]);

  // Sync playback & speed
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    player.speed = slowMo ? 0.5 : 1;
    if (playing) player.play();
    else player.pause();
  }, [playing, slowMo]);

  // Sync Good Form vs Mistake 3D morph
  const activeMistake: FormMistake | null = useMemo(() => {
    if (!clip || !mistakeId) return null;
    return clip.mistakes.find((m) => m.id === mistakeId) ?? null;
  }, [clip, mistakeId]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !clip) return;
    player.compareMistake(activeMistake, showingWrong);
  }, [activeMistake, showingWrong, clip]);

  const handleToggleMistake = (mId: string | null) => {
    if (mId === null) {
      setMistakeId(null);
      setShowingWrong(true);
      return;
    }
    if (mistakeId === mId) {
      // Toggle between Wrong vs Corrected view on the same mistake
      setShowingWrong((w) => !w);
    } else {
      setMistakeId(mId);
      setShowingWrong(true);
    }
  };

  return (
    <div className={`stage-shell${compact ? ' stage-compact' : ''}`}>
      <canvas
        ref={canvasRef}
        className="stage-canvas"
        aria-label={clip ? `${clip.name} 3D animation` : '3D exercise stage'}
      />

      {/* Top Overlay: Exercise Header + Universal 4-Model Switcher */}
      <div className="stage-top">
        <div className="stage-title-block">
          {clip && (
            <>
              <div className="stage-title-row">
                <h2 className="stage-title">{clip.name}</h2>
                {activeMistake && (
                  <span
                    className={`stage-mode-badge ${showingWrong ? 'is-wrong' : 'is-good'}`}
                  >
                    {showingWrong ? `Mistake: ${activeMistake.label}` : 'Corrected Form'}
                  </span>
                )}
              </div>
              <div className="stage-muscle-pills" role="group" aria-label="Target muscles">
                {clip.muscles.slice(0, 4).map((m, idx) => (
                  <button
                    key={m.name}
                    type="button"
                    className={`muscle-pill${idx === selectedMuscleIdx && !activeMistake ? ' active' : ''}`}
                    onClick={() => {
                      setMistakeId(null);
                      onSelectMuscleIdx?.(idx);
                    }}
                  >
                    <span>{m.name}</span>
                    <em>{Math.round(m.share * 100)}%</em>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="stage-top-right">
          <div className="model-switcher" role="tablist" aria-label="Choose 3D avatar model">
            {MODEL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={model === opt.id}
                className={`model-tab${model === opt.id ? ' active' : ''}`}
                onClick={() => onModelChange(opt.id)}
              >
                {opt.short}
              </button>
            ))}
          </div>
          {headerRightExtra}
        </div>
      </div>

      {/* Subtle Loading / Error indicator */}
      {loading && (
        <div className="stage-status" role="status" aria-live="polite">
          <span className="stage-spinner" />
          <span>Syncing 3D motion…</span>
        </div>
      )}
      {error && !loading && (
        <div className="stage-status is-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* Bottom Dock: Good Form vs Mistake Bar + Transport */}
      <div className="stage-dock">
        {clip && clip.mistakes.length > 0 && (
          <div className="mistake-bar" role="group" aria-label="Form comparison">
            <button
              type="button"
              className={`mistake-chip is-good${!activeMistake ? ' active' : ''}`}
              onClick={() => handleToggleMistake(null)}
            >
              ✓ Good Form
            </button>
            {clip.mistakes.slice(0, 4).map((m) => {
              const isSelected = mistakeId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`mistake-chip${isSelected ? (showingWrong ? ' active is-wrong' : ' active is-good') : ''}`}
                  onClick={() => handleToggleMistake(m.id)}
                  title={
                    isSelected
                      ? 'Click again to compare Wrong vs Good form'
                      : `Preview mistake: ${m.label}`
                  }
                >
                  {isSelected
                    ? showingWrong
                      ? `⚠ ${m.label}`
                      : `✓ Fixed: ${m.label}`
                    : `⚠ ${m.label}`}
                </button>
              );
            })}
          </div>
        )}

        <div className="transport-bar">
          <button
            type="button"
            className="transport-btn"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause animation' : 'Play animation'}
          >
            {playing ? '❚❚' : '▶'}
          </button>

          <input
            type="range"
            className="transport-scrub"
            min={0}
            max={Math.max(1, totalFrames - 1)}
            value={Math.min(frame, Math.max(1, totalFrames - 1))}
            onChange={(e) => {
              setPlaying(false);
              playerRef.current?.seek(Number(e.target.value));
            }}
            aria-label="Scrub repetition frame"
          />

          <button
            type="button"
            className={`transport-chip${slowMo ? ' active' : ''}`}
            onClick={() => setSlowMo((s) => !s)}
            title="Toggle 0.5x slow motion"
          >
            {slowMo ? '0.5×' : '1×'}
          </button>

          <button
            type="button"
            className="transport-chip"
            onClick={() => playerRef.current?.resetCamera()}
            title="Reset 3D camera angle"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
