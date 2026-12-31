'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaqSection } from '@/components/FaqSection';
import { FirstDaySection } from '@/components/FirstDaySection';
import { FuelSection } from '@/components/FuelSection';
import { HeaderNav } from '@/components/HeaderNav';
import { HeroAnatomy } from '@/components/HeroAnatomy';
import { LibrarySection } from '@/components/LibrarySection';
import { PlanSection } from '@/components/PlanSection';
import { SearchDialog, type SearchAction } from '@/components/SearchDialog';
import { ShareDialog } from '@/components/ShareDialog';
import { TrainSection } from '@/components/TrainSection';
import { EXERCISE_BY_ID, EXERCISES } from '@/data/exercises';
import {
  DEFAULT_MACRO_INPUT,
  PLAN_GOAL_TO_MACRO_GOAL,
  SITE_X_URL,
  computeMacroTargets,
  getFormLabMuscleId,
  type FormLabCatalogItem,
  type MacroInput,
  type UnifiedModelId,
} from '@/data/programs';
import { assetUrl } from '@/lib/assets';
import { playRestChime, primeAudioContext } from '@/lib/audio';
import type { FigureEngine } from '@/lib/figureEngine';
import { GOAL_TITLES, generateWeeklyPlan, weekDayKey } from '@/lib/planner';
import {
  buildWorkoutSession,
  firstUnfinishedSetIndex,
  getSetPlaceholder,
  parseNumericInput,
  toKgWeight,
  volumeToHeatmap,
} from '@/lib/progression';
import {
  type BackupPayload,
  decodePlanFromHash,
  DEFAULT_PLAN_CONFIG,
  encodePlanToHash,
  readJson,
  readString,
  writeJson,
  writeString,
} from '@/lib/storage';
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

