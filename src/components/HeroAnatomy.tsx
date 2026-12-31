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
import {
  FORMLAB_DATA_CDN,
  findMatchingFormLabItem,
  getFormLabMuscleId,
  type FormLabCatalogItem,
  type UnifiedModelId,
} from '@/data/programs';
import { assetUrl } from '@/lib/assets';
import { createFigureEngine, type FigureEngine } from '@/lib/figureEngine';
import type { FormLabPlayer, FormLabSex } from '@/lib/formLab/player';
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
  modelKind: UnifiedModelId;
  selectedMuscle: MuscleId;
  activeExerciseId: string | null;
  activeFormLabId: string | null;
  formLabCatalog: FormLabCatalogItem[];
  equipmentFilter: EquipmentFilter;
  heroMode: HeroMode;
  guidedActive: boolean;
  config: PlanConfig;
  week: number;
  unit: WeightUnit;
  session: WorkoutSession;
  log: WorkoutLogEntry[];
  onChangeModelKind: (next: UnifiedModelId) => void;
  onSelectMuscle: (id: MuscleId) => void;
  onSelectExercise: (id: string | null) => void;
  onSelectFormLabClip: (clipId: string | null, preferredModel?: UnifiedModelId) => void;
  onChangeEquipmentFilter: (filter: EquipmentFilter) => void;
  onChangeHeroMode: (mode: HeroMode) => void;
  onSurpriseExercise: () => void;
  onAddToPlan: (ex: Exercise) => void;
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

function isLabModel(m: UnifiedModelId): m is 'lab-f' | 'lab-m' {
  return m === 'lab-f' || m === 'lab-m';
}

function splitCue(cue: string): [string, string] {
  const idx = cue.indexOf('. ');
  if (idx < 0) return [cue, ''];
  return [cue.slice(0, idx + 1), cue.slice(idx + 2)];
}

