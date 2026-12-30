'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EXERCISE_BY_ID, getExercisesForMuscle } from '@/data/exercises';
import {
  EQUIPMENT_LABELS,
  MUSCLE_GROUPS,
  MUSCLE_IDS,
  MUSCLES,
} from '@/data/muscles';
import { getThumbnailSpriteStyle } from '@/data/poses';
import { assetUrl } from '@/lib/assets';
import {
  createFigureEngine,
  type FigureEngine,
  type FigureModelKind,
} from '@/lib/figureEngine';
import {
  computePlannedWeeklyVolume,
  computeWeeklyLoggedVolume,
  volumeToHeatmap,
} from '@/lib/progression';
import { GuidedWorkoutOverlay } from '@/components/GuidedWorkoutOverlay';
import type {
  EquipmentFilter,
  Exercise,
  HeroMode,
  MuscleId,
  PlanConfig,
  ShareCardPayload,
  WeightUnit,
  WorkoutLogEntry,
  WorkoutSession,
} from '@/types/gym';

interface HeroAnatomyProps {
  engineRef: React.RefObject<FigureEngine | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  selectedMuscle: MuscleId;
  activeExerciseId: string | null;
  equipmentFilter: EquipmentFilter;
  heroMode: HeroMode;
  guidedActive: boolean;
  config: PlanConfig;
  week: number;
  unit: WeightUnit;
  session: WorkoutSession;
  log: WorkoutLogEntry[];
  onSelectMuscle: (id: MuscleId) => void;
  onSelectExercise: (id: string | null) => void;
  onChangeEquipmentFilter: (filter: EquipmentFilter) => void;
  onChangeHeroMode: (mode: HeroMode) => void;
  onSurpriseExercise: () => void;
  onAddToPlan: (ex: Exercise) => void;
  onCompareInFormLab: (exerciseId: string, exerciseName: string) => void;
  onCommitGuidedSet: (
    exIdx: number,
    setIdx: number,
    w: string,
    r: string
  ) => void;
  onFinishGuided: () => ShareCardPayload | null;
  onOpenShareCard: (payload: ShareCardPayload) => void;
  onCloseGuided: () => void;
}

const GEAR_FILTER_OPTIONS: Array<[EquipmentFilter, string]> = [
  ['all', 'All'],
  ['b', 'No gear'],
  ['d', 'Dumbbells'],
  ['g', 'Gym'],
];

const CORE_HEATMAP_MUSCLES = new Set([1, 2, 4, 5, 7, 9, 10, 11, 12, 13, 15, 16]);

function splitCue(cue: string): [string, string] {
  const idx = cue.indexOf('. ');
  if (idx < 0) return [cue, ''];
  return [cue.slice(0, idx + 1), cue.slice(idx + 2)];
}

