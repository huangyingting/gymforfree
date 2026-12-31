'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_MACRO_INPUT,
  SITE_X_URL,
  computeMacroTargets,
  type FormLabCatalogItem,
  type MacroInput,
  type UnifiedModelId,
} from '@/data/programs';
import { assetUrl } from '@/lib/assets';
import { buildWorkoutSession } from '@/lib/progression';
import {
  DEFAULT_GYM_STATE,
  loadGymState,
  saveGymState,
} from '@/lib/storage';
import type {
  GymState,
  LoggedExercise,
  PlanConfig,
  WeightUnit,
  WorkoutSession,
} from '@/types/gym';
import { LogoMark } from './LogoMark';
import { PlanFuelView } from './PlanFuelView';
import { SearchDialog } from './SearchDialog';
import { StudioView } from './StudioView';
import { TrainView, type ExtraWorkoutItem } from './TrainView';

type AppTab = 'studio' | 'train' | 'plan';

const MODEL_STORAGE_KEY = 'gff_model_v2';
const MACRO_STORAGE_KEY = 'gff_macro_v2';

export function GymApp() {
  const [tab, setTab] = useState<AppTab>('studio');
  const [catalog, setCatalog] = useState<FormLabCatalogItem[]>([]);
  const [activeClipId, setActiveClipId] = useState<string>('barbell-bench-press');
  const [model, setModel] = useState<UnifiedModelId>('athlete');
  const [gymState, setGymState] = useState<GymState>(DEFAULT_GYM_STATE);
  const [macroInput, setMacroInput] = useState<MacroInput>(DEFAULT_MACRO_INPUT);
  const [extraItems, setExtraItems] = useState<ExtraWorkoutItem[]>([]);
  const [focusedExtraClipId, setFocusedExtraClipId] = useState<string | null>(
    null
  );
  const [searchOpen, setSearchOpen] = useState(false);

  // Hydrate persisted state safely after SSR hydration
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setGymState(loadGymState());
      try {
        const savedModel = localStorage.getItem(MODEL_STORAGE_KEY);
        if (
          savedModel === 'athlete' ||
          savedModel === 'anatomy' ||
          savedModel === 'lab-f' ||
          savedModel === 'lab-m'
        ) {
          setModel(savedModel);
        }
        const rawMacro = localStorage.getItem(MACRO_STORAGE_KEY);
        if (rawMacro) {
          const parsed = JSON.parse(rawMacro) as Partial<MacroInput>;
          setMacroInput((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // ignore storage errors
      }
      const h = window.location.hash.replace('#', '');
      if (h === 'train' || h === 'plan' || h === 'studio') {
        setTab(h);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load 684-clip catalog JSON
  useEffect(() => {
    let cancelled = false;
    fetch(assetUrl('data/form-lab-catalog.json'))
      .then((r) => r.json() as Promise<FormLabCatalogItem[]>)
      .then((items) => {
        if (!cancelled && Array.isArray(items)) setCatalog(items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Register safe media-only SW (v5 never intercepts HTML or /_next/)
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register(assetUrl('sw.js'), { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  }, []);

  // Global Cmd+K / Ctrl+K shortcut for instant exercise search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Persist macro inputs
  useEffect(() => {
    try {
      localStorage.setItem(MACRO_STORAGE_KEY, JSON.stringify(macroInput));
    } catch {
      // ignore
    }
  }, [macroInput]);

  const handleModelChange = useCallback((next: UnifiedModelId) => {
    setModel(next);
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const switchTab = useCallback((next: AppTab) => {
    setTab(next);
    try {
      window.history.replaceState(null, '', `#${next}`);
    } catch {
      // ignore
    }
  }, []);

  const persistGymState = useCallback(
    (updater: (prev: GymState) => GymState) => {
      setGymState((prev) => {
        const next = updater(prev);
        saveGymState(next);
        return next;
      });
    },
    []
  );

  const handleUpdatePlan = useCallback(
    (patch: Partial<PlanConfig>) => {
      persistGymState((prev) => {
        const nextPlan = { ...prev.plan, ...patch };
        return {
          ...prev,
          plan: nextPlan,
          cur: buildWorkoutSession(nextPlan, prev.week, 0),
        };
      });
    },
    [persistGymState]
  );

  const handleSetWeek = useCallback(
    (week: number) => {
      persistGymState((prev) => ({
        ...prev,
        week,
        cur: buildWorkoutSession(prev.plan, week, prev.cur?.dayIndex ?? 0),
      }));
    },
    [persistGymState]
  );

  const handleSaveSession = useCallback(
    (session: WorkoutSession) => {
      persistGymState((prev) => ({ ...prev, cur: session }));
    },
    [persistGymState]
  );

  const handleCommitWorkout = useCallback(
    (dayName: string, week: number, exercises: LoggedExercise[]) => {
      const volume = exercises.reduce(
        (sum, ex) =>
          sum + ex.sets.reduce((s, set) => s + set.w * set.r, 0),
        0
      );
      persistGymState((prev) => ({
        ...prev,
        log: [
          ...prev.log,
          { date: Date.now(), name: dayName, week, exercises, volume },
        ],
      }));
    },
    [persistGymState]
  );

  const handleSetUnit = useCallback(
    (unit: WeightUnit) => {
      persistGymState((prev) => ({ ...prev, unit }));
    },
    [persistGymState]
  );

  const handleStartDay = useCallback(
    (dayIndex: number) => {
      setFocusedExtraClipId(null);
      persistGymState((prev) => ({
        ...prev,
        cur: buildWorkoutSession(prev.plan, prev.week, dayIndex),
      }));
      switchTab('train');
    },
    [persistGymState, switchTab]
  );

  const handleInspectClip = useCallback(
    (clipId: string) => {
      setActiveClipId(clipId);
      switchTab('studio');
    },
    [switchTab]
  );

  const handleTrainClip = useCallback(
    (clip: FormLabCatalogItem) => {
      setExtraItems((prev) => {
        if (prev.some((e) => e.clip.id === clip.id)) return prev;
        return [
          ...prev,
          {
            clip,
            sets: [
              { w: '', r: '', ok: false },
              { w: '', r: '', ok: false },
              { w: '', r: '', ok: false },
            ],
          },
        ];
      });
      setFocusedExtraClipId(clip.id);
      switchTab('train');
    },
    [switchTab]
  );

  const dailyFuel = useMemo(() => {
    const res = computeMacroTargets(macroInput);
    return { calories: res.kcal, protein: res.protein };
  }, [macroInput]);

  return (
    <div className="app-shell">
      <header className="app-bar">
        <button
          type="button"
          className="app-brand"
          onClick={() => switchTab('studio')}
          aria-label="GymForFree Home"
        >
          <LogoMark />
          <span>GymForFree</span>
        </button>

        <nav className="app-tabs" aria-label="Primary workspace">
          <button
            type="button"
            className={`app-tab${tab === 'studio' ? ' active' : ''}`}
            onClick={() => switchTab('studio')}
          >
            Studio
          </button>
          <button
            type="button"
            className={`app-tab${tab === 'train' ? ' active' : ''}`}
            onClick={() => switchTab('train')}
          >
            Train
          </button>
          <button
            type="button"
            className={`app-tab${tab === 'plan' ? ' active' : ''}`}
            onClick={() => switchTab('plan')}
          >
            Plan &amp; Fuel
          </button>
        </nav>

        <div className="app-bar-right">
          <button
            type="button"
            className="app-search-btn"
            onClick={() => setSearchOpen(true)}
            aria-label="Search 684 exercises"
          >
            <span>Search 684 moves…</span>
            <kbd>⌘K</kbd>
          </button>
          <a
            href={SITE_X_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="app-x-link"
            aria-label="Community updates on X"
            title="Updates on X"
          >
            𝕏
          </a>
        </div>
      </header>

      <main className="app-main">
        {tab === 'studio' && (
          <StudioView
            catalog={catalog}
            activeClipId={activeClipId}
            onSelectClip={setActiveClipId}
            model={model}
            onModelChange={handleModelChange}
            onTrainExercise={handleTrainClip}
          />
        )}

        {tab === 'train' && (
          <TrainView
            state={gymState}
            catalog={catalog}
            model={model}
            onModelChange={handleModelChange}
            dailyFuelSummary={dailyFuel}
            extraItems={extraItems}
            onUpdateExtraItems={setExtraItems}
            focusedExtraClipId={focusedExtraClipId}
            onFocusExtra={(clipId) => setFocusedExtraClipId(clipId)}
            onClearFocusedExtra={() => setFocusedExtraClipId(null)}
            onSaveSession={handleSaveSession}
            onCommitWorkout={handleCommitWorkout}
            onSetUnit={handleSetUnit}
            onOpenStudioClip={handleInspectClip}
          />
        )}

        {tab === 'plan' && (
          <PlanFuelView
            state={gymState}
            macroInput={macroInput}
            onUpdateMacroInput={setMacroInput}
            onUpdatePlan={handleUpdatePlan}
            onSetWeek={handleSetWeek}
            onStartDay={handleStartDay}
            onInspectClip={handleInspectClip}
          />
        )}
      </main>

      <nav className="mobile-tabbar" aria-label="Mobile navigation">
        <button
          type="button"
          className={tab === 'studio' ? 'active' : ''}
          onClick={() => switchTab('studio')}
        >
          <span>Studio</span>
        </button>
        <button
          type="button"
          className={tab === 'train' ? 'active' : ''}
          onClick={() => switchTab('train')}
        >
          <span>Train</span>
        </button>
        <button
          type="button"
          className={tab === 'plan' ? 'active' : ''}
          onClick={() => switchTab('plan')}
        >
          <span>Plan &amp; Fuel</span>
        </button>
      </nav>

      <SearchDialog
        open={searchOpen}
        catalog={catalog}
        onClose={() => setSearchOpen(false)}
        onSelectClip={handleInspectClip}
        onTrainClip={handleTrainClip}
      />
    </div>
  );
}