export function HeroAnatomy({
  engineRef,
  canvasRef,
  modelKind,
  selectedMuscle,
  activeExerciseId,
  activeFormLabId,
  formLabCatalog,
  equipmentFilter,
  heroMode,
  guidedActive,
  config,
  week,
  unit,
  session,
  log,
  onChangeModelKind,
  onSelectMuscle,
  onSelectExercise,
  onSelectFormLabClip,
  onChangeEquipmentFilter,
  onChangeHeroMode,
  onSurpriseExercise,
  onAddToPlan,
  onCommitGuidedSet,
  onFinishGuided,
  onOpenShareCard,
  onCloseGuided,
}: HeroAnatomyProps) {
  const effectiveModel: UnifiedModelId =
    guidedActive && isLabModel(modelKind) ? 'athlete' : modelKind;
  const usingLab = isLabModel(effectiveModel);
  const labSex: FormLabSex = effectiveModel === 'lab-m' ? 'male' : 'female';

  const [lastLabModel, setLastLabModel] = useState<'lab-f' | 'lab-m'>('lab-f');
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pausedExerciseId, setPausedExerciseId] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [viewDeg, setViewDeg] = useState<number | null>(null);
  const [hoverTip, setHoverTip] = useState<{
    name: string;
    x: number;
    y: number;
  } | null>(null);

  const labCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const labPlayerRef = useRef<FormLabPlayer | null>(null);
  const [labPlayerReady, setLabPlayerReady] = useState(false);
  const [loadedLabKey, setLoadedLabKey] = useState('');
  const [labPaused, setLabPaused] = useState(false);
  const [labSpeed, setLabSpeed] = useState<number>(1);
  const [mistakeSel, setMistakeSel] = useState<{
    clipId: string;
    id: string | null;
  }>({ clipId: '', id: null });
  const [labMuscleSel, setLabMuscleSel] = useState<{
    clipId: string;
    idx: number;
  }>({ clipId: '', idx: 0 });
  const [panelQuery, setPanelQuery] = useState('');
  const [showAllExtras, setShowAllExtras] = useState(false);

  const [musclePopOpen, setMusclePopOpen] = useState(false);
  const [musclePopStyle, setMusclePopStyle] = useState<React.CSSProperties>({});
  const muscleBtnRef = useRef<HTMLButtonElement>(null);
  const musclePopRef = useRef<HTMLDivElement>(null);

  const paused =
    heroMode === 'm' &&
    activeExerciseId !== null &&
    pausedExerciseId === activeExerciseId;

  const onPickRef = useRef(onSelectMuscle);
  useEffect(() => {
    onPickRef.current = onSelectMuscle;
  }, [onSelectMuscle]);

  const labClipsForMuscle = useMemo(() => {
    if (!formLabCatalog.length) return [];
    return formLabCatalog.filter(
      (item) => getFormLabMuscleId(item) === selectedMuscle
    );
  }, [formLabCatalog, selectedMuscle]);

  const activeStudioExercise = activeExerciseId
    ? EXERCISE_BY_ID[activeExerciseId] ?? null
    : null;

  const activeLabClip = useMemo<FormLabCatalogItem | null>(() => {
    if (!formLabCatalog.length) return null;
    if (activeFormLabId) {
      const exact = formLabCatalog.find((c) => c.id === activeFormLabId);
      if (exact) return exact;
    }
    if (activeStudioExercise) {
      const matched = findMatchingFormLabItem(
        activeStudioExercise.id,
        activeStudioExercise.name,
        formLabCatalog
      );
      if (matched) return matched;
    }
    return labClipsForMuscle[0] ?? formLabCatalog[0] ?? null;
  }, [formLabCatalog, activeFormLabId, activeStudioExercise, labClipsForMuscle]);

  const currentClipId = activeLabClip?.id ?? '';
  const targetLabKey = activeLabClip ? `${activeLabClip.id}:${labSex}` : '';
  const labLoading =
    usingLab && Boolean(targetLabKey) && loadedLabKey !== targetLabKey && !loadError;
  const activeMistakeId =
    mistakeSel.clipId === currentClipId ? mistakeSel.id : null;
  const activeLabMuscleIdx =
    labMuscleSel.clipId === currentClipId ? labMuscleSel.idx : 0;
  const activeMistake = useMemo(
    () => activeLabClip?.mistakes.find((m) => m.id === activeMistakeId) ?? null,
    [activeLabClip, activeMistakeId]
  );

  const currentClipIdRef = useRef(currentClipId);
  useEffect(() => {
    currentClipIdRef.current = currentClipId;
  }, [currentClipId]);

  const updateFraming = useCallback(
    (
      engine: FigureEngine,
      playing: boolean,
      isZoomed: boolean,
      isGuided: boolean
    ) => {
      const desktop = window.innerWidth > 900;
      if (isGuided) {
        engine.camera.tox = 0;
        engine.camera.free = desktop ? 0.5 : 0.88;
        engine.camera.rt = desktop ? 90 : 155;
        engine.camera.rb = desktop ? 60 : 210;
        return;
      }
      engine.camera.rt = desktop ? 128 : 54;
      engine.camera.rb = desktop ? 96 : playing ? 104 : 64;
      engine.camera.tox =
        playing && desktop ? -0.155 : isZoomed && desktop ? -0.11 : 0;
      engine.camera.free = playing && desktop ? 0.62 : 1;
    },
    []
  );

  const handleSwitchModel = (next: UnifiedModelId) => {
    if (next === modelKind) return;
    if (isLabModel(next)) {
      setLastLabModel(next);
      if (heroMode === 'w') onChangeHeroMode('m');
    }
    setReady(false);
    setLoadError(null);
    onChangeModelKind(next);
  };

  // Studio FigureEngine lifecycle ('athlete' | 'anatomy')
  useEffect(() => {
    if (usingLab) {
      engineRef.current = null;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let localEngine: FigureEngine | null = null;

    const isLite =
      window.innerWidth <= 900 ||
      ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ??
        8) <= 4;
    const studioKind = effectiveModel === 'anatomy' ? 'anatomy' : 'athlete';
    const modelUrl =
      studioKind === 'anatomy'
        ? assetUrl(isLite ? 'wm.glb' : 'w.glb')
        : assetUrl(isLite ? 'athlete-lite.glb' : 'athlete.glb');
    const colorUrl = assetUrl(isLite ? 'c2.webp' : 'c4.webp');
    const heightUrl = assetUrl(isLite ? 'h2.webp' : 'h4.webp');

    createFigureEngine(canvas, modelUrl, {
      modelKind: studioKind,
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
        if (studioKind === 'anatomy') {
          engine.setGreyscale(true);
        }
        engine.select(selectedMuscle);
        engine.viewAngle(MUSCLES[selectedMuscle].viewAngle);
        if (activeExerciseId && EXERCISE_BY_ID[activeExerciseId]) {
          engine.play(EXERCISE_BY_ID[activeExerciseId].moveKey);
        }
        updateFraming(engine, Boolean(activeExerciseId), false, guidedActive);
        setReady(true);

        if (studioKind === 'anatomy') {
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
  }, [effectiveModel, usingLab]);

  // Unified FormLabPlayer lifecycle ('lab-f' | 'lab-m')
  useEffect(() => {
    if (!usingLab) return;
    const canvas = labCanvasRef.current;
    if (!canvas) return;
    let dead = false;

    import('@/lib/formLab/player').then(({ FormLabPlayer: Player }) => {
      if (dead || !labCanvasRef.current) return;
      const p = new Player(labCanvasRef.current, {
        dataUrl: FORMLAB_DATA_CDN,
        accent: 0xff4769,
        background: null,
        onMusclePick: (idx) =>
          setLabMuscleSel({ clipId: currentClipIdRef.current, idx }),
      });
      labPlayerRef.current = p;
      setLabPlayerReady(true);
      setReady(true);
    });

    return () => {
      dead = true;
      setLabPlayerReady(false);
      setLoadedLabKey('');
      if (labPlayerRef.current) {
        labPlayerRef.current.dispose();
        labPlayerRef.current = null;
      }
    };
  }, [usingLab, effectiveModel]);

  // Load the active 3D Form Lab motion clip whenever in Lab mode
  useEffect(() => {
    const p = labPlayerRef.current;
    if (!usingLab || !labPlayerReady || !p || !activeLabClip) return;
    let cancelled = false;
    const key = `${activeLabClip.id}:${labSex}`;
    const shares = activeLabClip.muscles.map((m) => m.share);
    p.load(activeLabClip.id, labSex, shares)
      .then((ok) => {
        if (!cancelled && ok) {
          setLoadError(null);
          setLoadedLabKey(key);
          p.speed = labSpeed;
          if (labPaused) p.pause();
          else p.play();
          if (activeMistake) {
            p.compareMistake(activeMistake, true);
          }
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLoadError('Could not load 3D motion clip right now.');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usingLab, labPlayerReady, activeLabClip?.id, labSex]);

  // Smoothly blend Good Form vs. Mistake in place
  useEffect(() => {
    const p = labPlayerRef.current;
    if (!usingLab || !labPlayerReady || !p || labLoading) return;
    p.compareMistake(activeMistake, Boolean(activeMistake));
  }, [usingLab, labPlayerReady, labLoading, activeMistake]);

  // Highlight clicked muscle bar on the Form Lab 3D figure
  useEffect(() => {
    const p = labPlayerRef.current;
    if (!usingLab || !labPlayerReady || !p || activeMistake) return;
    p.selectMuscle(activeLabMuscleIdx);
  }, [usingLab, labPlayerReady, activeLabMuscleIdx, activeMistake]);

  // Sync Form Lab pause & speed
  useEffect(() => {
    const p = labPlayerRef.current;
    if (!usingLab || !p) return;
    p.speed = labSpeed;
    if (labPaused) p.pause();
    else p.play();
  }, [usingLab, labPaused, labSpeed]);

  // Re-frame Studio engine on resize / play / zoom / guided transitions
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || usingLab) return;
    const apply = () =>
      updateFraming(engine, Boolean(activeExerciseId), zoomed, guidedActive);
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [activeExerciseId, zoomed, guidedActive, updateFraming, engineRef, usingLab]);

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

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || guidedActive || usingLab) return;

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
    usingLab,
    heroMode,
    selectedMuscle,
    activeExerciseId,
    guidedActive,
    weeklyStats.heatmap,
    engineRef,
  ]);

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
  const rawStudioExercises = useMemo(
    () => getExercisesForMuscle(selectedMuscle, equipmentFilter),
    [selectedMuscle, equipmentFilter]
  );

  const studioWithLab = useMemo(() => {
    const q = panelQuery.trim().toLowerCase();
    return rawStudioExercises
      .filter((ex) => !q || ex.name.toLowerCase().includes(q))
      .map((ex) => ({
        ex,
        lab: findMatchingFormLabItem(ex.id, ex.name, formLabCatalog),
      }));
  }, [rawStudioExercises, formLabCatalog, panelQuery]);

  const extraLabClips = useMemo(() => {
    const pairedIds = new Set(
      studioWithLab.map((item) => item.lab?.id).filter(Boolean)
    );
    const q = panelQuery.trim().toLowerCase();
    const pool = q
      ? formLabCatalog.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.muscles.some((m) => m.name.toLowerCase().includes(q))
        )
      : labClipsForMuscle;
    return pool.filter((c) => !pairedIds.has(c.id));
  }, [studioWithLab, labClipsForMuscle, formLabCatalog, panelQuery]);

  const visibleExtraLabClips = showAllExtras
    ? extraLabClips
    : extraLabClips.slice(0, 10);

  const spriteUrl = assetUrl(
    effectiveModel === 'anatomy' ? 't-anatomy.webp' : 't.webp'
  );

  const handleViewAngle = (deg: number) => {
    setViewDeg(deg);
    engineRef.current?.viewAngle(deg);
  };

  const handleTogglePause = () => {
    if (usingLab) {
      setLabPaused((p) => !p);
      return;
    }
    const next = !paused;
    setPausedExerciseId(next ? activeExerciseId : null);
    engineRef.current?.pause(next);
  };

  const handleZoom = (delta: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.zoom(engine.camera.tz + delta, selectedMuscle);
  };

  const handleTriggerMistake = (
    clip: FormLabCatalogItem,
    mistakeId: string | null
  ) => {
    setMistakeSel({ clipId: clip.id, id: mistakeId });
    onSelectFormLabClip(clip.id, usingLab ? effectiveModel : lastLabModel);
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

  const stageTitle = usingLab
    ? activeLabClip?.name ?? ''
    : activeStudioExercise?.name ?? '';

  const heroClassName = [
    !ready ? 'wait' : '',
    activeStudioExercise || usingLab ? 'play' : '',
    zoomed ? 'zm' : '',
    guidedActive ? 'go' : '',
    usingLab ? 'lab-mode' : '',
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
          One 3D studio with 4 switchable figures, 684 motion-captured exercises
          with live form-mistake comparisons, an adaptive 12-week blueprint, and
          synced daily macros. Free, no account.
        </p>
        <div className="row">
          <a className="bt" href="#plan">
            Build your blueprint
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
        {usingLab ? (
          <canvas
            key={effectiveModel}
            ref={labCanvasRef}
            id="cv"
            className="lab-hero-cv"
            aria-label="Interactive 3D motion-capture form comparison figure"
          />
        ) : (
          <canvas
            key={effectiveModel}
            ref={canvasRef}
            id="cv"
            tabIndex={0}
            role="img"
            aria-label="3D model showing muscles. Use the muscle menu to choose one."
            onKeyDown={handleCanvasKeyDown}
          />
        )}

        <span id="ld">
          {loadError || (usingLab && labLoading ? 'Loading 3D motion clip…' : 'Loading the figure')}
        </span>

        {usingLab && labLoading && (
          <div className="hero-lab-pill-load" role="status">
            <span className="lab-spin" aria-hidden="true" />
            <span>Streaming 3D clip…</span>
          </div>
        )}

        <div id="mvl" hidden={!stageTitle}>
          <span id="mvn">{stageTitle}</span>
          {usingLab && (
            <span className={`mvn-tag${activeMistake ? ' err' : ' ok'}`}>
              {activeMistake ? `Mistake · ${activeMistake.label}` : 'Good Form'}
            </span>
          )}
        </div>

        {/* Unified 4-Model Selector grouped under one Model Category */}
        <div className="msw" role="group" aria-label="Choose 3D model">
          <span className="msw-grp">Studio</span>
          <button
            type="button"
            aria-pressed={effectiveModel === 'athlete'}
            onClick={() => handleSwitchModel('athlete')}
            title="180k realistic female athlete"
          >
            Athlete
          </button>
          <button
            type="button"
            aria-pressed={effectiveModel === 'anatomy'}
            onClick={() => handleSwitchModel('anatomy')}
            title="180k 4K sculpted anatomy figure"
          >
            Anatomy
          </button>
          <span className="msw-div" aria-hidden="true" />
          <span className="msw-grp">MoCap</span>
          <button
            type="button"
            aria-pressed={effectiveModel === 'lab-f'}
            onClick={() => handleSwitchModel('lab-f')}
            title="684 motion-captured exercises with 3D mistakes (Female)"
          >
            Lab ♀
          </button>
          <button
            type="button"
            aria-pressed={effectiveModel === 'lab-m'}
            onClick={() => handleSwitchModel('lab-m')}
            title="684 motion-captured exercises with 3D mistakes (Male)"
          >
            Lab ♂
          </button>
        </div>

        <div className="ct">
          {usingLab ? (
            <>
              <button
                type="button"
                className={`ct-pill${!activeMistake ? ' ok' : ' err'}`}
                onClick={() => {
                  if (activeLabClip) {
                    handleTriggerMistake(activeLabClip, null);
                  }
                }}
              >
                {activeMistake ? `Mistake: ${activeMistake.label}` : 'Good Form'}
              </button>
              <button
                type="button"
                onClick={() => setLabSpeed((s) => (s === 1 ? 0.5 : 1))}
                title="Toggle half-speed playback"
              >
                {labSpeed === 1 ? '1×' : '0.5×'}
              </button>
              <button
                type="button"
                id="pz"
                aria-pressed={labPaused}
                onClick={handleTogglePause}
              >
                {labPaused ? 'Play' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={() => handleSwitchModel('athlete')}
                title="Switch back to Studio Athlete"
              >
                Studio
              </button>
            </>
          ) : (
            <>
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
                hidden={!activeStudioExercise}
                onClick={() => onSelectExercise(null)}
              >
                <svg viewBox="0 0 20 20">
                  <path d="M5 5l10 10M15 5L5 15" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Right panel: Unified Muscle, Exercise, EMG & Mistake Explorer */}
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
            onClick={() => {
              if (usingLab) handleSwitchModel('anatomy');
              onChangeHeroMode('w');
            }}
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

            <div className="pn-filter-row">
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
              <input
                type="search"
                className="pn-search"
                value={panelQuery}
                onChange={(e) => {
                  setPanelQuery(e.target.value);
                  setShowAllExtras(false);
                }}
                placeholder={`Filter ${currentMuscle.name.toLowerCase()} or 684 clips…`}
                aria-label="Filter exercises"
              />
            </div>

            <div id="xl">
              {studioWithLab.length > 0 && (
                <div className="xl-sec-hd">
                  <span>Core Studio · All 4 Models</span>
                  <em>{studioWithLab.length}</em>
                </div>
              )}

              {studioWithLab.length === 0 && extraLabClips.length === 0 ? (
                <p className="wu">
                  No exercises matched for {currentMuscle.name.toLowerCase()}.
                  Try clearing the filter or switching to All.
                </p>
              ) : (
                studioWithLab.map(({ ex, lab }) => {
                  const isOpen =
                    activeExerciseId === ex.id ||
                    (usingLab && lab !== null && activeLabClip?.id === lab.id);
                  const [firstSentence, restCue] = splitCue(ex.cue);
                  return (
                    <div key={ex.id} className={`x${isOpen ? ' op' : ''}`}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => {
                          if (isOpen) {
                            onSelectExercise(null);
                          } else {
                            onSelectExercise(ex.id);
                            if (lab) {
                              setMistakeSel({ clipId: lab.id, id: null });
                              onSelectFormLabClip(lab.id);
                            }
                          }
                        }}
                      >
                        <span
                          className="th"
                          style={getThumbnailSpriteStyle(ex.moveKey, spriteUrl)}
                        />
                        <span>
                          <b>{ex.name}</b>
                          <span>
                            {EQUIPMENT_LABELS[ex.equipment]}
                            {lab && lab.mistakes.length > 0
                              ? ` · ${lab.mistakes.length} mistake 3D`
                              : ex.secondaryMuscles.length > 0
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

                          {lab && (
                            <div className="xb-lab">
                              <div className="xb-emg">
                                {lab.muscles.slice(0, 3).map((m, idx) => (
                                  <button
                                    key={m.name}
                                    type="button"
                                    className={`xb-emg-pill${usingLab && !activeMistake && activeLabMuscleIdx === idx ? ' on' : ''}`}
                                    onClick={() => {
                                      setLabMuscleSel({ clipId: lab.id, idx });
                                      if (!usingLab) {
                                        onSelectFormLabClip(lab.id, lastLabModel);
                                      } else {
                                        setMistakeSel({ clipId: lab.id, id: null });
                                      }
                                    }}
                                  >
                                    <span>{m.name}</span>
                                    <b>{Math.round(m.share * 100)}%</b>
                                  </button>
                                ))}
                              </div>

                              {lab.mistakes.length > 0 && (
                                <div className="xb-mistakes">
                                  <span className="xb-m-lbl">
                                    3D Form Compare:
                                  </span>
                                  <button
                                    type="button"
                                    className={`xb-m-chip ok${usingLab && activeLabClip?.id === lab.id && !activeMistakeId ? ' on' : ''}`}
                                    onClick={() =>
                                      handleTriggerMistake(lab, null)
                                    }
                                  >
                                    ✓ Good Form
                                  </button>
                                  {lab.mistakes.map((m) => (
                                    <button
                                      key={m.id}
                                      type="button"
                                      className={`xb-m-chip err${usingLab && activeLabClip?.id === lab.id && activeMistakeId === m.id ? ' on' : ''}`}
                                      onClick={() =>
                                        handleTriggerMistake(lab, m.id)
                                      }
                                    >
                                      ! {m.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="row">
                            <button
                              type="button"
                              className="bt sm"
                              onClick={() => onAddToPlan(ex)}
                            >
                              Use in my plan
                            </button>
                            {!usingLab && (
                              <button
                                type="button"
                                className="bt gh sm"
                                onClick={() => onSelectExercise(null)}
                              >
                                Stand still
                              </button>
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}

              {extraLabClips.length > 0 && (
                <>
                  <div className="xl-sec-hd mocap">
                    <span>
                      {panelQuery.trim()
                        ? 'MoCap Library Matches'
                        : `More ${currentMuscle.name} · 684 MoCap`}
                    </span>
                    <em>{extraLabClips.length}</em>
                  </div>

                  {visibleExtraLabClips.map((clip) => {
                    const isOpen =
                      usingLab && activeLabClip?.id === clip.id;
                    return (
                      <div
                        key={clip.id}
                        className={`x x-mocap${isOpen ? ' op' : ''}`}
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => {
                            setMistakeSel({ clipId: clip.id, id: null });
                            onSelectFormLabClip(
                              clip.id,
                              usingLab ? effectiveModel : lastLabModel
                            );
                          }}
                        >
                          <span className="th th-mocap" aria-hidden="true">
                            3D
                          </span>
                          <span>
                            <b>{clip.name}</b>
                            <span>
                              {clip.muscles[0]?.name ?? currentMuscle.name}
                              {clip.muscles[0]
                                ? ` ${Math.round(clip.muscles[0].share * 100)}%`
                                : ''}
                              {clip.mistakes.length > 0
                                ? ` · ${clip.mistakes.length} mistake${clip.mistakes.length === 1 ? '' : 's'}`
                                : ''}
                            </span>
                          </span>
                          <i aria-hidden="true" />
                        </button>

                        {isOpen && (
                          <div className="xb">
                            <div className="xb-lab">
                              <div className="xb-emg">
                                {clip.muscles.slice(0, 4).map((m, idx) => (
                                  <button
                                    key={m.name}
                                    type="button"
                                    className={`xb-emg-pill${!activeMistake && activeLabMuscleIdx === idx ? ' on' : ''}`}
                                    onClick={() => {
                                      setMistakeSel({ clipId: clip.id, id: null });
                                      setLabMuscleSel({ clipId: clip.id, idx });
                                    }}
                                  >
                                    <span>{m.name}</span>
                                    <b>{Math.round(m.share * 100)}%</b>
                                  </button>
                                ))}
                              </div>

                              <div className="xb-mistakes">
                                <span className="xb-m-lbl">
                                  3D Form Compare:
                                </span>
                                <button
                                  type="button"
                                  className={`xb-m-chip ok${!activeMistakeId ? ' on' : ''}`}
                                  onClick={() =>
                                    handleTriggerMistake(clip, null)
                                  }
                                >
                                  ✓ Good Form
                                </button>
                                {clip.mistakes.map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    className={`xb-m-chip err${activeMistakeId === m.id ? ' on' : ''}`}
                                    onClick={() =>
                                      handleTriggerMistake(clip, m.id)
                                    }
                                  >
                                    ! {m.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {extraLabClips.length > 10 && (
                    <button
                      type="button"
                      className="xl-more"
                      onClick={() => setShowAllExtras((v) => !v)}
                    >
                      {showAllExtras
                        ? 'Show fewer MoCap variations'
                        : `Show all ${extraLabClips.length} ${currentMuscle.name} MoCap clips →`}
                    </button>
                  )}
                </>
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
                    setShowAllExtras(false);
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
        hidden={!hoverTip || guidedActive || usingLab}
        style={
          hoverTip
            ? { left: `${hoverTip.x}px`, top: `${hoverTip.y}px` }
            : undefined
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