export function HeroAnatomy({
  engineRef,
  canvasRef,
  selectedMuscle,
  activeExerciseId,
  equipmentFilter,
  heroMode,
  guidedActive,
  config,
  week,
  unit,
  session,
  log,
  onSelectMuscle,
  onSelectExercise,
  onChangeEquipmentFilter,
  onChangeHeroMode,
  onSurpriseExercise,
  onAddToPlan,
  onCompareInFormLab,
  onCommitGuidedSet,
  onFinishGuided,
  onOpenShareCard,
  onCloseGuided,
}: HeroAnatomyProps) {
  const [modelKind, setModelKind] = useState<FigureModelKind>(() => {
    if (typeof window === 'undefined') return 'athlete';
    try {
      return window.localStorage.getItem('gff-model') === 'anatomy'
        ? 'anatomy'
        : 'athlete';
    } catch {
      return 'athlete';
    }
  });
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pausedExerciseId, setPausedExerciseId] = useState<string | null>(null);
  const paused =
    heroMode === 'm' &&
    activeExerciseId !== null &&
    pausedExerciseId === activeExerciseId;
  const [zoomed, setZoomed] = useState(false);
  const [viewDeg, setViewDeg] = useState<number | null>(null);
  const [hoverTip, setHoverTip] = useState<{
    name: string;
    x: number;
    y: number;
  } | null>(null);

  const [musclePopOpen, setMusclePopOpen] = useState(false);
  const [musclePopStyle, setMusclePopStyle] = useState<React.CSSProperties>({});
  const muscleBtnRef = useRef<HTMLButtonElement>(null);
  const musclePopRef = useRef<HTMLDivElement>(null);

  // Keep latest callbacks in refs so Three.js engine doesn't re-init
  const onPickRef = useRef(onSelectMuscle);
  useEffect(() => {
    onPickRef.current = onSelectMuscle;
  }, [onSelectMuscle]);

  // Apply camera framing whenever layout mode changes
  const updateFraming = useCallback(
    (engine: FigureEngine, playing: boolean, isZoomed: boolean, isGuided: boolean) => {
      const desktop = window.innerWidth > 900;
      if (isGuided) {
        engine.camera.tox = 0;
        engine.camera.free = desktop ? 0.5 : 0.88;
        engine.camera.rt = desktop ? 90 : 155;
        engine.camera.rb = desktop ? 60 : 210;
        return;
      }
      engine.camera.rt = desktop ? 72 : 10;
      engine.camera.rb = desktop ? 100 : playing ? 104 : 64;
      engine.camera.tox = playing && desktop ? -0.155 : isZoomed && desktop ? -0.11 : 0;
      engine.camera.free = playing && desktop ? 0.62 : 1;
    },
    []
  );

  const handleSwitchModel = (next: FigureModelKind) => {
    if (next === modelKind) return;
    setReady(false);
    setLoadError(null);
    setModelKind(next);
    try {
      window.localStorage.setItem('gff-model', next);
    } catch {
      // Ignore storage failures in private browsing
    }
  };

  // Initialize Three.js figure whenever modelKind switches
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let localEngine: FigureEngine | null = null;

    const isLite =
      window.innerWidth <= 900 ||
      ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
    const modelUrl =
      modelKind === 'anatomy'
        ? assetUrl(isLite ? 'wm.glb' : 'w.glb')
        : assetUrl(isLite ? 'athlete-lite.glb' : 'athlete.glb');
    const colorUrl = assetUrl(isLite ? 'c2.webp' : 'c4.webp');
    const heightUrl = assetUrl(isLite ? 'h2.webp' : 'h4.webp');

    createFigureEngine(canvas, modelUrl, {
      modelKind,
      small: isLite,
      keep: true,
      pick: (id) => {
        onPickRef.current(id);
      },
      hover: (id, ev) => {
        if (id && ev && MUSCLES[id]) {
          setHoverTip({ name: MUSCLES[id].name, x: ev.clientX, y: ev.clientY });
        } else {
          setHoverTip(null);
        }
      },
      drag: () => {
        setViewDeg(null);
      },
      zoomed: (z) => {
        setZoomed(z);
      },
    })
      .then((engine) => {
        if (cancelled) {
          engine.dispose();
          return;
        }
        localEngine = engine;
        engineRef.current = engine;
        if (modelKind === 'anatomy') {
          engine.setGreyscale(true);
        }
        engine.select(selectedMuscle);
        engine.viewAngle(MUSCLES[selectedMuscle].viewAngle);
        if (activeExerciseId && EXERCISE_BY_ID[activeExerciseId]) {
          engine.play(activeExerciseId);
        }
        updateFraming(engine, Boolean(activeExerciseId), false, guidedActive);
        setReady(true);

        if (modelKind === 'anatomy') {
          window.setTimeout(() => {
            if (!cancelled) {
              void engine.loadHdTextures(colorUrl, heightUrl).catch(() => {});
            }
          }, isLite ? 500 : 60);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('3D figure needs WebGL to display.');
        }
      });

    return () => {
      cancelled = true;
      if (localEngine) {
        localEngine.dispose();
        if (engineRef.current === localEngine) {
          engineRef.current = null;
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKind]);

  // Re-frame on resize / play / zoom / guided transitions
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const apply = () =>
      updateFraming(engine, Boolean(activeExerciseId), zoomed, guidedActive);
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [activeExerciseId, zoomed, guidedActive, updateFraming, engineRef]);

  // Weekly volume data for "My week" heatmap
  const weeklyStats = useMemo(() => {
    const logged = computeWeeklyLoggedVolume(log);
    const hasLogged = Object.keys(logged).length > 0;
    const source = hasLogged ? logged : computePlannedWeeklyVolume(config, week);
    const sortedMuscles = [...MUSCLE_IDS].sort(
      (a, b) => (source[b] || 0) - (source[a] || 0)
    );
    const missed = sortedMuscles.filter(
      (m) => !(source[m] >= 1) && CORE_HEATMAP_MUSCLES.has(m)
    );
    return {
      hasLogged,
      source,
      heatmap: volumeToHeatmap(source),
      sortedMuscles,
      missed,
    };
  }, [log, config, week]);

  // Sync engine muscle selection, exercise playback, and heatmap
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || guidedActive) return;

    if (heroMode === 'w') {
      engine.play(null);
      engine.setHeatmap(weeklyStats.heatmap);
      engine.pause(false);
      engine.camera.spin = true;
      return;
    }

    engine.setHeatmap(null);

    if (activeExerciseId && EXERCISE_BY_ID[activeExerciseId]) {
      const ex = EXERCISE_BY_ID[activeExerciseId];
      engine.select(ex.primaryMuscle, ex.secondaryMuscles);
      engine.play(ex.moveKey);
      engine.pause(false);
    } else {
      engine.play(null);
      engine.select(selectedMuscle);
      engine.viewAngle(MUSCLES[selectedMuscle].viewAngle);
      engine.pause(false);
    }
  }, [
    ready,
    heroMode,
    selectedMuscle,
    activeExerciseId,
    guidedActive,
    weeklyStats.heatmap,
    engineRef,
  ]);

  // Close muscle popover on outside click / Escape
  useEffect(() => {
    if (!musclePopOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !musclePopRef.current?.contains(target) &&
        !muscleBtnRef.current?.contains(target)
      ) {
        setMusclePopOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMusclePopOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [musclePopOpen]);

  const toggleMusclePopover = () => {
    if (musclePopOpen) {
      setMusclePopOpen(false);
      return;
    }
    const btn = muscleBtnRef.current;
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const popW = Math.min(390, window.innerWidth - 24);
      const left = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - popW - 12)
      );
      const top = Math.min(rect.bottom + 8, window.innerHeight - 340);
      setMusclePopStyle({
        left: `${left}px`,
        top: `${Math.max(12, top)}px`,
        width: `${popW}px`,
        maxHeight: `${Math.min(480, window.innerHeight - 24)}px`,
      });
    }
    setMusclePopOpen(true);
  };

  const currentMuscle = MUSCLES[selectedMuscle];
  const exercisesForMuscle = useMemo(
    () => getExercisesForMuscle(selectedMuscle, equipmentFilter),
    [selectedMuscle, equipmentFilter]
  );
  const activeExercise = activeExerciseId
    ? EXERCISE_BY_ID[activeExerciseId] ?? null
    : null;
  const spriteUrl = assetUrl(
    modelKind === 'anatomy' ? 't-anatomy.webp' : 't.webp'
  );

  const handleViewAngle = (deg: number) => {
    setViewDeg(deg);
    engineRef.current?.viewAngle(deg);
  };

  const handleTogglePause = () => {
    const next = !paused;
    setPausedExerciseId(next ? activeExerciseId : null);
    engineRef.current?.pause(next);
  };

  const handleZoom = (delta: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.zoom(engine.camera.tz + delta, selectedMuscle);
  };

  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      engine.camera.spin = false;
      const step = (e.key === 'ArrowLeft' ? 1 : -1) * 0.25;
      engine.camera.ty += step;
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      handleZoom(0.4);
    } else if (e.key === '-') {
      e.preventDefault();
      handleZoom(-0.4);
    } else if (e.key === ' ') {
      e.preventDefault();
      handleTogglePause();
    }
  };

  const heroClassName = [
    !ready ? 'wait' : '',
    activeExercise ? 'play' : '',
    zoomed ? 'zm' : '',
    guidedActive ? 'go' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div id="hero" className={heroClassName}>
      <div className="hl">
        <h1>
          Strength training, <em>muscle by muscle</em>
        </h1>
        <p>
          Dual 3D studio figures, a 684-clip Form Lab with mistake breakdowns,
          12 curated splits, and a live macro engine. Free, no account.
        </p>
        <div className="row">
          <a className="bt" href="#plan">
            Build a plan
          </a>
          <a className="bt gh" href="#lab">
            3D Form Lab
          </a>
          <button
            type="button"
            className="bt gh"
            id="surp"
            onClick={onSurpriseExercise}
          >
            Random move
          </button>
        </div>
      </div>

      <div className="fg">
        <canvas
          key={modelKind}
          ref={canvasRef}
          id="cv"
          tabIndex={0}
          role="img"
          aria-label="3D model showing muscles. Use the muscle menu to choose one."
          onKeyDown={handleCanvasKeyDown}
        />
        <span id="ld">{loadError || 'Loading the figure'}</span>

        <div id="mvl" hidden={!activeExercise}>
          <span id="mvn">{activeExercise?.name || ''}</span>
        </div>

        <div className="msw" role="group" aria-label="3D model style">
          <button
            type="button"
            aria-pressed={modelKind === 'athlete'}
            onClick={() => handleSwitchModel('athlete')}
          >
            Athlete
          </button>
          <button
            type="button"
            aria-pressed={modelKind === 'anatomy'}
            onClick={() => handleSwitchModel('anatomy')}
          >
            Anatomy
          </button>
        </div>

        <div className="ct">
          {[
            [0, 'Front'],
            [90, 'Side'],
            [180, 'Back'],
          ].map(([deg, label]) => (
            <button
              key={deg}
              type="button"
              aria-pressed={viewDeg === deg}
              onClick={() => handleViewAngle(deg as number)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            id="pz"
            aria-pressed={paused}
            onClick={handleTogglePause}
          >
            {paused ? 'Play' : 'Pause'}
          </button>
          <button
            type="button"
            id="zo"
            aria-label="Zoom out"
            onClick={() => handleZoom(-0.45)}
          >
            &minus;
          </button>
          <button
            type="button"
            id="zi"
            aria-label="Zoom in"
            onClick={() => handleZoom(0.45)}
          >
            +
          </button>
          <button
            type="button"
            id="mvx"
            aria-label="Close exercise"
            hidden={!activeExercise}
            onClick={() => onSelectExercise(null)}
          >
            <svg viewBox="0 0 20 20">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Right panel: Muscles / My week */}
      <div className="pn">
        <div className="seg" id="mt" role="group" aria-label="View">
          <button
            type="button"
            aria-pressed={heroMode === 'm'}
            onClick={() => onChangeHeroMode('m')}
          >
            Muscles
          </button>
          <button
            type="button"
            aria-pressed={heroMode === 'w'}
            onClick={() => onChangeHeroMode('w')}
          >
            My week
          </button>
        </div>

        {heroMode === 'w' ? (
          <div id="wkp">
            <div className="wkh">
              {weeklyStats.hasLogged ? 'Last 7 days' : 'Your plan'}
            </div>
            <p className="wks1">
              {weeklyStats.hasLogged
                ? 'Sets you logged in the past week. Tap a muscle for exercises.'
                : 'Planned weekly sets from your 12-week plan. Log a workout to track your real week.'}
              {weeklyStats.missed.length > 0
                ? ` Light on ${weeklyStats.missed
                    .slice(0, 3)
                    .map((id) => MUSCLES[id].name.toLowerCase())
                    .join(', ')}.`
                : ''}
            </p>
            <div className="wkl">
              {weeklyStats.sortedMuscles.map((mId) => {
                const sets = Math.round(weeklyStats.source[mId] || 0);
                const pct = Math.min(100, Math.round((sets / 14) * 100));
                return (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => {
                      onChangeHeroMode('m');
                      onSelectMuscle(mId);
                    }}
                  >
                    <span>{MUSCLES[mId].name}</span>
                    <i style={{ ['--v' as string]: `${pct}%` }} />
                    <b>{sets}</b>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div id="pm">
            <button
              ref={muscleBtnRef}
              type="button"
              className="ms"
              id="mu"
              aria-haspopup="true"
              aria-expanded={musclePopOpen}
              onClick={toggleMusclePopover}
            >
              <span id="mun">{currentMuscle.name}</span>
              <svg viewBox="0 0 20 20" fill="none" strokeWidth="3">
                <path d="M4 7l6 6 6-6" />
              </svg>
            </button>

            <p id="md">{currentMuscle.description}</p>

            <div className="seg" id="gs" role="group" aria-label="Equipment">
              {GEAR_FILTER_OPTIONS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={equipmentFilter === key}
                  onClick={() => onChangeEquipmentFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div id="xl">
              {exercisesForMuscle.length === 0 ? (
                <p className="wu">
                  No exercises in this equipment filter for{' '}
                  {currentMuscle.name.toLowerCase()}. Try switching to All.
                </p>
              ) : (
                exercisesForMuscle.map((ex) => {
                  const isOpen = activeExerciseId === ex.id;
                  const [firstSentence, restCue] = splitCue(ex.cue);
                  return (
                    <div
                      key={ex.id}
                      className={`x${isOpen ? ' op' : ''}`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() =>
                          onSelectExercise(isOpen ? null : ex.id)
                        }
                      >
                        <span
                          className="th"
                          style={getThumbnailSpriteStyle(ex.moveKey, spriteUrl)}
                        />
                        <span>
                          <b>{ex.name}</b>
                          <span>
                            {EQUIPMENT_LABELS[ex.equipment]}
                            {ex.secondaryMuscles.length > 0
                              ? ` · + ${ex.secondaryMuscles
                                  .slice(0, 2)
                                  .map((m) => MUSCLES[m].name)
                                  .join(', ')}`
                              : ''}
                          </span>
                        </span>
                        <i aria-hidden="true" />
                      </button>

                      {isOpen ? (
                        <div className="xb">
                          <p>
                            <em>{firstSentence}</em> {restCue}
                          </p>
                          <div className="row">
                            <button
                              type="button"
                              className="bt sm"
                              onClick={() => onAddToPlan(ex)}
                            >
                              Use in my plan
                            </button>
                            <button
                              type="button"
                              className="bt gh sm"
                              onClick={() => onCompareInFormLab(ex.id, ex.name)}
                            >
                              Compare in Form Lab &rarr;
                            </button>
                            <button
                              type="button"
                              className="bt gh sm"
                              onClick={() => onSelectExercise(null)}
                            >
                              Stand still
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}

              <div className="wu">
                <p>
                  <b>Warm-up:</b> {currentMuscle.warmup}.
                </p>
                <p style={{ marginTop: '.35rem' }}>
                  <b>Stretch:</b> {currentMuscle.stretch}.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Muscle selector popover */}
      {musclePopOpen ? (
        <div
          ref={musclePopRef}
          id="pop"
          style={musclePopStyle}
          role="dialog"
          aria-label="Choose a muscle"
        >
          {MUSCLE_GROUPS.map(({ label, muscles }) => (
            <div className="pg" key={label}>
              <span>{label}</span>
              {muscles.map((mId) => (
                <button
                  key={mId}
                  type="button"
                  aria-pressed={mId === selectedMuscle}
                  onClick={() => {
                    onSelectMuscle(mId);
                    setMusclePopOpen(false);
                  }}
                >
                  {MUSCLES[mId].name}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}

      {/* Hover tooltip */}
      <div
        id="tip"
        hidden={!hoverTip || guidedActive}
        style={
          hoverTip ? { left: `${hoverTip.x}px`, top: `${hoverTip.y}px` } : undefined
        }
      >
        {hoverTip?.name || ''}
      </div>

      {/* Fullscreen guided workout overlay */}
      {guidedActive ? (
        <GuidedWorkoutOverlay
          active={guidedActive}
          session={session}
          unit={unit}
          log={log}
          engineRef={engineRef}
          onCommitSet={onCommitGuidedSet}
          onFinishSession={onFinishGuided}
          onOpenShareCard={onOpenShareCard}
          onClose={onCloseGuided}
        />
      ) : null}
    </div>
  );
}