export function GymApp() {
  const engineRef = useRef<FigureEngine | null>(null);
  const figureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Core persisted app state
  const [hydrated, setHydrated] = useState(false);
  const [config, setConfig] = useState<PlanConfig>(DEFAULT_PLAN_CONFIG);
  const [savedPersonalConfig, setSavedPersonalConfig] = useState<PlanConfig | null>(
    null
  );
  const [week, setWeek] = useState(1);
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const [log, setLog] = useState<WorkoutLogEntry[]>([]);
  const [completedDays, setCompletedDays] = useState<Record<string, boolean>>({});
  const [session, setSession] = useState<WorkoutSession>(() =>
    buildWorkoutSession(DEFAULT_PLAN_CONFIG, 1, 0)
  );
  const [openExIdx, setOpenExIdx] = useState(0);

  // Hero & UI state
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId>(1);
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentFilter>('all');
  const [heroMode, setHeroMode] = useState<HeroMode>('m');
  const [guidedActive, setGuidedActive] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [openResourceIndex, setOpenResourceIndex] = useState<number | null>(null);
  const [shareModal, setShareModal] = useState<{
    open: boolean;
    payload: ShareCardPayload | null;
  }>({ open: false, payload: null });
  const [activeNavSection, setActiveNavSection] = useState('hero');

  // Unified 4-model Studio, Curated Split Presets & Synced Fuel Studio state
  const [modelKind, setModelKind] = useState<UnifiedModelId>('athlete');
  const [formLabCatalog, setFormLabCatalog] = useState<FormLabCatalogItem[]>([]);
  const [activeFormLabId, setActiveFormLabId] = useState<string | null>(null);
  const [selectedSplitId, setSelectedSplitId] = useState<string | null>(null);
  const [appliedSplitTitle, setAppliedSplitTitle] = useState<string | null>(null);
  const [macroInput, setMacroInput] = useState<MacroInput>(DEFAULT_MACRO_INPUT);
  const macros = useMemo(() => computeMacroTargets(macroInput), [macroInput]);

  // Toast notification
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2800);
  }, []);

  // Rest timer (phone log + mobile pill)
  const [restRemaining, setRestRemaining] = useState(0);
  const restEndRef = useRef(0);
  const restIntervalRef = useRef<number | null>(null);

  const stopRestTimer = useCallback(() => {
    if (restIntervalRef.current) {
      window.clearInterval(restIntervalRef.current);
      restIntervalRef.current = null;
    }
    restEndRef.current = 0;
    setRestRemaining(0);
  }, []);

  const startRestTimer = useCallback(
    (seconds: number) => {
      primeAudioContext();
      if (restIntervalRef.current) window.clearInterval(restIntervalRef.current);
      restEndRef.current = Date.now() + seconds * 1000;
      setRestRemaining(seconds);

      restIntervalRef.current = window.setInterval(() => {
        const left = Math.max(0, Math.ceil((restEndRef.current - Date.now()) / 1000));
        setRestRemaining(left);
        if (left <= 0) {
          stopRestTimer();
          playRestChime();
          showToast('Rest finished');
        }
      }, 250);
    },
    [stopRestTimer, showToast]
  );

  const adjustRestTimer = useCallback(
    (delta: number) => {
      if (restEndRef.current <= 0) {
        if (delta > 0) startRestTimer(delta);
        return;
      }
      const nextEnd = restEndRef.current + delta * 1000;
      const left = Math.max(0, Math.ceil((nextEnd - Date.now()) / 1000));
      if (left <= 0) {
        stopRestTimer();
      } else {
        restEndRef.current = nextEnd;
        setRestRemaining(left);
      }
    },
    [startRestTimer, stopRestTimer]
  );

  // Hydrate from localStorage + URL #plan= hash on mount
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const rawCfg = readJson<Partial<PlanConfig>>('plan', DEFAULT_PLAN_CONFIG);
      const storedCfg: PlanConfig = {
        ...DEFAULT_PLAN_CONFIG,
        ...(rawCfg && typeof rawCfg === 'object' ? rawCfg : {}),
      };
      const storedWeek = Math.max(
        1,
        Math.min(12, Number(readString('wk', '1')) || 1)
      );
      const storedUnit: WeightUnit = readString('u', 'kg') === 'lb' ? 'lb' : 'kg';
      const rawLog = readJson<WorkoutLogEntry[]>('log', []);
      const storedLog = Array.isArray(rawLog) ? rawLog : [];
      const rawDone = readJson<Record<string, boolean>>('done', {});
      const storedDone =
        rawDone && typeof rawDone === 'object' ? rawDone : {};
      const storedSession = readJson<WorkoutSession | null>('ses', null);
      const rawMacro = readJson<Partial<MacroInput>>('macro', DEFAULT_MACRO_INPUT);
      const storedMacro: MacroInput = {
        ...DEFAULT_MACRO_INPUT,
        ...(rawMacro && typeof rawMacro === 'object' ? rawMacro : {}),
      };
      const storedModel = readString('model', 'athlete');
      const validModel: UnifiedModelId =
        storedModel === 'anatomy' ||
        storedModel === 'lab-f' ||
        storedModel === 'lab-m'
          ? storedModel
          : 'athlete';

      const hashPlan = decodePlanFromHash(window.location.hash);
      if (hashPlan) {
        setSavedPersonalConfig(storedCfg);
        setConfig(hashPlan);
        setSession(buildWorkoutSession(hashPlan, storedWeek, 0));
      } else {
        setConfig(storedCfg);
        if (storedSession && storedSession.exercises?.length) {
          setSession(storedSession);
        } else {
          setSession(buildWorkoutSession(storedCfg, storedWeek, 0));
        }
      }

      setModelKind(validModel);
      setWeek(storedWeek);
      setUnit(storedUnit);
      setLog(storedLog);
      setCompletedDays(storedDone);
      setMacroInput(storedMacro);
      setHydrated(true);
    });

    fetch(assetUrl('data/form-lab-catalog.json'))
      .then((r) => (r.ok ? r.json() : []))
      .then((items: FormLabCatalogItem[]) => {
        if (!cancelled && Array.isArray(items)) setFormLabCatalog(items);
      })
      .catch(() => {});

    if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
      navigator.serviceWorker
        .register(assetUrl('sw.js'), { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist state changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    if (!savedPersonalConfig) {
      writeJson('plan', config);
    }
  }, [hydrated, config, savedPersonalConfig]);

  useEffect(() => {
    if (!hydrated) return;
    writeString('wk', String(week));
  }, [hydrated, week]);

  useEffect(() => {
    if (!hydrated) return;
    writeString('u', unit);
  }, [hydrated, unit]);

  useEffect(() => {
    if (!hydrated) return;
    writeJson('log', log);
  }, [hydrated, log]);

  useEffect(() => {
    if (!hydrated) return;
    writeJson('done', completedDays);
  }, [hydrated, completedDays]);

  useEffect(() => {
    if (!hydrated) return;
    writeJson('ses', session);
  }, [hydrated, session]);

  useEffect(() => {
    if (!hydrated) return;
    writeJson('macro', macroInput);
  }, [hydrated, macroInput]);

  useEffect(() => {
    if (!hydrated) return;
    writeString('model', modelKind);
  }, [hydrated, modelKind]);

  // Global keyboard shortcuts: Cmd/Ctrl+K or '/' to open search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (guidedActive) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(
          document.activeElement?.tagName || ''
        )
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guidedActive]);

  // Mobile bottom nav active section observer
  useEffect(() => {
    const ids = ['hero', 'plan', 'fuel', 'train'];
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveNavSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  // Lock body scroll & WakeLock during guided workout
  useEffect(() => {
    if (!guidedActive) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    let wakeLock: { release?: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    nav.wakeLock?.request('screen').then((wl) => {
      wakeLock = wl;
    }).catch(() => {});

    return () => {
      document.body.style.overflow = '';
      wakeLock?.release?.().catch(() => {});
    };
  }, [guidedActive]);

  const handleUpdateConfig = useCallback(
    (updater: (prev: PlanConfig) => PlanConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        // Keep Fuel Studio goal in lockstep when Blueprint goal changes
        if (next.goal !== prev.goal) {
          const syncedMacroGoal = PLAN_GOAL_TO_MACRO_GOAL[next.goal];
          setMacroInput((m) =>
            m.goal === syncedMacroGoal ? m : { ...m, goal: syncedMacroGoal }
          );
        }
        // Refresh active session if no sets are logged yet
        setSession((cur) => {
          const anyLogged = cur.exercises.some((ex) => ex.sets.some((s) => s.ok));
          if (anyLogged) return cur;
          const clampedDay = Math.min(cur.dayIndex, Number(next.days) - 1);
          return buildWorkoutSession(next, week, clampedDay);
        });
        return next;
      });
    },
    [week]
  );

  const handleSelectMuscle = useCallback((id: MuscleId) => {
    setHeroMode('m');
    setSelectedMuscle(id);
    setActiveExerciseId(null);
    setActiveFormLabId(null);
  }, []);

  const handleSelectFormLabClip = useCallback(
    (clipId: string | null, preferredModel?: UnifiedModelId) => {
      setHeroMode('m');
      setActiveFormLabId(clipId);
      if (preferredModel) {
        setModelKind(preferredModel);
      }
      if (clipId) {
        const found = formLabCatalog.find((c) => c.id === clipId);
        if (found) {
          setSelectedMuscle(getFormLabMuscleId(found));
        }
      }
    },
    [formLabCatalog]
  );

  const handleShowExercise = useCallback((exerciseId: string) => {
    const ex = EXERCISE_BY_ID[exerciseId];
    if (!ex) return;
    setHeroMode('m');
    setSelectedMuscle(ex.primaryMuscle);
    setEquipmentFilter((prev) =>
      prev !== 'all' && prev !== ex.equipment ? 'all' : prev
    );
    setActiveExerciseId(ex.id);
    setActiveFormLabId(null);
    document.getElementById('hero')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleSurpriseExercise = useCallback(() => {
    const pool = EXERCISES.filter((ex) => ex.id !== activeExerciseId);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (!chosen) return;
    setHeroMode('m');
    setSelectedMuscle(chosen.primaryMuscle);
    setEquipmentFilter('all');
    setActiveExerciseId(chosen.id);
  }, [activeExerciseId]);

  const handleAddToPlan = useCallback(
    (ex: Exercise) => {
      const days = generateWeeklyPlan(config, week);
      let matchedOriginal: string | null = null;
      for (const day of days) {
        const found = day.items.find(
          (item) => item.exercise.primaryMuscle === ex.primaryMuscle
        );
        if (found) {
          matchedOriginal = found.originalId;
          break;
        }
      }
      if (!matchedOriginal) {
        showToast('No matching slot in this week');
        return;
      }
      handleUpdateConfig((prev) => ({
        ...prev,
        sw: { ...(prev.sw || {}), [matchedOriginal!]: ex.id },
      }));
      showToast(`Added ${ex.name} to your plan`);
    },
    [config, week, handleUpdateConfig, showToast]
  );

  const handleStartWorkout = useCallback(
    (dayIndex: number, guided: boolean) => {
      const nextSession = buildWorkoutSession(config, week, dayIndex);
      setSession(nextSession);
      setOpenExIdx(0);
      stopRestTimer();
      if (guided) {
        setGuidedActive(true);
      } else {
        document
          .getElementById('train')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [config, week, stopRestTimer]
  );

  const handleLogSet = useCallback(
    (exIdx: number, setIdx: number) => {
      const targetEx = session.exercises[exIdx];
      if (!targetEx) return;
      const ph = getSetPlaceholder(targetEx, setIdx, log, unit);
      const curSet = targetEx.sets[setIdx];
      const finalW = curSet.w !== '' ? curSet.w : ph.w;
      const finalR = curSet.r !== '' ? curSet.r : ph.r;

      setSession((prev) => {
        const exercises = prev.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          const sets = ex.sets.map((s, j) =>
            j === setIdx ? { w: finalW, r: finalR, ok: true } : s
          );
          return { ...ex, sets };
        });

        // Auto-open next exercise if this one is finished
        const updatedEx = exercises[exIdx];
        if (updatedEx && firstUnfinishedSetIndex(updatedEx) === -1) {
          const nextEx = exercises.findIndex(
            (e, idx) => idx > exIdx && firstUnfinishedSetIndex(e) !== -1
          );
          if (nextEx >= 0) {
            setOpenExIdx(nextEx);
          }
        }
        return { ...prev, exercises };
      });

      startRestTimer(targetEx.rest || 60);
    },
    [session, log, unit, startRestTimer]
  );

  const handleCommitGuidedSet = useCallback(
    (exIdx: number, setIdx: number, weightStr: string, repsStr: string) => {
      setSession((prev) => ({
        ...prev,
        exercises: prev.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s, j) =>
              j === setIdx ? { w: weightStr, r: repsStr, ok: true } : s
            ),
          };
        }),
      }));
    },
    []
  );

  const commitFinishedWorkout = useCallback((): ShareCardPayload | null => {
    const loggedExercises = session.exercises
      .map((ex) => {
        const doneSets = ex.sets
          .filter((s) => s.ok)
          .map((s) => ({
            w: toKgWeight(parseNumericInput(s.w), unit),
            r: Math.max(1, Math.round(parseNumericInput(s.r))),
          }));
        return doneSets.length > 0 ? { id: ex.id, sets: doneSets } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (loggedExercises.length === 0) {
      showToast('Log at least one set first');
      return null;
    }

    const totalVolumeKg = loggedExercises.reduce(
      (sum, ex) => sum + ex.sets.reduce((sSum, s) => sSum + s.w * s.r, 0),
      0
    );

    const record: WorkoutLogEntry = {
      date: Date.now(),
      name: session.name,
      exercises: loggedExercises,
      volume: totalVolumeKg,
    };

    const muscleVol: Record<number, number> = {};
    for (const ex of loggedExercises) {
      const meta = EXERCISE_BY_ID[ex.id];
      if (!meta) continue;
      muscleVol[meta.primaryMuscle] =
        (muscleVol[meta.primaryMuscle] ?? 0) + ex.sets.length;
      for (const sec of meta.secondaryMuscles) {
        muscleVol[sec] = (muscleVol[sec] ?? 0) + ex.sets.length * 0.5;
      }
    }

    setLog((prev) => [...prev, record]);
    setCompletedDays((prev) => ({
      ...prev,
      [weekDayKey(session.week, session.dayIndex)]: true,
    }));
    stopRestTimer();

    const nextDay = (session.dayIndex + 1) % Number(config.days);
    const nextWeek =
      nextDay === 0 ? Math.min(12, session.week + 1) : session.week;
    setWeek(nextWeek);
    setSession(buildWorkoutSession(config, nextWeek, nextDay));
    setOpenExIdx(0);

    return {
      record,
      heatmap: volumeToHeatmap(muscleVol),
    };
  }, [session, unit, config, stopRestTimer, showToast]);

  const handleFinishFromPhone = useCallback(() => {
    const payload = commitFinishedWorkout();
    if (!payload) return;
    showToast('Workout saved');
    setShareModal({ open: true, payload });
  }, [commitFinishedWorkout, showToast]);

  const handleCopyPlanLink = useCallback(() => {
    const hash = encodePlanToHash(config);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    navigator.clipboard
      ?.writeText(url)
      .then(() => showToast('Plan link copied'))
      .catch(() => {
        window.location.hash = hash;
        showToast('Plan link updated in address bar');
      });
  }, [config, showToast]);

  const handleKeepSharedPlan = useCallback(() => {
    setSavedPersonalConfig(null);
    writeJson('plan', config);
    window.history.replaceState(null, '', window.location.pathname);
    showToast('Plan saved as yours');
  }, [config, showToast]);

  const handleDiscardSharedPlan = useCallback(() => {
    if (savedPersonalConfig) {
      setConfig(savedPersonalConfig);
      setSession(buildWorkoutSession(savedPersonalConfig, week, 0));
    }
    setSavedPersonalConfig(null);
    window.history.replaceState(null, '', window.location.pathname);
    showToast('Back to your plan');
  }, [savedPersonalConfig, week, showToast]);

  const handleRestoreBackup = useCallback((backup: BackupPayload) => {
    setSavedPersonalConfig(null);
    setConfig(backup.config);
    setWeek(backup.week);
    setUnit(backup.unit);
    setLog(backup.log);
    setCompletedDays(backup.completedDays);
    setSession(buildWorkoutSession(backup.config, backup.week, 0));
    setOpenExIdx(0);
  }, []);

  const handleOpenSplitFromFuel = useCallback((splitId: string) => {
    setSelectedSplitId(splitId);
    document
      .getElementById('plan')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleSearchSelect = useCallback(
    (action: SearchAction) => {
      if (action.kind === 'muscle') {
        handleSelectMuscle(action.id);
        document
          .getElementById('hero')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (action.kind === 'exercise') {
        handleShowExercise(action.id);
      } else if (action.kind === 'formlab') {
        handleSelectFormLabClip(
          action.id,
          modelKind === 'lab-m' ? 'lab-m' : 'lab-f'
        );
        document
          .getElementById('hero')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (action.kind === 'split') {
        setSelectedSplitId(action.id);
        document
          .getElementById('plan')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        document
          .getElementById('library')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setOpenResourceIndex(action.index);
      }
    },
    [handleSelectMuscle, handleShowExercise, handleSelectFormLabClip, modelKind]
  );

  const handleResetHeroForGenericShare = useCallback(() => {
    setActiveExerciseId(null);
    setHeroMode('m');
    const engine = engineRef.current;
    if (engine) {
      engine.play(null);
      engine.setHeatmap(null);
      engine.select(selectedMuscle);
    }
  }, [selectedMuscle]);

  return (
    <>
      <HeaderNav onOpenSearch={() => setSearchOpen(true)} />

      <main>
        <HeroAnatomy
          engineRef={engineRef}
          canvasRef={figureCanvasRef}
          modelKind={modelKind}
          selectedMuscle={selectedMuscle}
          activeExerciseId={activeExerciseId}
          activeFormLabId={activeFormLabId}
          formLabCatalog={formLabCatalog}
          equipmentFilter={equipmentFilter}
          heroMode={heroMode}
          guidedActive={guidedActive}
          config={config}
          week={week}
          unit={unit}
          session={session}
          log={log}
          onChangeModelKind={setModelKind}
          onSelectMuscle={handleSelectMuscle}
          onSelectExercise={setActiveExerciseId}
          onSelectFormLabClip={handleSelectFormLabClip}
          onChangeEquipmentFilter={setEquipmentFilter}
          onChangeHeroMode={setHeroMode}
          onSurpriseExercise={handleSurpriseExercise}
          onAddToPlan={handleAddToPlan}
          onCommitGuidedSet={handleCommitGuidedSet}
          onFinishGuided={commitFinishedWorkout}
          onOpenShareCard={(payload) => setShareModal({ open: true, payload })}
          onCloseGuided={() => setGuidedActive(false)}
        />

        <PlanSection
          config={config}
          week={week}
          completedDays={completedDays}
          hasSharedPlan={Boolean(savedPersonalConfig)}
          selectedSplitId={selectedSplitId}
          appliedSplitTitle={appliedSplitTitle}
          macros={macros}
          macroGoal={macroInput.goal}
          onSelectSplitId={setSelectedSplitId}
          onApplySplitTitle={setAppliedSplitTitle}
          onUpdateConfig={handleUpdateConfig}
          onSelectWeek={(w) => {
            setWeek(w);
            setSession((cur) => {
              const anyLogged = cur.exercises.some((ex) =>
                ex.sets.some((s) => s.ok)
              );
              return anyLogged ? cur : buildWorkoutSession(config, w, cur.dayIndex);
            });
          }}
          onShowExercise={handleShowExercise}
          onStartWorkout={handleStartWorkout}
          onKeepSharedPlan={handleKeepSharedPlan}
          onDiscardSharedPlan={handleDiscardSharedPlan}
          onCopyPlanLink={handleCopyPlanLink}
          onToast={showToast}
        />

        <FuelSection
          macroInput={macroInput}
          macros={macros}
          planGoalLabel={GOAL_TITLES[config.goal]}
          onChangeInput={setMacroInput}
          onOpenSplit={handleOpenSplitFromFuel}
          onToast={showToast}
        />

        <TrainSection
          config={config}
          week={week}
          unit={unit}
          session={session}
          openExerciseIndex={openExIdx}
          log={log}
          completedDays={completedDays}
          restRemaining={restRemaining}
          onChangeUnit={setUnit}
          onOpenExerciseIndex={setOpenExIdx}
          onUpdateSession={setSession}
          onLogSet={handleLogSet}
          onFinishWorkout={handleFinishFromPhone}
          onStartGuided={() => setGuidedActive(true)}
          onAdjustRest={adjustRestTimer}
          onCancelRest={stopRestTimer}
          onShowExercise={handleShowExercise}
          onOpenShareCard={(payload) => setShareModal({ open: true, payload })}
          onRestoreBackup={handleRestoreBackup}
          onToast={showToast}
        />

        <FirstDaySection />

        <LibrarySection
          openResourceIndex={openResourceIndex}
          onOpenResource={setOpenResourceIndex}
        />

        <FaqSection />
      </main>

      <footer>
        <div className="w">
          <p>
            General fitness information for healthy adults, not medical advice.
            Stop if something hurts sharply, or if you feel chest pain, faint or
            short of breath, and get help. Not affiliated with any gym, brand or
            organization linked here.
          </p>
          <p>
            Gym for Free &middot; 4-Model 3D Studio + 684 MoCap Clips + Synced
            Blueprint &amp; Fuel &middot;{' '}
            <a href={SITE_X_URL} target="_blank" rel="noopener noreferrer">
              Follow updates on X
            </a>{' '}
            &middot; Open 3D assets: Grab3D Athlete (CC0) &amp; TalktoFit 3D
            Exercises (MIT)
          </p>
        </div>
      </footer>

      <nav className="mb" id="mb" aria-label="Sections">
        {[
          ['hero', 'Studio'],
          ['plan', 'Blueprint'],
          ['fuel', 'Fuel'],
          ['train', 'Train'],
        ].map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className={activeNavSection === id ? 'on' : undefined}
          >
            {label}
          </a>
        ))}
      </nav>

      <div id="ts" role="status" hidden={!toastMsg}>
        {toastMsg}
      </div>

      <SearchDialog
        open={searchOpen}
        formLabCatalog={formLabCatalog}
        onClose={() => setSearchOpen(false)}
        onSelect={handleSearchSelect}
      />

      <ShareDialog
        open={shareModal.open}
        payload={shareModal.payload}
        engineRef={engineRef}
        figureCanvasRef={figureCanvasRef}
        selectedMuscle={selectedMuscle}
        totalWorkouts={log.length}
        unit={unit}
        onClose={() => setShareModal({ open: false, payload: null })}
        onResetHeroForGeneric={handleResetHeroForGenericShare}
        onToast={showToast}
      />
    </>
  );
}
